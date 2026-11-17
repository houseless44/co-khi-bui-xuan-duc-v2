import { Client } from 'pg';
import { readFile } from 'node:fs/promises';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import type { TransactionClient } from '../../src/lib/postgres-transactions';
vi.mock('server-only', () => ({}));
import {
  createDurableSession,
  verifyDurableSession,
  revokeDurableSession,
  claimSessionRefresh,
  completeSessionRefresh,
  refreshDurableSession,
  reserveLoginAttempts,
  type SessionRefreshClaim,
} from '../../src/lib/durable-session';

// Deliberately not configurable by DATABASE_URL/env: this is an already owned disposable cluster.
const database = 'v2_local_operations';
const cluster = 'v2-disposable-native';
const runtimeRole = 'v2_session_runtime';
const clients: Client[] = [];
const closed = new Set<Client>();
const keys = { activeVersion: 'native-v1', keys: new Map([['native-v1', randomBytes(32)]]) };
const credentials = {
  accessToken: 'synthetic-native-access',
  refreshToken: 'synthetic-native-refresh',
  expiresAt: 2_000_000_000,
};
const subject = `native-session-${randomUUID()}`;
let observer: Client;
let a: Client;
let b: Client;
let runtimePassword: string;
let restoreAdmin:
  { id: string; provider: string; provider_subject: string; active: boolean } | undefined;
let changedLogin = false;

async function connect(user: string, password: string) {
  const client = new Client({
    host: '127.0.0.1',
    port: 15432,
    database,
    user,
    password,
    connectionTimeoutMillis: 3000,
    query_timeout: 7000,
    application_name: 'v2-offline-session-contract',
    options:
      '-c statement_timeout=5000 -c lock_timeout=2000 -c idle_in_transaction_session_timeout=10000',
  });
  clients.push(client);
  await client.connect();
  const identity = (
    await client.query(`SELECT current_setting('cluster_name') AS cluster,
    current_database() AS db,current_user::text AS role,session_user::text AS session`)
  ).rows[0];
  if (
    identity.cluster !== cluster ||
    identity.db !== database ||
    identity.role !== user ||
    identity.session !== user
  )
    throw new Error('Disposable session target identity mismatch');
  return client;
}
const connection = (client: Client): TransactionClient => ({
  query: async <T extends Record<string, unknown>>(sql: string, values?: readonly unknown[]) =>
    client.query<T>(sql, values ? [...values] : undefined),
});
const digest = (token: string) => createHash('sha256').update(token).digest();
async function newSession(client = a) {
  return createDurableSession(connection(client), { providerSubject: subject, credentials }, keys);
}
function outcome<T>(
  promise: Promise<T>,
): Promise<{ ok: true; value: T } | { ok: false; code: string; status: number }> {
  return promise.then(
    (value) => ({ ok: true, value }),
    (error) => ({
      ok: false,
      code: typeof error?.code === 'string' ? error.code : 'UNEXPECTED',
      status: typeof error?.status === 'number' ? error.status : 0,
    }),
  );
}
async function waitForLocks(pids: number[]) {
  const deadline = Date.now() + 1500;
  while (Date.now() < deadline) {
    const rows = (
      await observer.query(
        `SELECT pid FROM pg_stat_activity
      WHERE pid=ANY($1::integer[]) AND wait_event_type='Lock'`,
        [pids],
      )
    ).rows;
    if (rows.length === pids.length) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error('Expected independent session backend lock waits were not observed');
}
async function pid(client: Client) {
  return Number((await client.query('SELECT pg_backend_pid() AS pid')).rows[0].pid);
}

beforeAll(async () => {
  try {
    const bootstrapPassword = (
      await readFile('.artifacts/native-pg/bootstrap-password', 'utf8')
    ).trim();
    observer = await connect('v2_local_owner', bootstrapPassword);
    const admin = (
      await observer.query(
        `SELECT id,provider,provider_subject,active FROM v2.designated_admin WHERE singleton=1`,
      )
    ).rows;
    if (admin.length !== 1) throw new Error('Expected existing synthetic operation fixture');
    const leaseColumns = (
      await observer.query(`SELECT 1 FROM information_schema.columns
      WHERE table_schema='v2' AND table_name='server_sessions' AND column_name LIKE 'refresh_lease_%'`)
    ).rows;
    const role = (
      await observer.query(
        `SELECT rolcanlogin,rolsuper,rolbypassrls,rolcreaterole,rolcreatedb,rolreplication
      FROM pg_roles WHERE rolname=$1`,
        [runtimeRole],
      )
    ).rows;
    if (
      leaseColumns.length ||
      role.length !== 1 ||
      Object.values(role[0]).some((value) => value !== false)
    )
      throw new Error('Session schema/role collision: do not adopt previous or unsafe fixtures');
    const sql = await readFile('supabase/drafts/v2-session-operations.sql', 'utf8');
    if (!sql.trimEnd().endsWith('ROLLBACK;')) throw new Error('Session SQL draft guard mismatch');
    await observer.query(sql.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
    restoreAdmin = admin[0];
    await observer.query(
      `UPDATE v2.designated_admin SET provider='supabase',provider_subject=$1,active=true WHERE singleton=1`,
      [subject],
    );
    runtimePassword = randomBytes(32).toString('base64url');
    const command = (
      await observer.query(
        `SELECT format('ALTER ROLE %I LOGIN PASSWORD %L',$1::text,$2::text) AS sql`,
        [runtimeRole, runtimePassword],
      )
    ).rows[0].sql;
    await observer.query(command);
    changedLogin = true;
    a = await connect(runtimeRole, runtimePassword);
    b = await connect(runtimeRole, runtimePassword);
    const privilege = (
      await a.query(`SELECT (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolreplication) AS privileged,
      pg_has_role(current_user,'v2_schema_owner','MEMBER') AS schema_member,
      pg_has_role(current_user,'v2_operation_owner','MEMBER') AS operation_member FROM pg_roles WHERE rolname=current_user`)
    ).rows[0];
    expect(privilege).toEqual({ privileged: false, schema_member: false, operation_member: false });
    expect(new Set(await Promise.all([a, b, observer].map(pid))).size).toBe(3);
    await expect(a.query('SELECT * FROM public.v1_sentinel')).rejects.toMatchObject({
      code: '42501',
    });
    await expect(a.query('SELECT * FROM v2.contact_requests')).rejects.toMatchObject({
      code: '42501',
    });
    console.info(
      'Native session additive SQL SHA256',
      createHash('sha256').update(sql).digest('hex'),
    );
  } catch (error) {
    const code =
      typeof (error as { code?: unknown })?.code === 'string'
        ? (error as { code: string }).code
        : 'SETUP_GUARD';
    throw new Error(
      `Native session setup failed (${code}); requires fresh owned operations fixtures and absent session extension.`,
    );
  }
});
afterEach(async () => {
  await Promise.allSettled(
    clients.filter((client) => !closed.has(client)).map((client) => client.query('ROLLBACK')),
  );
});
afterAll(async () => {
  try {
    if (observer && restoreAdmin)
      await observer.query(
        `UPDATE v2.designated_admin
      SET provider=$1,provider_subject=$2,active=$3 WHERE id=$4`,
        [
          restoreAdmin.provider,
          restoreAdmin.provider_subject,
          restoreAdmin.active,
          restoreAdmin.id,
        ],
      );
    if (observer && changedLogin)
      await observer.query('ALTER ROLE v2_session_runtime NOLOGIN PASSWORD NULL');
  } catch {
    throw new Error(
      'Disposable session fixture restoration failed; preserve cluster for inspection.',
    );
  } finally {
    await Promise.allSettled(
      clients.filter((client) => !closed.has(client)).map((client) => client.end()),
    );
  }
});

it('C10: independent broker logins race for one refresh lease and only one wins', async () => {
  const session = await newSession();
  const pids = await Promise.all([a, b].map(pid));
  await observer.query('BEGIN');
  await observer.query(
    'SELECT token_digest FROM v2.server_sessions WHERE token_digest=$1 FOR UPDATE',
    [digest(session.token)],
  );
  const first = outcome(claimSessionRefresh(connection(a), session.token, keys));
  const second = outcome(claimSessionRefresh(connection(b), session.token, keys));
  try {
    await waitForLocks(pids);
  } finally {
    await observer.query('COMMIT');
  }
  const outcomes = await Promise.all([first, second]);
  expect(outcomes.filter((result) => result.ok).length).toBe(1);
  expect(
    outcomes.filter((result) => !result.ok && result.code === 'REFRESH_IN_PROGRESS').length,
  ).toBe(1);
  const winner = outcomes.find(
    (result): result is { ok: true; value: SessionRefreshClaim } => result.ok,
  );
  if (!winner) throw new Error('Refresh lease winner missing');
  await completeSessionRefresh(
    connection(a),
    winner.value,
    { ...credentials, refreshToken: 'synthetic-rotated' },
    keys,
  );
  await revokeDurableSession(connection(b), session.token);
});

it('C10: logout from another connection while provider HTTP is pending fences completion', async () => {
  const session = await newSession();
  let leased = false;
  const withConnection = async <T>(operation: (client: TransactionClient) => Promise<T>) => {
    if (leased) throw new Error('Connection lease overlaps provider callback');
    leased = true;
    try {
      return await operation(connection(a));
    } finally {
      leased = false;
    }
  };
  const result = await outcome(
    refreshDurableSession(withConnection, session.token, keys, async () => {
      expect(leased).toBe(false);
      await revokeDurableSession(connection(b), session.token);
      return { ...credentials, refreshToken: 'synthetic-late-result' };
    }),
  );
  expect(result.ok).toBe(false);
  expect(!result.ok && result.code).toBe('AUTH_UNAVAILABLE');
  const denied = await outcome(verifyDurableSession(connection(b), session.token));
  expect(!denied.ok && denied.status).toBe(401);
  const state = (
    await observer.query(
      `SELECT revoked_at IS NOT NULL AS revoked,
    refresh_lease_id IS NULL AS no_lease FROM v2.server_sessions WHERE token_digest=$1`,
      [digest(session.token)],
    )
  ).rows[0];
  expect(state).toEqual({ revoked: true, no_lease: true });
});

it('C10: session expiring during an observed independent row-lock wait cannot be touched alive', async () => {
  const session = await newSession();
  const waitingPid = await pid(b);
  await observer.query('BEGIN');
  await observer.query(
    `WITH stamp AS MATERIALIZED(SELECT clock_timestamp() AS at)
    UPDATE v2.server_sessions SET last_seen_at=stamp.at,idle_expires_at=stamp.at+interval '300 milliseconds'
    FROM stamp WHERE token_digest=$1`,
    [digest(session.token)],
  );
  const waiting = outcome(verifyDurableSession(connection(b), session.token));
  try {
    await waitForLocks([waitingPid]);
    await observer.query('SELECT pg_sleep(0.4)');
  } finally {
    await observer.query('COMMIT');
  }
  const result = await waiting;
  expect(!result.ok && result.status).toBe(401);
});

it('C11: eleven actual broker connections commit exactly ten reservations and deny one', async () => {
  const brokers = [
    a,
    b,
    ...(await Promise.all(Array.from({ length: 9 }, () => connect(runtimeRole, runtimePassword)))),
  ];
  const input = {
    trustedClient: `native-${randomUUID()}`,
    account: 'native-session@example.invalid',
    keys: [{ version: `native-${randomUUID()}`, key: randomBytes(32) }],
  };
  const results = await Promise.all(
    brokers.map((client) => outcome(reserveLoginAttempts(connection(client), input))),
  );
  expect(results.filter((result) => result.ok).length).toBe(10);
  expect(results.filter((result) => !result.ok && result.status === 429).length).toBe(1);
  const counters = (
    await observer.query('SELECT attempts FROM v2.auth_rate_counters WHERE key_version=$1', [
      input.keys[0].version,
    ])
  ).rows;
  expect(counters.length).toBe(2);
  expect(counters.every((row) => row.attempts === 10)).toBe(true);
});

it('C11: a committed opaque session remains verifiable after creator disconnect and reader reconnect', async () => {
  const creator = await connect(runtimeRole, runtimePassword);
  const session = await newSession(creator);
  const creatorPid = await pid(creator);
  await creator.end();
  closed.add(creator);
  const reader = await connect(runtimeRole, runtimePassword);
  expect(await pid(reader)).not.toBe(creatorPid);
  const verified = await verifyDurableSession(connection(reader), session.token, session.csrfToken);
  expect(verified.adminId === restoreAdmin?.id).toBe(true);
  await revokeDurableSession(connection(reader), session.token);
});
