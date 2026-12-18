import { createHash } from 'node:crypto';
import { expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const state = vi.hoisted(() => ({
  connect: vi.fn(),
  end: vi.fn(),
  on: vi.fn(),
  constructor: vi.fn(),
}));
vi.mock('pg', () => ({
  Pool: class {
    constructor(config: unknown) {
      state.constructor(config);
    }
    connect = state.connect;
    end = state.end;
    on = state.on;
  },
}));
import { createRuntimePool } from '../../src/lib/postgres-pool';
const ref = 'abcdefghijklmnopqrst';
const config = {
  connectionString: `postgresql://v2_public_runtime:illustrative_password_only@db.${ref}.supabase.co:5432/postgres`,
  role: 'v2_public_runtime' as const,
  fingerprint: createHash('sha256').update(ref).digest('hex').slice(0, 16),
  approvedHost: `db.${ref}.supabase.co`,
};
it('constructs lazily and returns an exclusively leased typed client with explicit release', async () => {
  const query = vi.fn().mockResolvedValue({ rows: [{ receipt: 'fixture' }] });
  const release = vi.fn();
  state.connect.mockResolvedValue({ query, release });
  const runtime = createRuntimePool(config);
  expect(state.connect).not.toHaveBeenCalled();
  const lease = await runtime.pool.connect();
  expect(await lease.query('SELECT $1 AS receipt', ['fixture'])).toEqual({
    rows: [{ receipt: 'fixture' }],
  });
  lease.release(true);
  expect(release).toHaveBeenCalledExactlyOnceWith(true);
  state.end.mockResolvedValue(undefined);
  await runtime.close();
  expect(state.end).toHaveBeenCalledOnce();
});
it('redacts connect errors and idle failures and does not retry or create a fallback pool', async () => {
  state.connect.mockRejectedValue(new Error('private password and endpoint'));
  const onFailure = vi.fn();
  const runtime = createRuntimePool(config, onFailure);
  await expect(runtime.pool.connect()).rejects.toMatchObject({
    code: 'DATABASE_UNAVAILABLE',
    status: 503,
  });
  expect(state.connect).toHaveBeenCalledOnce();
  const listener = state.on.mock.calls.find((call) => call[0] === 'error')![1];
  listener(new Error('private token'));
  expect(onFailure).toHaveBeenCalledExactlyOnceWith('DATABASE_IDLE_FAILURE');
});
it('rejects authority drift before constructing a driver pool', () => {
  expect(() =>
    createRuntimePool({
      ...config,
      connectionString: config.connectionString.replace('v2_public_runtime', 'postgres'),
    }),
  ).toThrow();
  expect(state.constructor).not.toHaveBeenCalled();
});
