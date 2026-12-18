import { Client } from 'pg';
import { readFile } from 'node:fs/promises';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { buildCandidate, SOURCE_PATHS } from '../../scripts/build-b2-candidate.mjs';
import { buildBootstrapArtifact } from '../../scripts/build-b2-bootstrap.mjs';
import { buildStorageArtifact } from '../../scripts/build-b2-storage.mjs';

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
      "SELECT format('CREATE ROLE local_storage_provisioner LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB CREATEROLE NOREPLICATION PASSWORD %L',$1::text)",
      [password],
    )
  ).rows[0].format;
  await owner.query(ddl);
  await owner.query(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    GRANT CREATE ON DATABASE postgres TO local_storage_provisioner;
    CREATE SCHEMA auth AUTHORIZATION local_storage_provisioner;
    CREATE SCHEMA storage AUTHORIZATION local_storage_provisioner;
    CREATE TABLE public.v1_storage_sentinel(value text);
    INSERT INTO public.v1_storage_sentinel VALUES('kept');
    GRANT SELECT ON public.v1_storage_sentinel TO local_storage_provisioner;
  `);
  provisioner = await connect('local_storage_provisioner', password);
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
  const candidate = buildCandidate(sources, { provisionerRole: 'local_storage_provisioner' });
  await provisioner.query(
    "SELECT set_config('v2.verified_project_fingerprint','bcfd609e681801d3',false)",
  );
  await provisioner.query(candidate.applySql);
  const storage = await readFile('supabase/drafts/v2-storage-policy-template.sql', 'utf8');
  const recovery = await readFile('supabase/drafts/v2-storage-containment.sql', 'utf8');
  const storageArtifact = buildStorageArtifact(storage, recovery, {
    provisionerRole: 'local_storage_provisioner',
    database: 'postgres',
    targetFingerprint: 'bcfd609e681801d3',
    coreContractSha256: candidate.manifest.contractSha256,
    baselinePolicies: (
      await provisioner.query<{ policies: Record<string, string> }>(
        `SELECT coalesce(jsonb_object_agg(polname,md5(jsonb_build_array(
          polcmd,polpermissive,polroles::text,pg_get_expr(polqual,polrelid),pg_get_expr(polwithcheck,polrelid))::text)),'{}'::jsonb) AS policies
          FROM pg_policy WHERE polrelid='storage.objects'::regclass`,
      )
    ).rows[0].policies,
  });
  await provisioner.query(storageArtifact.applySql);
  await provisioner.query(storageArtifact.applySql);
  const storageOwner = (
    await provisioner.query(
      "SELECT relowner::regrole::text AS owner FROM pg_class WHERE oid='storage.objects'::regclass",
    )
  ).rows;
  expect(storageOwner).toEqual([{ owner: 'local_storage_provisioner' }]);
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
    await expect(runtime.query('SELECT * FROM v2.storage_migration_ledger')).rejects.toMatchObject({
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
  // Full binding artifact against the actual six-source schema and forced RLS,
  // while provider account/bucket records remain local synthetic fixtures.
  const adminSubject = randomUUID();
  const adminEmail = 'native-admin@example.invalid';
  const readerEmail = 'native-reader@example.invalid';
  await provisioner.query(`CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz);
    CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    INSERT INTO storage.buckets VALUES('v2-media','v2-media',false,2097152,ARRAY['image/jpeg','image/png','image/webp']);`);
  await provisioner.query(
    'INSERT INTO auth.users(id,email,email_confirmed_at) VALUES($1,$2,clock_timestamp()),($3,$4,clock_timestamp())',
    [adminSubject, adminEmail, reader, readerEmail],
  );
  const hash = (value: string) => createHash('sha256').update(value).digest('hex');
  const bootstrap = buildBootstrapArtifact({
    provisionerRole: 'local_storage_provisioner',
    targetFingerprint: 'bcfd609e681801d3',
    coreContractSha256: candidate.manifest.contractSha256,
    adminSubjectSha256: hash(JSON.stringify(adminSubject)),
    adminEmailSha256: hash(adminEmail),
    readerSubject: reader,
    readerEmailSha256: hash(readerEmail),
  });
  await provisioner.query("SELECT set_config('v2.provider_resources_verified','on',false)");
  await provisioner.query(bootstrap.applySql);
  await provisioner.query(bootstrap.applySql);
  expect(
    (await provisioner.query('SELECT active,provider_subject FROM v2.designated_admin')).rows,
  ).toEqual([{ active: true, provider_subject: adminSubject }]);
  await provisioner.query(
    "SELECT set_config('v2.approved_contract_sha256',$1,false),set_config('v2.runtime_quiesced','on',false)",
    [candidate.manifest.contractSha256],
  );
  // Storage policy removal must precede helper/schema revocation by core recovery.
  await provisioner.query(storageArtifact.containmentSql);
  const containedStorageLedger = (
    await provisioner.query('SELECT * FROM v2.storage_migration_ledger')
  ).rows;
  await provisioner.query(candidate.containmentSql);
  await provisioner.query(storageArtifact.containmentSql);
  await expect(provisioner.query(bootstrap.applySql)).rejects.toThrow(
    /Bootstrap verification failed/,
  );
  await provisioner.query('ROLLBACK');
  await provisioner.query(candidate.containmentSql);
  await provisioner.query(storageArtifact.containmentSql);
  expect((await provisioner.query('SELECT * FROM v2.storage_migration_ledger')).rows).toEqual(
    containedStorageLedger,
  );
  expect(containedStorageLedger[0].contained).toBe(true);
  expect(
    (
      await provisioner.query(
        "SELECT relowner::regrole::text AS owner FROM pg_class WHERE oid='storage.objects'::regclass",
      )
    ).rows,
  ).toEqual(storageOwner);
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
