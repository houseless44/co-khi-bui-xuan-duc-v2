import { Client } from 'pg';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { buildCandidate, SOURCE_PATHS } from '../../scripts/build-b2-candidate.mjs';

// Separate owned disposable cluster, not Supabase and never selected from env.
const clients: Client[] = [];
let owner: Client;
let provisioner: Client;
let sources: Record<string, string>;
async function connect(user: string, password: string) {
  const client = new Client({
    host: '127.0.0.1',
    port: 15433,
    database: 'postgres',
    user,
    password,
    connectionTimeoutMillis: 3000,
    query_timeout: 15000,
    application_name: 'v2-candidate-offline',
  });
  clients.push(client);
  await client.connect();
  const row = (
    await client.query(
      "SELECT current_setting('cluster_name') AS cluster,current_user::text AS role,current_database() AS db",
    )
  ).rows[0];
  if (row.cluster !== 'v2-candidate-native' || row.role !== user || row.db !== 'postgres')
    throw Error('Disposable candidate target mismatch');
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
  await owner.query(
    "CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; GRANT CREATE ON DATABASE postgres TO v2_local_provisioner; CREATE TABLE public.v1_sentinel(value text); INSERT INTO public.v1_sentinel VALUES('kept'); GRANT SELECT ON public.v1_sentinel TO v2_local_provisioner;",
  );
  provisioner = await connect('v2_local_provisioner', password);
  sources = Object.fromEntries(
    await Promise.all(SOURCE_PATHS.map(async (path) => [path, await readFile(path, 'utf8')])),
  );
}, 30000);
afterAll(async () => {
  await Promise.allSettled(clients.map((c) => c.end()));
});
it('applies and contains through a non-superuser provisioner while preserving V1', async () => {
  const attributes = (
    await provisioner.query(
      'SELECT rolsuper,rolbypassrls,rolcreatedb,rolcreaterole FROM pg_roles WHERE rolname=current_user',
    )
  ).rows[0];
  expect(attributes).toEqual({
    rolsuper: false,
    rolbypassrls: false,
    rolcreatedb: false,
    rolcreaterole: true,
  });
  await provisioner.query(
    "SELECT set_config('v2.verified_project_fingerprint','bcfd609e681801d3',false)",
  );
  const candidate = buildCandidate(sources, { provisionerRole: 'v2_local_provisioner' });
  await provisioner.query(candidate.applySql);
  await provisioner.query(candidate.applySql);
  await provisioner.query("SELECT set_config('v2.runtime_quiesced','on',false)");
  await provisioner.query(candidate.containmentSql);
  expect((await provisioner.query('SELECT value FROM public.v1_sentinel')).rows).toEqual([
    { value: 'kept' },
  ]);
  expect((await provisioner.query('SELECT contained FROM v2.migration_ledger')).rows).toEqual([
    { contained: true },
  ]);
  expect(
    (
      await owner.query(
        "SELECT has_schema_privilege('v2_operation_owner','v2','CREATE') AS allowed",
      )
    ).rows,
  ).toEqual([{ allowed: false }]);
}, 30000);
