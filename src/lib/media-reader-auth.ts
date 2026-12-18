import 'server-only';
import { AppError } from './errors';
import type { createAuthProviderHttp } from './auth-provider-http';

/** Dedicated infrastructure identity, never the product admin. Password credentials
 * remain server-held. Re-authentication after restart avoids a shared refresh token
 * race; a single process coalesces renewal. Provider verifies subject and signature. */
export function createMediaReaderAuth(input: {
  provider: Pick<ReturnType<typeof createAuthProviderHttp>, 'password'>;
  email: string;
  password: string;
  now?: () => number;
}) {
  const unavailable = () =>
    new AppError('MEDIA_UNAVAILABLE', 503, 'Không thể truy cập ảnh lúc này.');
  if (
    !input.email ||
    input.email.length > 254 ||
    input.password.length < 16 ||
    input.password.length > 256
  )
    throw unavailable();
  const now = input.now ?? (() => Math.floor(Date.now() / 1000));
  let current: { token: string; expiresAt: number } | undefined;
  let pending: Promise<string> | undefined;
  return async () => {
    if (current && current.expiresAt > now() + 60) return current.token;
    if (pending) return pending;
    pending = (async () => {
      try {
        const session = await input.provider.password({
          email: input.email,
          password: input.password,
        });
        if (session.expiresAt <= now() + 60) throw unavailable();
        current = { token: session.accessToken, expiresAt: session.expiresAt };
        return current.token;
      } catch {
        current = undefined;
        throw unavailable();
      } finally {
        pending = undefined;
      }
    })();
    return pending;
  };
}
