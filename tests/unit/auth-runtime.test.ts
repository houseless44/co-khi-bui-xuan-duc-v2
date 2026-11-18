import { createHash } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
vi.mock('../../src/lib/database-runtime', () => ({ getDatabaseRuntime: vi.fn() }));
vi.mock('../../src/lib/store', () => ({ getSessions: vi.fn() }));
import { authRuntimeConfig, loginAdmin, verifyAdmin } from '../../src/lib/auth-runtime';
import { getDatabaseRuntime } from '../../src/lib/database-runtime';
import { getSessions } from '../../src/lib/store';
afterEach(() => vi.unstubAllEnvs());

const env = {
  APP_MODE: 'supabase',
  V2_LIVE_APPROVED: '1',
  V2_SESSION_ACTIVE_KEY_VERSION: 'k1',
  V2_SESSION_KEYS_JSON: JSON.stringify({ k1: '11'.repeat(32) }),
  V2_LIMITER_KEYS_JSON: JSON.stringify({ l1: '22'.repeat(32) }),
  V2_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
  V2_TARGET_FINGERPRINT: createHash('sha256')
    .update('abcdefghijklmnopqrst')
    .digest('hex')
    .slice(0, 16),
  V2_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture_only',
  V2_ADMIN_SUBJECT: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
};
it('composes explicit versioned keys and provider without contacting the network', () => {
  const spy = vi.spyOn(globalThis, 'fetch');
  const config = authRuntimeConfig(env);
  expect(config.keyring.activeVersion).toBe('k1');
  expect(config.limiterKeys).toHaveLength(1);
  expect(spy).not.toHaveBeenCalled();
  spy.mockRestore();
});
it('fails closed for absent approval, malformed/missing keys, shared key material and wrong provider target', () => {
  for (const change of [
    { V2_LIVE_APPROVED: undefined },
    { V2_SESSION_KEYS_JSON: '{}' },
    { V2_SESSION_ACTIVE_KEY_VERSION: 'missing' },
    { V2_SESSION_KEYS_JSON: 'private invalid data' },
    { V2_LIMITER_KEYS_JSON: env.V2_SESSION_KEYS_JSON },
    { V2_TARGET_FINGERPRINT: 'wrong' },
    { V2_ADMIN_SUBJECT: '' },
  ]) {
    expect(() => authRuntimeConfig({ ...env, ...change })).toThrow('Xác thực chưa sẵn sàng.');
  }
});
it('does not fall back to local sessions when the explicit live configuration fails', async () => {
  vi.stubEnv('APP_MODE', 'supabase');
  vi.stubEnv('V2_LIVE_APPROVED', '1');
  vi.stubEnv('V2_SESSION_KEYS_JSON', '');
  await expect(loginAdmin('admin@example.test', 'fixture-password')).rejects.toMatchObject({
    code: 'AUTH_UNAVAILABLE',
    status: 503,
  });
  expect(getDatabaseRuntime).not.toHaveBeenCalled();
  expect(getSessions).not.toHaveBeenCalled();
});
it('rejects an absent session token without provider or database access', async () => {
  await expect(verifyAdmin(undefined)).rejects.toMatchObject({
    code: 'UNAUTHENTICATED',
    status: 401,
  });
  expect(getDatabaseRuntime).not.toHaveBeenCalled();
});
