import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import type { TransactionClient } from '../../src/lib/postgres-transactions';
vi.mock('server-only', () => ({}));
import {
  createDurableSession,
  verifyDurableSession,
  revokeDurableSession,
  reserveLoginAttempts,
  claimSessionRefresh,
  completeSessionRefresh,
  refreshDurableSession,
} from '../../src/lib/durable-session';

const admin = '746b9359-a621-4860-8900-bffda655d88a';
const keys = { activeVersion: 'v1', keys: new Map([['v1', new Uint8Array(32).fill(7)]]) };
const credentials = {
  accessToken: 'test-access',
  refreshToken: 'test-refresh',
  expiresAt: 2_000_000_000,
};
let db: PGlite;
let client: TransactionClient;

beforeAll(async () => {
  db = await PGlite.create();
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
  for (const path of [
    'supabase/drafts/v2-isolated-schema.sql',
    'supabase/drafts/v2-authority-contract.sql',
    'supabase/drafts/v2-session-operations.sql',
  ]) {
    const sql = await readFile(path, 'utf8');
    expect(sql.trimEnd().endsWith('ROLLBACK;')).toBe(true);
    if (path.endsWith('v2-session-operations.sql')) {
      await db.exec(sql);
      const rolledBack = await db.query(`SELECT 1 FROM information_schema.columns
        WHERE table_schema='v2' AND table_name='server_sessions' AND column_name='refresh_lease_id'`);
      expect(rolledBack.rows).toHaveLength(0);
    }
    await db.exec(sql.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
  }
  client = {
    query: async <T extends Record<string, unknown>>(sql: string, values?: readonly unknown[]) =>
      db.query<T>(sql, values ? [...values] : undefined),
  };
}, 30_000);
beforeEach(async () => {
  // This is the test-owned disposable database, never a configured/live connection.
  await db.exec('TRUNCATE v2.server_sessions,v2.auth_rate_counters,v2.designated_admin CASCADE');
  await db.query(
    `INSERT INTO v2.designated_admin(id,provider,provider_subject,active) VALUES ($1,'supabase','verified-admin',true)`,
    [admin],
  );
});
afterAll(async () => {
  await db?.close();
});

async function create() {
  return createDurableSession(client, { providerSubject: 'verified-admin', credentials }, keys);
}

describe('durable SQL session contract (one PGlite connection, not a race proof)', () => {
  it('persists only token digest/encrypted credentials and verifies through a new caller', async () => {
    const session = await create();
    expect(session.token).toHaveLength(43);
    expect(session.csrfToken).toHaveLength(43);
    const row = (
      await db.query<Record<string, unknown>>(
        `SELECT encode(token_digest,'hex') AS digest, secret_envelope FROM v2.server_sessions`,
      )
    ).rows[0];
    expect(row.digest).not.toBe(session.token);
    expect(Buffer.from(row.secret_envelope as Uint8Array).toString()).not.toContain(
      credentials.refreshToken,
    );
    await expect(
      verifyDurableSession(client, session.token, session.csrfToken),
    ).resolves.toMatchObject({ adminId: admin, adminEpoch: 1 });
    await expect(verifyDurableSession(client, session.token, 'wrong-csrf')).rejects.toMatchObject({
      status: 403,
    });
    await expect(verifyDurableSession(client, 'unknown')).rejects.toMatchObject({ status: 401 });
  });
  it('rejects unknown provider identity, revoked sessions and changed admin epoch', async () => {
    await expect(
      createDurableSession(client, { providerSubject: 'other', credentials }, keys),
    ).rejects.toMatchObject({ status: 401 });
    const first = await create();
    await revokeDurableSession(client, first.token);
    await expect(verifyDurableSession(client, first.token)).rejects.toMatchObject({ status: 401 });
    const second = await create();
    await db.exec('UPDATE v2.designated_admin SET auth_epoch=auth_epoch+1');
    await expect(verifyDurableSession(client, second.token)).rejects.toMatchObject({ status: 401 });
  });
  it('never revives expired idle/absolute sessions', async () => {
    const session = await create();
    await db.exec(`UPDATE v2.server_sessions SET created_at=CURRENT_TIMESTAMP-interval '9 hours',
      last_seen_at=CURRENT_TIMESTAMP-interval '2 hours', idle_expires_at=CURRENT_TIMESTAMP-interval '90 minutes',
      absolute_expires_at=CURRENT_TIMESTAMP-interval '1 hour'`);
    await expect(verifyDurableSession(client, session.token)).rejects.toMatchObject({
      status: 401,
    });
  });
  it('fences refreshes, rejects a second claim and retains rotated credentials', async () => {
    const session = await create();
    const claim = await claimSessionRefresh(client, session.token, keys);
    expect(claim.credentials.refreshToken).toBe(credentials.refreshToken);
    await expect(claimSessionRefresh(client, session.token, keys)).rejects.toMatchObject({
      status: 409,
    });
    await completeSessionRefresh(
      client,
      claim,
      { ...credentials, refreshToken: 'rotated-test' },
      keys,
    );
    const next = await claimSessionRefresh(client, session.token, keys);
    expect(next.credentials.refreshToken).toBe('rotated-test');
    await expect(completeSessionRefresh(client, claim, credentials, keys)).rejects.toMatchObject({
      status: 401,
    });
  });
  it('cannot complete refresh after logout, epoch change or expired lease', async () => {
    const session = await create();
    const claim = await claimSessionRefresh(client, session.token, keys);
    await revokeDurableSession(client, session.token);
    await expect(completeSessionRefresh(client, claim, credentials, keys)).rejects.toMatchObject({
      status: 401,
    });
    const second = await create();
    const old = await claimSessionRefresh(client, second.token, keys);
    await db.exec(
      `UPDATE v2.server_sessions SET refresh_lease_expires_at=CURRENT_TIMESTAMP-interval '1 second' WHERE revoked_at IS NULL`,
    );
    await expect(claimSessionRefresh(client, second.token, keys)).rejects.toMatchObject({
      status: 401,
    });
    await expect(completeSessionRefresh(client, old, credentials, keys)).rejects.toMatchObject({
      status: 401,
    });
    await expect(verifyDurableSession(client, second.token)).rejects.toMatchObject({ status: 401 });
    const third = await create();
    const previousEpoch = await claimSessionRefresh(client, third.token, keys);
    await db.exec('UPDATE v2.designated_admin SET auth_epoch=auth_epoch+1');
    await expect(
      completeSessionRefresh(client, previousEpoch, credentials, keys),
    ).rejects.toMatchObject({ status: 401 });
  });
  it('releases the SQL transaction across provider HTTP and invalidates ambiguous failures', async () => {
    const session = await create();
    let leased = false;
    const withConnection = async <T>(operation: (connection: TransactionClient) => Promise<T>) => {
      expect(leased).toBe(false);
      leased = true;
      try {
        return await operation(client);
      } finally {
        leased = false;
      }
    };
    const refresh = vi.fn(async () => {
      expect(leased).toBe(false);
      return { ...credentials, refreshToken: 'new-token' };
    });
    await refreshDurableSession(withConnection, session.token, keys, refresh);
    expect(refresh).toHaveBeenCalledTimes(1);
    await expect(
      refreshDurableSession(withConnection, session.token, keys, async () => {
        throw new Error('provider-private');
      }),
    ).rejects.toMatchObject({ code: 'AUTH_UNAVAILABLE' });
    await expect(verifyDurableSession(client, session.token)).rejects.toMatchObject({
      status: 401,
    });
  });
  it('reserves both shared counters atomically and keeps old-key windows across rotation', async () => {
    const limiterKeys = [{ version: 'v1', key: new Uint8Array(32).fill(4) }];
    const input = {
      trustedClient: 'loopback-test',
      account: 'admin@example.invalid',
      keys: limiterKeys,
    };
    for (let index = 0; index < 10; index++) await reserveLoginAttempts(client, input);
    await expect(reserveLoginAttempts(client, input)).rejects.toMatchObject({ status: 429 });
    await expect(
      reserveLoginAttempts(client, {
        ...input,
        keys: [...limiterKeys, { version: 'v2', key: new Uint8Array(32).fill(5) }],
      }),
    ).rejects.toMatchObject({ status: 429 });
    const rows = (
      await db.query<Record<string, unknown>>('SELECT attempts FROM v2.auth_rate_counters')
    ).rows;
    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.attempts === 10)).toBe(true);
    await db.exec(
      `UPDATE v2.auth_rate_counters SET window_started_at=CURRENT_TIMESTAMP-interval '16 minutes', window_expires_at=CURRENT_TIMESTAMP-interval '1 minute'`,
    );
    await reserveLoginAttempts(client, input);
    expect(
      (
        await db.query<Record<string, unknown>>('SELECT attempts FROM v2.auth_rate_counters')
      ).rows.every((row) => row.attempts === 1),
    ).toBe(true);
  });
  it('fails closed on inactive admin, stale credentials, corrupt envelope and missing keys', async () => {
    await expect(
      createDurableSession(
        client,
        { providerSubject: 'verified-admin', credentials: { ...credentials, expiresAt: 1 } },
        keys,
      ),
    ).rejects.toMatchObject({ status: 401 });
    const session = await create();
    await expect(
      claimSessionRefresh(client, session.token, { activeVersion: 'missing', keys: new Map() }),
    ).rejects.toMatchObject({ status: 503 });
    await db.exec("UPDATE v2.server_sessions SET secret_envelope=decode('010203','hex')");
    await expect(claimSessionRefresh(client, session.token, keys)).rejects.toMatchObject({
      status: 503,
    });
    expect(
      (await db.query<Record<string, unknown>>('SELECT refresh_lease_id FROM v2.server_sessions'))
        .rows[0].refresh_lease_id,
    ).toBeNull();
    await db.exec('UPDATE v2.designated_admin SET active=false');
    await expect(verifyDurableSession(client, session.token)).rejects.toMatchObject({
      status: 401,
    });
  });
  it('rotates encrypted material to the active key without extending session lifetime', async () => {
    const session = await create();
    const before = (
      await db.query<Record<string, unknown>>('SELECT absolute_expires_at FROM v2.server_sessions')
    ).rows[0].absolute_expires_at;
    const nextKeys = {
      activeVersion: 'v2',
      keys: new Map([...keys.keys, ['v2', new Uint8Array(32).fill(8)]]),
    };
    const claim = await claimSessionRefresh(client, session.token, nextKeys);
    await completeSessionRefresh(client, claim, credentials, nextKeys);
    const row = (
      await db.query<Record<string, unknown>>(
        'SELECT key_version,absolute_expires_at FROM v2.server_sessions',
      )
    ).rows[0];
    expect(row.key_version).toBe('v2');
    expect(row.absolute_expires_at).toEqual(before);
    await expect(claimSessionRefresh(client, session.token, keys)).rejects.toMatchObject({
      status: 503,
    });
  });
  it('rolls back a created session if COMMIT fails without exposing raw DB details', async () => {
    const failing: TransactionClient = {
      query: async <T extends Record<string, unknown>>(
        sql: string,
        values?: readonly unknown[],
      ) => {
        if (sql === 'COMMIT') throw new Error('private-database-message');
        return client.query<T>(sql, values);
      },
    };
    const error = await createDurableSession(
      failing,
      { providerSubject: 'verified-admin', credentials },
      keys,
    ).catch((value: unknown) => value);
    expect(error).toMatchObject({ code: 'AUTH_UNAVAILABLE', status: 503 });
    expect(String(error)).not.toContain('private-database');
    expect(
      (await db.query<Record<string, unknown>>('SELECT token_digest FROM v2.server_sessions')).rows,
    ).toHaveLength(0);
  });
  it('uses only the dedicated broker ACL and denies identity/business/delete access', async () => {
    await db.exec(
      "CREATE TABLE public.session_v1_sentinel(value text); INSERT INTO public.session_v1_sentinel VALUES ('unchanged'); SET ROLE v2_session_runtime",
    );
    try {
      const session = await create();
      await verifyDurableSession(client, session.token, session.csrfToken);
      const claim = await claimSessionRefresh(client, session.token, keys);
      await completeSessionRefresh(client, claim, credentials, keys);
      await reserveLoginAttempts(client, {
        trustedClient: 'test',
        account: 'admin@example.invalid',
        keys: [{ version: 'v1', key: new Uint8Array(32).fill(4) }],
      });
      await revokeDurableSession(client, session.token);
      for (const sql of [
        'SELECT * FROM v2.contact_requests',
        'SELECT * FROM v2.content_drafts',
        'SELECT * FROM v2.media_assets',
        'SELECT * FROM public.session_v1_sentinel',
        'DELETE FROM v2.server_sessions',
        'UPDATE v2.designated_admin SET active=false',
        "UPDATE v2.designated_admin SET provider_subject='forged'",
        "UPDATE v2.server_sessions SET absolute_expires_at=absolute_expires_at+interval '1 second'",
      ])
        await expect(db.exec(sql)).rejects.toMatchObject({ code: '42501' });
    } finally {
      await db.exec('RESET ROLE');
    }
  });
  it('evaluates expiry after BEGIN and lock work using wall clock, not transaction start', async () => {
    const session = await create();
    const delayed = (field: 'idle_expires_at' | 'refresh_lease_expires_at'): TransactionClient => ({
      query: async <T extends Record<string, unknown>>(
        sql: string,
        values?: readonly unknown[],
      ) => {
        const result = await client.query<T>(sql, values);
        if (sql.startsWith('BEGIN')) {
          // Constant allowlisted field selected only by the test, never an input handler.
          await db.exec(
            field === 'idle_expires_at'
              ? "UPDATE v2.server_sessions SET last_seen_at=CURRENT_TIMESTAMP,idle_expires_at=CURRENT_TIMESTAMP+interval '50 milliseconds'; SELECT pg_sleep(0.1)"
              : "UPDATE v2.server_sessions SET refresh_lease_expires_at=CURRENT_TIMESTAMP+interval '50 milliseconds'; SELECT pg_sleep(0.1)",
          );
        }
        return result;
      },
    });
    await expect(
      verifyDurableSession(delayed('idle_expires_at'), session.token),
    ).rejects.toMatchObject({ status: 401 });
    // The rejected transaction rolled its short expiry back.
    const claim = await claimSessionRefresh(client, session.token, keys);
    await expect(
      completeSessionRefresh(delayed('refresh_lease_expires_at'), claim, credentials, keys),
    ).rejects.toMatchObject({ status: 401 });
  });
  it('denies expired refresh lease on app verification and business auth even before reclaim/revoke', async () => {
    const session = await create();
    await claimSessionRefresh(client, session.token, keys);
    // A still-live refresh lease does not invalidate the independent opaque app session.
    await verifyDurableSession(client, session.token, session.csrfToken);
    const { createHash } = await import('node:crypto');
    const token = createHash('sha256').update(session.token).digest();
    const csrf = createHash('sha256').update(session.csrfToken).digest();
    await db.exec('SET ROLE v2_session_runtime');
    try {
      await db.query('SELECT v2.require_admin($1,$2)', [token, csrf]);
    } finally {
      await db.exec('RESET ROLE');
    }
    await db.exec(
      "UPDATE v2.server_sessions SET refresh_lease_expires_at=clock_timestamp()-interval '1 second'",
    );
    await expect(
      verifyDurableSession(client, session.token, session.csrfToken),
    ).rejects.toMatchObject({ status: 401 });
    // A business operation's helper must deny without depending on a prior broker request.
    await db.exec('SET ROLE v2_session_runtime');
    try {
      await expect(db.query('SELECT v2.require_admin($1,$2)', [token, csrf])).rejects.toMatchObject(
        { code: '28000' },
      );
    } finally {
      await db.exec('RESET ROLE');
    }
    const state = (
      await db.query<Record<string, unknown>>(
        'SELECT revoked_at,refresh_lease_id FROM v2.server_sessions',
      )
    ).rows[0];
    expect(state.revoked_at).toBeNull();
    expect(state.refresh_lease_id === null).toBe(false);
    // Explicit refresh recovery revokes instead of taking over a stale provider token.
    await expect(claimSessionRefresh(client, session.token, keys)).rejects.toMatchObject({
      status: 401,
    });
    expect(
      (
        await db.query<Record<string, unknown>>(
          'SELECT revoked_at IS NOT NULL AS revoked FROM v2.server_sessions',
        )
      ).rows[0].revoked,
    ).toBe(true);
  });
});
