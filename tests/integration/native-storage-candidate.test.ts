import { Client } from 'pg';
import { readFile } from 'node:fs/promises';
import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { buildCandidate, SOURCE_PATHS } from '../../scripts/build-b2-candidate.mjs';

// Owned disposable PostgreSQL only. Auth/Storage helpers below simulate the provider;
// no Supabase endpoint, environment-selected target or live compatibility claim.
const clients: Client[] = [];
let owner: Client;
let provisioner: Client;
async function connect(user: string, password: string) {
  const client = new Client({
    host: '127.0.0.1',
    port: 15434,
    database: 'postgres',
    user,
    password,
    connectionTimeoutMillis: 3000,
    query_timeout: 15000,
    application_name: 'v2-storage-candidate-offline',
  });
  clients.push(client);
  await client.connect();
  const row = (
    await client.query(
      "SELECT current_setting('cluster_name') AS cluster,current_user::text AS role,session_user::text AS session,current_database() AS db,current_setting('server_version_num')::int AS version,host(inet_server_addr()) AS address,inet_server_port() AS port",
    )
  ).rows[0];
  if (
    row.cluster !== 'v2-storage-candidate-native' ||
    row.role !== user ||
    row.session !== user ||
    row.db !== 'postgres' ||
    row.version !== 170012 ||
    row.address !== '127.0.0.1' ||
    row.port !== 15434
  )
    throw new Error('Disposable Storage candidate target mismatch');
  return client;
}

beforeAll(async () => {
  owner = await connect(
    'v2_local_owner',
    (await readFile('.artifacts/native-pg/bootstrap-password', 'utf8')).trim(),
  );
  const password = randomBytes(32).toString('base64url');
  const ddl = (
    await owner.query(
      "SELECT format('CREATE ROLE v2_local_provisioner LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB CREATEROLE NOREPLICATION PASSWORD %L',$1::text)",
      [password],
    )
  ).rows[0].format;
  await owner.query(ddl);
  await owner.query(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    GRANT CREATE ON DATABASE postgres TO v2_local_provisioner;
    CREATE SCHEMA auth AUTHORIZATION v2_local_provisioner;
    CREATE SCHEMA storage AUTHORIZATION v2_local_provisioner;
    CREATE TABLE public.v1_storage_sentinel(value text);
    INSERT INTO public.v1_storage_sentinel VALUES('kept');
    GRANT SELECT ON public.v1_storage_sentinel TO v2_local_provisioner;
  `);
  provisioner = await connect('v2_local_provisioner', password);
}, 30000);

afterAll(async () => {
  await Promise.allSettled(clients.map((client) => client.end()));
});

it('bootstraps a forced-RLS reader and replays ordered Storage/core containment without changing V1', async () => {
  expect(
    (
      await provisioner.query(
        'SELECT rolsuper,rolbypassrls,rolcreatedb,rolcreaterole FROM pg_roles WHERE rolname=current_user',
      )
    ).rows,
  ).toEqual([{ rolsuper: false, rolbypassrls: false, rolcreatedb: false, rolcreaterole: true }]);
  // Fixture objects belong to the provisioner, allowing policy DDL without
  // transferring ownership of any real provider-managed objects.
  await provisioner.query(`
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE FUNCTION storage.allow_any_operation(text[]) RETURNS boolean LANGUAGE sql STABLE AS $$
      SELECT current_setting('test.storage.operation',true)=ANY($1) $$;
    CREATE TABLE storage.objects(bucket_id text,name text,owner_id text,PRIMARY KEY(bucket_id,name));
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    GRANT USAGE ON SCHEMA auth,storage TO authenticated;
    GRANT SELECT,INSERT ON storage.objects TO authenticated;
    CREATE POLICY v1_fixture_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='v1-fixture');
    INSERT INTO storage.objects VALUES('v1-fixture','kept','fixture-owner');
  `);
  const v1Policy = (
    await provisioner.query(
      "SELECT oid,pg_get_expr(polqual,polrelid) AS predicate FROM pg_policy WHERE polrelid='storage.objects'::regclass AND polname='v1_fixture_read'",
    )
  ).rows;
  const sources = Object.fromEntries(
    await Promise.all(SOURCE_PATHS.map(async (path) => [path, await readFile(path, 'utf8')])),
  );
  const candidate = buildCandidate(sources, { provisionerRole: 'v2_local_provisioner' });
  await provisioner.query(
    "SELECT set_config('v2.verified_project_fingerprint','bcfd609e681801d3',false)",
  );
  await provisioner.query(candidate.applySql);
  const storage = await readFile('supabase/drafts/v2-storage-policy-template.sql', 'utf8');
  expect(storage.trimEnd().endsWith('ROLLBACK;')).toBe(true);
  await provisioner.query(storage.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
  expect(
    (
      await provisioner.query(
        "SELECT relrowsecurity,relforcerowsecurity FROM pg_class WHERE oid='v2.storage_reader_binding'::regclass",
      )
    ).rows,
  ).toEqual([{ relrowsecurity: true, relforcerowsecurity: true }]);
  const reader = randomUUID();
  await provisioner.query('SET ROLE v2_schema_owner');
  try {
    expect(
      (
        await provisioner.query(
          'INSERT INTO v2.storage_reader_binding(provider_subject) VALUES($1) RETURNING enabled',
          [reader],
        )
      ).rows,
    ).toEqual([{ enabled: false }]);
    expect(
      (
        await provisioner.query(
          'UPDATE v2.storage_reader_binding SET enabled=true WHERE provider_subject=$1 RETURNING enabled',
          [reader],
        )
      ).rows,
    ).toEqual([{ enabled: true }]);
  } finally {
    await provisioner.query('RESET ROLE');
  }
  expect(
    (await provisioner.query("SELECT rolcanlogin FROM pg_roles WHERE rolname='v2_schema_owner'"))
      .rows,
  ).toEqual([{ rolcanlogin: false }]);

  let browser: Client | undefined;
  for (const role of [
    'anon',
    'authenticated',
    'service_role',
    'v2_public_runtime',
    'v2_admin_runtime',
    'v2_session_runtime',
  ]) {
    // Local fixture LOGIN conversion only; each denial uses its own connection.
    const password = randomBytes(32).toString('base64url');
    const ddl = (
      await owner.query("SELECT format('ALTER ROLE %I LOGIN PASSWORD %L',$1::text,$2::text)", [
        role,
        password,
      ])
    ).rows[0].format;
    await owner.query(ddl);
    const runtime = await connect(role, password);
    await expect(runtime.query('SELECT * FROM v2.storage_reader_binding')).rejects.toMatchObject({
      code: '42501',
    });
    await expect(
      runtime.query('UPDATE v2.storage_reader_binding SET enabled=false'),
    ).rejects.toMatchObject({ code: '42501' });
    await expect(
      runtime.query('INSERT INTO v2.storage_reader_binding(provider_subject) VALUES($1)', [
        randomUUID(),
      ]),
    ).rejects.toMatchObject({ code: '42501' });
    if (role === 'authenticated') browser = runtime;
  }
  if (!browser) throw new Error('Missing local browser fixture');
  await browser.query(
    "SELECT set_config('request.jwt.claim.sub',$1,false),set_config('test.storage.operation','object.get_authenticated',false)",
    [reader],
  );
  expect((await browser.query('SELECT bucket_id,name FROM storage.objects')).rows).toEqual([
    { bucket_id: 'v1-fixture', name: 'kept' },
  ]);
  const recovery = await readFile('supabase/drafts/v2-storage-containment.sql', 'utf8');
  await provisioner.query(
    "SELECT set_config('v2.approved_contract_sha256',$1,false),set_config('v2.runtime_quiesced','on',false)",
    [candidate.manifest.contractSha256],
  );
  // Storage policy removal must precede helper/schema revocation by core recovery.
  await provisioner.query(recovery);
  await provisioner.query(candidate.containmentSql);
  await provisioner.query(recovery);
  await provisioner.query(candidate.containmentSql);
  expect((await provisioner.query('SELECT contained FROM v2.migration_ledger')).rows).toEqual([
    { contained: true },
  ]);
  expect((await provisioner.query('SELECT value FROM public.v1_storage_sentinel')).rows).toEqual([
    { value: 'kept' },
  ]);
  expect(
    (
      await provisioner.query(
        "SELECT oid,pg_get_expr(polqual,polrelid) AS predicate FROM pg_policy WHERE polrelid='storage.objects'::regclass AND polname='v1_fixture_read'",
      )
    ).rows,
  ).toEqual(v1Policy);
  expect(
    (
      await provisioner.query(
        "SELECT polname FROM pg_policy WHERE polrelid='storage.objects'::regclass ORDER BY polname",
      )
    ).rows,
  ).toEqual([{ polname: 'v1_fixture_read' }]);
  expect((await browser.query('SELECT bucket_id,name FROM storage.objects')).rows).toEqual([
    { bucket_id: 'v1-fixture', name: 'kept' },
  ]);
  expect(
    (
      await provisioner.query(
        "SELECT has_schema_privilege('v2_public_runtime','v2','USAGE') AS allowed",
      )
    ).rows,
  ).toEqual([{ allowed: false }]);
}, 30000);
