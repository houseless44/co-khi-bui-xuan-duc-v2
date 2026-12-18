import { createHash } from 'node:crypto';
import { expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { prepareRuntimePoolConfig } from '../../src/lib/postgres-pool-config';

const ref = 'abcdefghijklmnopqrst';
const fingerprint = createHash('sha256').update(ref).digest('hex').slice(0, 16);
const host = `db.${ref}.supabase.co`;
const config = {
  connectionString: `postgresql://v2_public_runtime:illustrative_password_only@${host}:5432/postgres`,
  role: 'v2_public_runtime' as const,
  fingerprint,
  approvedHost: host,
};
it('uses explicit TLS settings and bounded pool without URI option overrides', () => {
  const result = prepareRuntimePoolConfig(config);
  expect(result).toMatchObject({
    host,
    user: 'v2_public_runtime',
    database: 'postgres',
    port: 5432,
    max: 2,
    ssl: { rejectUnauthorized: true },
    connectionTimeoutMillis: 5000,
    query_timeout: 7000,
  });
  expect(result).not.toHaveProperty('connectionString');
  expect(result.options).toBe('-c search_path=pg_catalog');
});
it('pins pooler tenant and exact role while retaining verified TLS', () => {
  const pooler = 'aws-0-ap-southeast-1.pooler.supabase.com';
  expect(
    prepareRuntimePoolConfig({
      ...config,
      approvedHost: pooler,
      connectionString: `postgresql://v2_public_runtime.${ref}:illustrative_password_only@${pooler}:5432/postgres`,
    }),
  ).toMatchObject({
    host: pooler,
    user: `v2_public_runtime.${ref}`,
    ssl: { rejectUnauthorized: true },
  });
});
it('rejects owner credentials, wrong tenant, arbitrary endpoints and URI/TLS settings without disclosure', () => {
  for (const override of [
    { connectionString: config.connectionString.replace('v2_public_runtime', 'postgres') },
    { connectionString: config.connectionString + '?sslmode=no-verify' },
    { connectionString: config.connectionString + '?options=-c%20role=postgres' },
    { connectionString: config.connectionString.replace(':5432/', ':6543/') },
    { connectionString: config.connectionString.replace('/postgres', '/other') },
    { fingerprint: '0'.repeat(16) },
    { approvedHost: 'example.test' },
    {
      connectionString: config.connectionString.replace(host, '127.0.0.1'),
      approvedHost: '127.0.0.1',
    },
    { connectionString: config.connectionString.replace(ref, 'zzzzzzzzzzzzzzzzzzzz') },
  ]) {
    try {
      prepareRuntimePoolConfig({ ...config, ...override });
      throw new Error('accepted');
    } catch (error) {
      expect(error).toMatchObject({ code: 'DATABASE_UNAVAILABLE', status: 503 });
      expect(String(error)).not.toContain('illustrative_password_only');
    }
  }
});
