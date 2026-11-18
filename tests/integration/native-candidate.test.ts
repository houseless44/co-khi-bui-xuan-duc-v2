import { Client } from 'pg';
import { readFile } from 'node:fs/promises';
import { randomBytes, randomUUID } from 'node:crypto';
import { initialArticles } from '../../src/lib/article-fixtures';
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
  // Real independent LOGIN connections with application authority, not SET ROLE
  // on a shared owner connection. All credentials/rows are disposable synthetic fixtures.
  const runtimePassword = randomBytes(32).toString('base64url');
  await owner.query(
    (
      await owner.query("SELECT format('ALTER ROLE v2_admin_runtime LOGIN PASSWORD %L',$1::text)", [
        runtimePassword,
      ])
    ).rows[0].format,
  );
  const a = await connect('v2_admin_runtime', runtimePassword);
  const b = await connect('v2_admin_runtime', runtimePassword);
  const pidA = (await a.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  const pidB = (await b.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  const adminId = randomUUID(),
    tokenA = randomBytes(32),
    tokenB = randomBytes(32),
    csrf = randomBytes(32);
  await owner.query(
    "INSERT INTO v2.designated_admin(id,provider,provider_subject,active) VALUES($1,'fake','native-editorial',true)",
    [adminId],
  );
  for (const token of [tokenA, tokenB])
    await owner.query(
      "INSERT INTO v2.server_sessions(token_digest,admin_id,admin_epoch,csrf_digest,secret_envelope,key_version,last_seen_at,idle_expires_at,absolute_expires_at) VALUES($1,$2,1,$3,$4,'fixture',now(),now()+interval '30 minutes',now()+interval '8 hours')",
      [token, adminId, csrf, Buffer.from('fixture')],
    );
  const draft = { ...initialArticles()[0].draft, slug: 'native-editorial-race' };
  const row = (
    await a.query('SELECT v2.create_article($1,$2,$3::jsonb) AS result', [
      tokenA,
      csrf,
      JSON.stringify(draft),
    ])
  ).rows[0].result;
  const assertBlocked = async () => {
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
      const result = await owner.query('SELECT $1::int=ANY(pg_blocking_pids($2::int)) AS blocked', [
        pidA,
        pidB,
      ]);
      if (result.rows[0].blocked) return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error('Expected independent backend lock was not observed');
  };
  await a.query('BEGIN');
  await a.query("SELECT v2.mutate_article($1,$2,$3,1,'save',$4::jsonb)", [
    tokenA,
    csrf,
    row.id,
    JSON.stringify({ ...draft, title: 'Committed working copy' }),
  ]);
  const stale = b
    .query("SELECT v2.mutate_article($1,$2,$3,1,'publish',NULL)", [tokenB, csrf, row.id])
    .then(
      () => ({ code: 'unexpected-success' }),
      (error) => ({ code: error.code }),
    );
  await assertBlocked();
  await a.query('COMMIT');
  expect(await stale).toEqual({ code: '40001' });
  expect(
    (await a.query('SELECT v2.admin_article($1,$2) AS result', [tokenA, row.id])).rows[0].result,
  ).toMatchObject({ version: 2, published: null, draft: { title: 'Committed working copy' } });
  await a.query('BEGIN');
  await a.query('SELECT v2.create_article($1,$2,$3::jsonb)', [
    tokenA,
    csrf,
    JSON.stringify({ ...draft, slug: 'native-unique-slug' }),
  ]);
  const duplicate = b
    .query('SELECT v2.create_article($1,$2,$3::jsonb)', [
      tokenB,
      csrf,
      JSON.stringify({ ...draft, slug: 'native-unique-slug' }),
    ])
    .then(
      () => ({ code: 'unexpected-success' }),
      (error) => ({ code: error.code }),
    );
  await assertBlocked();
  await a.query('COMMIT');
  expect(await duplicate).toEqual({ code: '23505' });
  expect(
    (
      await owner.query(
        "SELECT count(*)::int AS total FROM v2.article_slug_claims WHERE slug='native-unique-slug'",
      )
    ).rows[0].total,
  ).toBe(1);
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
