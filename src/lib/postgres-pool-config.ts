import 'server-only';
import { createHash } from 'node:crypto';
import type { PoolConfig } from 'pg';
import { AppError } from './errors';

export type RuntimeDatabaseRole = 'v2_public_runtime' | 'v2_admin_runtime' | 'v2_session_runtime';
const unavailable = () =>
  new AppError('DATABASE_UNAVAILABLE', 503, 'Cấu hình dữ liệu chưa khả dụng.');

/** Pure configuration validation: no environment reads, pool creation or connection.
 * approvedHost/fingerprint come from the separately approved target manifest.
 * They are configuration bindings, not proof that preflight/approval took place.
 * Only session/direct port 5432 is considered here; pooler compatibility is a live gate.
 * Source: https://node-postgres.com/features/ssl (URI SSL options replace ssl).
 */
export function prepareRuntimePoolConfig(input: {
  connectionString: string;
  role: RuntimeDatabaseRole;
  fingerprint: string;
  approvedHost: string;
  ca?: string;
}): PoolConfig {
  try {
    const url = new URL(input.connectionString);
    const host = url.hostname;
    const user = decodeURIComponent(url.username);
    const password = decodeURIComponent(url.password);
    if (
      !['v2_public_runtime', 'v2_admin_runtime', 'v2_session_runtime'].includes(input.role) ||
      !['postgres:', 'postgresql:'].includes(url.protocol) ||
      host !== input.approvedHost ||
      url.search ||
      url.hash ||
      url.pathname !== '/postgres' ||
      (url.port && url.port !== '5432') ||
      password.length < 16 ||
      password.length > 1024 ||
      /[\x00-\x1f\x7f]/.test(password) ||
      !/^[a-f0-9]{16}$/.test(input.fingerprint)
    )
      throw unavailable();
    const directRef = host.match(/^db\.([a-z0-9]{20})\.supabase\.co$/)?.[1];
    const pooler = /^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(host);
    const ref =
      directRef ??
      (pooler && user.startsWith(`${input.role}.`) ? user.slice(input.role.length + 1) : '');
    if (
      !/^[a-z0-9]{20}$/.test(ref) ||
      user !== (directRef ? input.role : `${input.role}.${ref}`) ||
      createHash('sha256').update(ref).digest('hex').slice(0, 16) !== input.fingerprint ||
      (input.ca !== undefined &&
        (!input.ca.includes('-----BEGIN CERTIFICATE-----') || input.ca.length > 65536))
    )
      throw unavailable();
    // Explicit fields prevent a URI sslmode/options override and avoid pg environment
    // defaults accidentally selecting another credential, database or endpoint.
    return {
      host,
      port: 5432,
      user,
      password,
      database: 'postgres',
      ssl: { rejectUnauthorized: true, ...(input.ca ? { ca: input.ca } : {}) },
      max: 2,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 10000,
      query_timeout: 7000,
      statement_timeout: 5000,
      lock_timeout: 2000,
      idle_in_transaction_session_timeout: 5000,
      application_name: 'bxd-v2-runtime',
      options: '-c search_path=pg_catalog',
      allowExitOnIdle: true,
    };
  } catch {
    throw unavailable();
  }
}
