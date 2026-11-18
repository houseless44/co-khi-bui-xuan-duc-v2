import 'server-only';
import { AppError } from './errors';
import { runtimeMode } from './runtime';
import { createRuntimePool } from './postgres-pool';
import { PostgresDal } from './postgres-dal';
import { withRuntimeConnection } from './postgres-runtime';
import type { RuntimeDatabaseRole } from './postgres-pool-config';
import type { SessionConnectionRunner } from './durable-session';

const unavailable = () =>
  new AppError('DATABASE_UNAVAILABLE', 503, 'Cấu hình dữ liệu chưa khả dụng.');
export function requiredRuntimeSetting(
  name: string,
  env: Record<string, string | undefined> = process.env,
) {
  const value = env[name];
  if (!value) throw unavailable();
  return value;
}
export function runtimeKey(name: string, env: Record<string, string | undefined> = process.env) {
  const value = requiredRuntimeSetting(name, env);
  if (!/^[a-f0-9]{64}$/.test(value)) throw unavailable();
  return Buffer.from(value, 'hex');
}

function compose() {
  const fingerprint = requiredRuntimeSetting('V2_TARGET_FINGERPRINT');
  const approvedHost = requiredRuntimeSetting('V2_DATABASE_HOST');
  const ca = process.env.V2_DATABASE_CA;
  const authority = (role: RuntimeDatabaseRole, setting: string) => ({
    role,
    pool: createRuntimePool({
      connectionString: requiredRuntimeSetting(setting),
      role,
      fingerprint,
      approvedHost,
      ca,
    }).pool,
  });
  // Validate every input before constructing lazy pools. Constructors never connect.
  const fingerprintKey = runtimeKey('V2_CONTACT_HMAC_KEY');
  const fingerprintKeyVersion = requiredRuntimeSetting('V2_CONTACT_HMAC_VERSION');
  const publicAuthority = authority('v2_public_runtime', 'V2_PUBLIC_DATABASE_URL');
  const adminAuthority = authority('v2_admin_runtime', 'V2_ADMIN_DATABASE_URL');
  const session = authority('v2_session_runtime', 'V2_SESSION_DATABASE_URL');
  const withSessionConnection: SessionConnectionRunner = (operation) =>
    withRuntimeConnection(
      session.pool,
      {
        role: session.role,
        ownerRole: 'v2_schema_owner',
        additionalForbiddenRoles: ['v2_operation_owner'],
      },
      operation,
    );
  return {
    dal: new PostgresDal(
      { public: publicAuthority, admin: adminAuthority },
      { fingerprintKey, fingerprintKeyVersion },
    ),
    publicAuthority,
    adminAuthority,
    withSessionConnection,
  };
}
const state = globalThis as typeof globalThis & { v2DatabaseRuntime?: ReturnType<typeof compose> };
export function getDatabaseRuntime() {
  if (runtimeMode() !== 'supabase') throw unavailable();
  return (state.v2DatabaseRuntime ??= compose());
}
