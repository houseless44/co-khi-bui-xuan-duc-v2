import 'server-only';
import { createAuthProviderHttp } from './auth-provider-http';
import { createDurableAuthService } from './durable-auth-service';
import { AppError } from './errors';
import { getDatabaseRuntime } from './database-runtime';
import { loginClientScope, runtimeMode } from './runtime';
import { getSessions } from './store';
import type { SessionKeyring } from './session-envelope';
import { readDurableSessionSecret } from './durable-session';

const unavailable = () => new AppError('AUTH_UNAVAILABLE', 503, 'Xác thực chưa sẵn sàng.');
const denied = () => new AppError('UNAUTHENTICATED', 401, 'Vui lòng đăng nhập để tiếp tục.');

/** Explicit versioned key configuration; never generates replacement keys on restart. */
export function authRuntimeConfig(env: Record<string, string | undefined>) {
  try {
    if (env.APP_MODE !== 'supabase' || env.V2_LIVE_APPROVED !== '1') throw unavailable();
    const activeVersion = env.V2_SESSION_ACTIVE_KEY_VERSION ?? '';
    const parseKeys = (encoded: string | undefined) => {
      const input: unknown = JSON.parse(encoded ?? '');
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw unavailable();
      const keys = new Map<string, Uint8Array>();
      for (const [version, value] of Object.entries(input)) {
        if (
          !/^[A-Za-z0-9_-]{1,80}$/.test(version) ||
          typeof value !== 'string' ||
          !/^[a-f0-9]{64}$/.test(value)
        )
          throw unavailable();
        keys.set(version, Buffer.from(value, 'hex'));
      }
      if (!keys.size || keys.size > 5) throw unavailable();
      return keys;
    };
    const keys = parseKeys(env.V2_SESSION_KEYS_JSON);
    if (!keys.has(activeVersion)) throw unavailable();
    const limiter = parseKeys(env.V2_LIMITER_KEYS_JSON);
    if (
      [...limiter.values()].some((key) =>
        [...keys.values()].some((other) => Buffer.from(key).equals(other)),
      )
    )
      throw unavailable();
    return {
      keyring: { activeVersion, keys } satisfies SessionKeyring,
      limiterKeys: [...limiter].map(([version, key]) => ({ version, key })),
      provider: createAuthProviderHttp({
        url: env.V2_SUPABASE_URL ?? '',
        fingerprint: env.V2_TARGET_FINGERPRINT ?? '',
        publishableKey: env.V2_SUPABASE_PUBLISHABLE_KEY ?? '',
        designatedSubject: env.V2_ADMIN_SUBJECT ?? '',
      }),
    };
  } catch {
    throw unavailable();
  }
}

let liveService: ReturnType<typeof createDurableAuthService> | undefined;
function live() {
  // Runtime approval is checked on every access, including an existing singleton.
  if (runtimeMode() !== 'supabase') throw unavailable();
  if (!liveService) {
    const config = authRuntimeConfig(process.env);
    liveService = createDurableAuthService({
      ...config,
      withConnection: getDatabaseRuntime().withSessionConnection,
    });
  }
  return liveService;
}

export async function loginAdmin(email: string, password: string, request?: Request) {
  if (runtimeMode() === 'mock') return getSessions().login(email, password, 'loopback');
  return live().login({ email, password, trustedClient: loginClientScope(request) });
}
export async function verifyAdmin(token: string | undefined, csrfToken?: string) {
  if (!token) throw denied();
  if (runtimeMode() === 'mock') {
    const session =
      csrfToken === undefined
        ? getSessions().verify(token)
        : getSessions().authorize(token, csrfToken);
    if (!session) throw denied();
    return session;
  }
  return live().verify(token, csrfToken);
}
export async function logoutAdmin(token: string, csrfToken: string) {
  if (runtimeMode() === 'mock') {
    getSessions().authorize(token, csrfToken);
    getSessions().revoke(token);
    return;
  }
  await live().logout(token, csrfToken);
}

/** Server-only credential capability: the token is never part of a route DTO. */
export async function withAdminProviderToken<T>(
  token: string,
  operation: (accessToken: string, subject: string) => Promise<T>,
): Promise<T> {
  await live().verify(token);
  const { keyring } = authRuntimeConfig(process.env);
  const current = await getDatabaseRuntime().withSessionConnection((client) =>
    readDurableSessionSecret(client, token, keyring),
  );
  return operation(current.secret.accessToken, current.providerSubject);
}
