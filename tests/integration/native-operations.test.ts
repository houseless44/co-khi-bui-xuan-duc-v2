import { Client, type QueryResultRow } from 'pg';
import { readFile } from 'node:fs/promises';
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { beforeAll, afterEach, afterAll, expect, it } from 'vitest';

// Offline native integration only: immutable loopback target, no .env/DATABASE_URL.
const database = 'v2_local_operations';
const cluster = 'v2-disposable-native';
const token = Buffer.alloc(32, 3);
const csrf = Buffer.alloc(32, 4);
const clients: Client[] = [];
let owner: Client;
let a: Client;
let b: Client;
let observer: Client;
let bPid: number;
let runtimePassword: string;
let publicPassword: string;
const doc = (slug = `s-${randomUUID()}`, title = 'Tư vấn cơ khí') => ({
  title,
  slug,
  summary: 'Nội dung thử nghiệm',
  description: 'Dữ liệu minh họa phục vụ kiểm thử.',
  category: 'Cơ khí',
  image: '/images/workshop.jpg',
  scope: [],
  sections: [],
  faqs: [],
});
type Document = {
  id: string;
  version: number;
  draft: ReturnType<typeof doc>;
  published: null | { title: string; revision: number };
};
type Outcome<T> = { value: T; error?: never } | { error: { code?: string }; value?: never };

function outcome<T>(promise: Promise<T>): Promise<Outcome<T>> {
  return promise.then(
    (value) => ({ value }),
    (error) => ({ error: { code: typeof error?.code === 'string' ? error.code : 'UNEXPECTED' } }),
  );
}
async function connect(user: string, password: string, db = database) {
  const client = new Client({
    host: '127.0.0.1',
    port: 15432,
    database: db,
    user,
    password,
    connectionTimeoutMillis: 3000,
    query_timeout: 7000,
    application_name: 'v2-offline-stored-ops',
    options:
      '-c statement_timeout=5000 -c lock_timeout=2000 -c idle_in_transaction_session_timeout=10000',
  });
  clients.push(client);
  await client.connect();
  const identity = (
    await client.query(
      "SELECT current_setting('cluster_name') AS cluster,current_database() AS db,current_user::text AS role,pg_backend_pid() AS pid",
    )
  ).rows[0];
  if (identity.cluster !== cluster || identity.db !== db || identity.role !== user)
    throw new Error('Disposable native target identity mismatch');
  return client;
}

beforeAll(async () => {
  try {
    const bootstrapPassword = (
      await readFile('.artifacts/native-pg/bootstrap-password', 'utf8')
    ).trim();
    owner = await connect('v2_local_owner', bootstrapPassword, 'postgres');
    // Guard above runs before any DDL. Existing database or V2 role collisions fail closed.
    await owner.query('CREATE DATABASE v2_local_operations');
    observer = await connect('v2_local_owner', bootstrapPassword);
    await observer.query(`DO $roles$ DECLARE r text; BEGIN
      FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
        IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r) THEN EXECUTE format('CREATE ROLE %I',r); END IF;
      END LOOP; END $roles$;
      CREATE TABLE public.v1_sentinel(value text); INSERT INTO public.v1_sentinel VALUES ('unchanged');`);
    const sqlHashes: Record<string, string> = {};
    for (const path of [
      'supabase/drafts/v2-isolated-schema.sql',
      'supabase/drafts/v2-authority-contract.sql',
      'supabase/drafts/v2-content-operations.sql',
    ]) {
      const sql = await readFile(path, 'utf8');
      sqlHashes[path] = createHash('sha256').update(sql).digest('hex');
      if (!sql.trimEnd().endsWith('ROLLBACK;')) throw new Error('Unexpected SQL draft boundary');
      await observer.query(sql.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
    }
    await observer.query(
      "INSERT INTO v2.static_media_allowlist(path,source_reference) VALUES('/images/workshop.jpg','Synthetic native test allowlist')",
    );
    const admin = randomUUID();
    await observer.query(
      "INSERT INTO v2.designated_admin(id,provider,provider_subject,active) VALUES($1,'synthetic','synthetic-native-admin',true)",
      [admin],
    );
    await observer.query(
      `INSERT INTO v2.server_sessions(token_digest,admin_id,admin_epoch,csrf_digest,secret_envelope,key_version,last_seen_at,idle_expires_at,absolute_expires_at)
      VALUES($1,$2,1,$3,decode('aa','hex'),'test',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP+interval '25 minutes',CURRENT_TIMESTAMP+interval '2 hours')`,
      [token, admin, csrf],
    );
    // Local-only LOGIN setup. Password exists in memory, is never logged or copied to files.
    runtimePassword = randomBytes(32).toString('base64url');
    publicPassword = randomBytes(32).toString('base64url');
    for (const [role, password] of [
      ['v2_admin_runtime', runtimePassword],
      ['v2_public_runtime', publicPassword],
    ]) {
      const command = (
        await observer.query(
          "SELECT format('ALTER ROLE %I LOGIN PASSWORD %L',$1::text,$2::text) AS sql",
          [role, password],
        )
      ).rows[0].sql;
      await observer.query(command);
    }
    a = await connect('v2_admin_runtime', runtimePassword);
    b = await connect('v2_admin_runtime', runtimePassword);
    bPid = (await b.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
    const identity = (
      await a.query(`SELECT current_user::text AS role,session_user::text AS session,
      (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb) AS privileged,
      pg_has_role(current_user,'v2_operation_owner','MEMBER') AS operation_member,
      pg_has_role(current_user,'v2_schema_owner','MEMBER') AS schema_member FROM pg_roles WHERE rolname=current_user`)
    ).rows[0];
    expect(identity).toEqual({
      role: 'v2_admin_runtime',
      session: 'v2_admin_runtime',
      privileged: false,
      operation_member: false,
      schema_member: false,
    });
    const pids = await Promise.all(
      [a, b, observer].map((client) => client.query('SELECT pg_backend_pid() AS pid')),
    );
    expect(new Set(pids.map((result) => result.rows[0].pid)).size).toBe(3);
    await expect(a.query('SELECT * FROM v2.content_items')).rejects.toMatchObject({
      code: '42501',
    });
    await expect(a.query('SELECT * FROM public.v1_sentinel')).rejects.toMatchObject({
      code: '42501',
    });
    console.info('Native stored-operation SQL SHA256', JSON.stringify(sqlHashes));
  } catch (error) {
    // Never expose driver context from fixture password DDL or connection options.
    const code =
      typeof (error as { code?: unknown })?.code === 'string'
        ? (error as { code: string }).code
        : 'SETUP_GUARD';
    throw new Error(
      `Native operations setup failed (${code}); verify disposable cluster and fresh fixtures.`,
    );
  }
});
afterEach(async () => {
  await Promise.allSettled(
    [a, b, observer].filter(Boolean).map((client) => client.query('ROLLBACK')),
  );
});
afterAll(async () => {
  await Promise.allSettled(clients.map((client) => client.end()));
});

async function begin(client: Client, lockTimeout = '2s') {
  await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
  await client.query("SELECT set_config('lock_timeout',$1,true)", [lockTimeout]);
}
async function call<T extends QueryResultRow = { value: Document }>(
  client: Client,
  sql: string,
  values: unknown[],
) {
  return (await client.query<T>(sql, values)).rows[0];
}
async function create(client: Client, draft = doc()) {
  return (
    await call(client, "SELECT v2.create_content($1,$2,'service',$3::jsonb) AS value", [
      token,
      csrf,
      JSON.stringify(draft),
    ])
  ).value;
}
async function content(id: string) {
  return (await call(a, 'SELECT v2.admin_content($1,$2) AS value', [token, id])).value;
}
async function waitForLock(pid = bPid) {
  const deadline = Date.now() + 1500;
  while (Date.now() < deadline) {
    if (
      (await observer.query('SELECT wait_event_type FROM pg_stat_activity WHERE pid=$1', [pid]))
        .rows[0]?.wait_event_type === 'Lock'
    )
      return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error('Independent runtime backend lock wait not observed');
}
async function race(
  firstSql: string,
  firstValues: unknown[],
  secondSql: string,
  secondValues: unknown[],
) {
  await begin(a);
  try {
    const first = await call(a, firstSql, firstValues);
    await begin(b);
    const second = outcome(call(b, secondSql, secondValues));
    try {
      await waitForLock();
    } finally {
      await a.query('COMMIT');
    }
    const result = await second;
    await b.query('ROLLBACK');
    return { first, second: result };
  } finally {
    await Promise.allSettled([a, b].map((client) => client.query('ROLLBACK')));
  }
}

it('C02: save holds identity; stale concurrent publish conflicts and cannot publish mixed content', async () => {
  const initial = await create(a);
  const edited = { ...initial.draft, title: 'Bản sửa chưa công bố' };
  const result = await race(
    'SELECT v2.save_content($1,$2,$3,$4,$5::jsonb) AS value',
    [token, csrf, initial.id, 1, JSON.stringify(edited)],
    'SELECT v2.publish_content($1,$2,$3,$4) AS value',
    [token, csrf, initial.id, 1],
  );
  expect(result.second).toEqual({ error: { code: '40001' } });
  const saved = await content(initial.id);
  expect(saved).toMatchObject({ version: 2, published: null, draft: { title: edited.title } });
  const published = (
    await call(a, 'SELECT v2.publish_content($1,$2,$3,$4) AS value', [token, csrf, initial.id, 2])
  ).value;
  expect(published.published).toMatchObject({ title: edited.title, revision: 1 });
});

it('C03a: concurrent creates for the same slug commit exactly one identity and claim', async () => {
  const draft = doc();
  const result = await race(
    "SELECT v2.create_content($1,$2,'service',$3::jsonb) AS value",
    [token, csrf, JSON.stringify(draft)],
    "SELECT v2.create_content($1,$2,'service',$3::jsonb) AS value",
    [token, csrf, JSON.stringify(draft)],
  );
  expect(result.second).toEqual({ error: { code: '23505' } });
  expect(
    (
      await observer.query('SELECT content_id FROM v2.content_slug_claims WHERE slug=$1', [
        draft.slug,
      ])
    ).rows,
  ).toEqual([{ content_id: result.first.value.id }]);
  expect(
    (await observer.query('SELECT content_id FROM v2.content_drafts WHERE slug=$1', [draft.slug]))
      .rows,
  ).toHaveLength(1);
});

it('C03b: save claim blocks a competing create while old published slug remains reserved', async () => {
  const initial = await create(a);
  await call(a, 'SELECT v2.publish_content($1,$2,$3,$4) AS value', [token, csrf, initial.id, 1]);
  const edited = { ...initial.draft, slug: `new-${randomUUID()}` };
  const result = await race(
    'SELECT v2.save_content($1,$2,$3,$4,$5::jsonb) AS value',
    [token, csrf, initial.id, 2, JSON.stringify(edited)],
    "SELECT v2.create_content($1,$2,'service',$3::jsonb) AS value",
    [token, csrf, JSON.stringify(edited)],
  );
  expect(result.second).toEqual({ error: { code: '23505' } });
  expect(
    (
      await observer.query(
        'SELECT slug FROM v2.content_slug_claims WHERE content_id=$1 ORDER BY slug',
        [initial.id],
      )
    ).rows
      .map((row) => row.slug)
      .sort(),
  ).toEqual([initial.draft.slug, edited.slug].sort());
  await expect(create(b, doc(initial.draft.slug))).rejects.toMatchObject({ code: '23505' });
});

it('C09: concurrent contact status changes reject the stale writer and preserve snapshot/customer data', async () => {
  const item = await create(a);
  await call(a, 'SELECT v2.publish_content($1,$2,$3,$4) AS value', [token, csrf, item.id, 1]);
  const id = randomUUID();
  const receipt = randomUUID();
  await observer.query(
    `INSERT INTO v2.contact_requests(id,receipt,name,phone_e164,description,service_id,service_revision,service_title,service_slug,service_summary)
    VALUES($1,$2,'Người thử','+84912345678','Nội dung bất biến',$3,1,$4,$5,$6)`,
    [id, receipt, item.id, item.draft.title, item.draft.slug, item.draft.summary],
  );
  const result = await race(
    'SELECT v2.update_contact_status($1,$2,$3,$4,$5) AS value',
    [token, csrf, id, 1, 'contacted'],
    'SELECT v2.update_contact_status($1,$2,$3,$4,$5) AS value',
    [token, csrf, id, 1, 'cancelled'],
  );
  expect(result.second).toEqual({ error: { code: '40001' } });
  expect(
    (
      await observer.query(
        'SELECT status,version::integer,description,service_slug,receipt FROM v2.contact_requests WHERE id=$1',
        [id],
      )
    ).rows,
  ).toEqual([
    {
      status: 'contacted',
      version: 2,
      description: 'Nội dung bất biến',
      service_slug: item.draft.slug,
      receipt,
    },
  ]);
});

it('C13: bounded lock timeout rolls back the failed mutation and connection remains reusable', async () => {
  const initial = await create(a);
  const edited = { ...initial.draft, title: 'Không được ghi sau timeout' };
  await begin(a);
  try {
    await call(a, 'SELECT v2.save_content($1,$2,$3,$4,$5::jsonb) AS value', [
      token,
      csrf,
      initial.id,
      1,
      JSON.stringify(initial.draft),
    ]);
    await begin(b, '350ms');
    const pending = outcome(
      call(b, 'SELECT v2.save_content($1,$2,$3,$4,$5::jsonb) AS value', [
        token,
        csrf,
        initial.id,
        1,
        JSON.stringify(edited),
      ]),
    );
    await waitForLock();
    expect(await pending).toEqual({ error: { code: '55P03' } });
    await b.query('ROLLBACK');
    await a.query('COMMIT');
    const current = await content(initial.id);
    expect(current).toMatchObject({ version: 2, draft: { title: initial.draft.title } });
    const reused = (
      await call(b, 'SELECT v2.save_content($1,$2,$3,$4,$5::jsonb) AS value', [
        token,
        csrf,
        initial.id,
        2,
        JSON.stringify(edited),
      ])
    ).value;
    expect(reused).toMatchObject({ version: 3, draft: { title: edited.title } });
  } finally {
    await Promise.allSettled([a, b].map((client) => client.query('ROLLBACK')));
  }
  expect((await observer.query('SELECT value FROM public.v1_sentinel')).rows).toEqual([
    { value: 'unchanged' },
  ]);
});

it('C08a: real backend termination rolls back uncommitted identity and leaves its slug reusable', async () => {
  const victim = await connect('v2_admin_runtime', runtimePassword);
  // pg_terminate_backend deliberately emits an asynchronous connection error.
  victim.on('error', () => {});
  const pid = (await victim.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  const draft = doc();
  await begin(victim);
  const tentative = await create(victim, draft);
  expect(
    (await observer.query('SELECT id FROM v2.content_items WHERE id=$1', [tentative.id])).rows,
  ).toEqual([]);
  expect(
    (await observer.query('SELECT pg_terminate_backend($1) AS terminated', [pid])).rows,
  ).toEqual([{ terminated: true }]);
  const disconnected = await outcome(victim.query('COMMIT'));
  expect(disconnected).toHaveProperty('error');
  const fresh = await connect('v2_admin_runtime', runtimePassword);
  const recovered = await create(fresh, draft);
  expect(recovered.id).not.toBe(tentative.id);
  expect(
    (
      await observer.query('SELECT content_id FROM v2.content_slug_claims WHERE slug=$1', [
        draft.slug,
      ])
    ).rows,
  ).toEqual([{ content_id: recovered.id }]);
  expect(
    (await observer.query('SELECT id FROM v2.content_items WHERE id=$1', [tentative.id])).rows,
  ).toEqual([]);
});

it('C08b: injected lost acknowledgement after a real COMMIT replays the same contact receipt exactly once', async () => {
  const item = await create(a);
  await call(a, 'SELECT v2.publish_content($1,$2,$3,$4) AS value', [token, csrf, item.id, 1]);
  const publicClient = await connect('v2_public_runtime', publicPassword);
  await expect(publicClient.query('SELECT * FROM v2.contact_requests')).rejects.toMatchObject({
    code: '42501',
  });
  const input = {
    name: 'Người thử',
    phone: '+84912345678',
    serviceId: item.id,
    serviceRevision: 1,
    description: 'Nhu cầu minh họa',
    location: '',
    timeframe: '',
  };
  const keyDigest = createHash('sha256').update(`ack-loss-${randomUUID()}`).digest();
  const canonical = JSON.stringify([
    'v1',
    input.name,
    input.phone,
    input.serviceId,
    input.serviceRevision,
    input.description,
    input.location,
    input.timeframe,
  ]);
  const fingerprint = createHmac('sha256', Buffer.alloc(32, 7)).update(canonical).digest();
  const values = [JSON.stringify(input), keyDigest, fingerprint, 'native-test'];
  const sql = 'SELECT v2.submit_contact($1::jsonb,$2,$3,$4) AS value';
  let originalReceipt: string | undefined;
  const acknowledgement = await outcome(
    (async () => {
      await begin(publicClient);
      originalReceipt = (
        await call<{ value: { receipt: string; createdAt: string } }>(publicClient, sql, values)
      ).value.receipt;
      await publicClient.query('COMMIT');
      // App-layer injection, not a claim that the wire COMMIT response was really lost.
      throw Object.assign(new Error('Simulated acknowledgement unavailable'), {
        code: 'SIMULATED_ACK_LOSS',
      });
    })(),
  );
  expect(acknowledgement).toEqual({ error: { code: 'SIMULATED_ACK_LOSS' } });
  const replay = (
    await call<{ value: { receipt: string; createdAt: string } }>(publicClient, sql, values)
  ).value;
  expect(replay.receipt).toBe(originalReceipt);
  expect(
    (await observer.query('SELECT receipt FROM v2.contact_requests WHERE service_id=$1', [item.id]))
      .rows,
  ).toEqual([{ receipt: originalReceipt }]);
  expect(
    (
      await observer.query('SELECT request_id FROM v2.contact_idempotency WHERE key_digest=$1', [
        keyDigest,
      ])
    ).rows,
  ).toHaveLength(1);
});
