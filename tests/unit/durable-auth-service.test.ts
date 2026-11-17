import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import type { TransactionClient } from '../../src/lib/postgres-transactions';
vi.mock('server-only', () => ({}));
import { createDurableAuthService } from '../../src/lib/durable-auth-service';
import {
  claimSessionRefresh,
  revokeDurableSession,
  verifyDurableSession,
} from '../../src/lib/durable-session';

const adminId = '746b9359-a621-4860-8900-bffda655d88a';
const keyring = { activeVersion: 'v1', keys: new Map([['v1', new Uint8Array(32).fill(7)]]) };
const credentials = () => ({
  subject: 'verified-admin',
  accessToken: 'fake-access',
  refreshToken: 'fake-refresh',
  expiresAt: Math.floor(Date.now() / 1000) + 3600,
});
let db: PGlite;
let client: TransactionClient;
let transactionOpen = false;
let leased = false;
const withConnection = async <T>(operation: (client: TransactionClient) => Promise<T>) => {
  expect(leased).toBe(false);
  leased = true;
  try {
    return await operation(client);
  } finally {
    leased = false;
  }
};
const assertHttp = () => {
  expect(transactionOpen).toBe(false);
  expect(leased).toBe(false);
};
function setup() {
  const provider = {
    password: vi.fn(async () => {
      assertHttp();
      return credentials();
    }),
    refresh: vi.fn(async () => {
      assertHttp();
      return { ...credentials(), accessToken: 'rotated-access', refreshToken: 'rotated-refresh' };
    }),
    getUser: vi.fn(async () => {
      assertHttp();
      return 'verified-admin';
    }),
    signOutLocal: vi.fn(async () => {
      assertHttp();
    }),
  };
  const service = createDurableAuthService({
    withConnection,
    keyring,
    limiterKeys: [{ version: 'v1', key: new Uint8Array(32).fill(8) }],
    provider,
  });
  return { provider, service };
}
const loginInput = {
  email: 'admin@example.test',
  password: 'fake-password',
  trustedClient: 'loopback-test',
};
beforeAll(async () => {
  db = await PGlite.create();
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
  for (const file of [
    'v2-isolated-schema.sql',
    'v2-authority-contract.sql',
    'v2-session-operations.sql',
  ]) {
    const sql = await readFile(`supabase/drafts/${file}`, 'utf8');
    await db.exec(sql.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
  }
  client = {
    query: async <T extends Record<string, unknown>>(sql: string, values?: readonly unknown[]) => {
      const result = await db.query<T>(sql, values ? [...values] : undefined);
      if (sql.startsWith('BEGIN')) transactionOpen = true;
      if (sql === 'COMMIT' || sql === 'ROLLBACK') transactionOpen = false;
      return result;
    },
  };
}, 30_000);
beforeEach(async () => {
  await db.exec('TRUNCATE v2.server_sessions,v2.auth_rate_counters,v2.designated_admin CASCADE');
  await db.query(
    "INSERT INTO v2.designated_admin(id,provider,provider_subject,active) VALUES ($1,'supabase','verified-admin',true)",
    [adminId],
  );
});
afterAll(async () => {
  await db?.close();
});

it('reserves account and client before HTTP; returns opaque session and safe verification DTO', async () => {
  const { service, provider } = setup();
  provider.password.mockImplementationOnce(async () => {
    assertHttp();
    expect((await db.query('SELECT attempts FROM v2.auth_rate_counters')).rows).toEqual([
      { attempts: 1 },
      { attempts: 1 },
    ]);
    return credentials();
  });
  const session = await service.login(loginInput);
  expect(Object.keys(session).sort()).toEqual(['csrfToken', 'token']);
  expect(await service.verify(session.token, session.csrfToken)).toEqual({
    adminId,
    csrfToken: session.csrfToken,
  });
  expect(provider.refresh).not.toHaveBeenCalled();
});
it('blocks exhausted login before provider and never retries password', async () => {
  const { service, provider } = setup();
  for (let i = 0; i < 10; i++) await service.login(loginInput);
  await expect(service.login(loginInput)).rejects.toMatchObject({ status: 429 });
  expect(provider.password).toHaveBeenCalledTimes(10);
});
it('cleans provider session after database rejection without replaying password', async () => {
  const { service, provider } = setup();
  await db.exec('UPDATE v2.designated_admin SET active=false');
  await expect(service.login(loginInput)).rejects.toMatchObject({ status: 401 });
  expect(provider.password).toHaveBeenCalledTimes(1);
  expect(provider.signOutLocal).toHaveBeenCalledWith('fake-access');
});
it('refreshes near expiry and uses rotated access token for user verification', async () => {
  const { service, provider } = setup();
  provider.password.mockResolvedValueOnce({
    ...credentials(),
    expiresAt: Math.floor(Date.now() / 1000) + 20,
  });
  const session = await service.login(loginInput);
  expect(await service.verify(session.token)).toEqual({ adminId, csrfToken: session.csrfToken });
  expect(provider.refresh).toHaveBeenCalledWith('fake-refresh');
  expect(provider.getUser).toHaveBeenCalledWith('rotated-access');
});
it('revokes ambiguous refresh failure and never retries', async () => {
  const { service, provider } = setup();
  provider.password.mockResolvedValueOnce({
    ...credentials(),
    expiresAt: Math.floor(Date.now() / 1000) + 20,
  });
  provider.refresh.mockRejectedValueOnce(new Error('unknown outcome'));
  const session = await service.login(loginInput);
  await expect(service.verify(session.token)).rejects.toMatchObject({ status: 503 });
  await expect(verifyDurableSession(client, session.token)).rejects.toMatchObject({ status: 401 });
  expect(provider.refresh).toHaveBeenCalledTimes(1);
  expect(provider.getUser).not.toHaveBeenCalled();
});
it('rechecks app permission after provider to close logout race', async () => {
  const { service, provider } = setup();
  const session = await service.login(loginInput);
  provider.getUser.mockImplementationOnce(async () => {
    assertHttp();
    await revokeDurableSession(client, session.token);
    return 'verified-admin';
  });
  await expect(service.verify(session.token)).rejects.toMatchObject({ status: 401 });
});

it('fails closed when logout races the provider refresh response', async () => {
  const { service, provider } = setup();
  provider.password.mockResolvedValueOnce({
    ...credentials(),
    expiresAt: Math.floor(Date.now() / 1000) + 20,
  });
  const session = await service.login(loginInput);
  provider.refresh.mockImplementationOnce(async () => {
    assertHttp();
    await revokeDurableSession(client, session.token);
    return { ...credentials(), accessToken: 'late-access', refreshToken: 'late-refresh' };
  });
  await expect(service.verify(session.token)).rejects.toMatchObject({ status: 503 });
  await expect(verifyDurableSession(client, session.token)).rejects.toMatchObject({ status: 401 });
  expect(provider.getUser).not.toHaveBeenCalled();
  expect(provider.refresh).toHaveBeenCalledTimes(1);
});

it('does not lend credentials while refresh is in progress or decryption is unavailable', async () => {
  const { service, provider } = setup();
  const first = await service.login(loginInput);
  await claimSessionRefresh(client, first.token, keyring);
  await expect(service.verify(first.token)).rejects.toMatchObject({ status: 409 });
  const second = await service.login(loginInput);
  await db.exec("UPDATE v2.server_sessions SET key_version='missing-key'");
  await expect(service.verify(second.token)).rejects.toMatchObject({ status: 503 });
  expect(provider.getUser).not.toHaveBeenCalled();
  expect(provider.refresh).not.toHaveBeenCalled();
});
it('denies expired app sessions before provider HTTP', async () => {
  const { service, provider } = setup();
  const session = await service.login(loginInput);
  await db.exec(
    "UPDATE v2.server_sessions SET created_at=clock_timestamp()-interval '1 hour', last_seen_at=clock_timestamp()-interval '20 minutes', idle_expires_at=clock_timestamp()-interval '1 second', absolute_expires_at=clock_timestamp()+interval '6 hours'",
  );
  await expect(service.verify(session.token)).rejects.toMatchObject({ status: 401 });
  expect(provider.getUser).not.toHaveBeenCalled();
});
it('logs out locally during an active refresh without reusing potentially rotated provider tokens', async () => {
  const { service, provider } = setup();
  const session = await service.login(loginInput);
  await claimSessionRefresh(client, session.token, keyring);
  expect(await service.logout(session.token, session.csrfToken)).toEqual({
    providerCleanup: 'failed',
  });
  await expect(verifyDurableSession(client, session.token)).rejects.toMatchObject({ status: 401 });
  expect(provider.signOutLocal).not.toHaveBeenCalled();
});
it('denies a mismatched subject and provider failures without returning credentials', async () => {
  const { service, provider } = setup();
  const session = await service.login(loginInput);
  provider.getUser.mockResolvedValueOnce('other-subject');
  await expect(service.verify(session.token)).rejects.toMatchObject({ status: 503 });
  provider.getUser.mockRejectedValueOnce(new Error('secret-provider-detail'));
  await expect(service.verify(session.token)).rejects.toMatchObject({
    code: 'AUTH_UNAVAILABLE',
    status: 503,
  });
});
it('requires CSRF and commits local revoke before provider cleanup even when cleanup fails', async () => {
  const { service, provider } = setup();
  const session = await service.login(loginInput);
  await expect(service.logout(session.token, 'wrong')).rejects.toMatchObject({ status: 403 });
  expect(provider.signOutLocal).not.toHaveBeenCalled();
  provider.signOutLocal.mockImplementationOnce(async () => {
    assertHttp();
    await expect(verifyDurableSession(client, session.token)).rejects.toMatchObject({
      status: 401,
    });
    throw new Error('provider unavailable');
  });
  expect(await service.logout(session.token, session.csrfToken)).toEqual({
    providerCleanup: 'failed',
  });
  await expect(service.verify(session.token)).rejects.toMatchObject({ status: 401 });
  expect(provider.signOutLocal).toHaveBeenCalledTimes(1);
});
