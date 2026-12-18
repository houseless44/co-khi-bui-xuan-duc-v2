import 'server-only';
import type { createAuthProviderHttp } from './auth-provider-http';
import { AppError, isPublicError } from './errors';
import {
  createDurableSession,
  readDurableSessionSecret,
  refreshDurableSession,
  reserveLoginAttempts,
  revokeDurableSession,
  verifyDurableSession,
  type SessionConnectionRunner,
} from './durable-session';
import type { SessionKeyring } from './session-envelope';

const unavailable = () =>
  new AppError('AUTH_UNAVAILABLE', 503, 'Không thể xác minh phiên lúc này.');

/** Inactive until explicitly composed by a future server runtime. Inject only the
 * bound-subject stateless provider; no HTTP may run while a connection is leased.
 * Neither verify DTO nor logout result contains provider credentials.
 */
export function createDurableAuthService(config: {
  withConnection: SessionConnectionRunner;
  keyring: SessionKeyring;
  limiterKeys: ReadonlyArray<{ version: string; key: Uint8Array }>;
  provider: ReturnType<typeof createAuthProviderHttp>;
}) {
  const { withConnection, keyring, provider } = config;
  const read = (token: string) =>
    withConnection((client) => readDurableSessionSecret(client, token, keyring));
  return {
    async login(input: { email: string; password: string; trustedClient: string }) {
      await withConnection((client) =>
        reserveLoginAttempts(client, {
          account: input.email,
          trustedClient: input.trustedClient,
          keys: config.limiterKeys,
        }),
      );
      let verified;
      try {
        verified = await provider.password({ email: input.email, password: input.password });
      } catch (error) {
        if (isPublicError(error)) throw error;
        throw unavailable();
      }
      try {
        return await withConnection((client) =>
          createDurableSession(
            client,
            {
              providerSubject: verified.subject,
              credentials: {
                accessToken: verified.accessToken,
                refreshToken: verified.refreshToken,
                expiresAt: verified.expiresAt,
              },
            },
            keyring,
          ),
        );
      } catch (error) {
        try {
          await provider.signOutLocal(verified.accessToken);
        } catch {
          /* No retry. */
        }
        if (isPublicError(error)) throw error;
        throw unavailable();
      }
    },
    async verify(token: string, csrfToken?: string) {
      let current = await read(token);
      if (current.secret.expiresAt <= Math.floor(Date.now() / 1000) + 60) {
        const subject = current.providerSubject;
        await refreshDurableSession(withConnection, token, keyring, async (credentials) => {
          const updated = await provider.refresh(credentials.refreshToken);
          if (updated.subject !== subject) throw unavailable();
          return {
            accessToken: updated.accessToken,
            refreshToken: updated.refreshToken,
            expiresAt: updated.expiresAt,
          };
        });
        current = await read(token);
      }
      try {
        if ((await provider.getUser(current.secret.accessToken)) !== current.providerSubject)
          throw unavailable();
      } catch {
        throw unavailable();
      }
      // Provider HTTP can overlap logout/admin invalidation. Recheck after it.
      const verified = await withConnection((client) =>
        verifyDurableSession(client, token, csrfToken),
      );
      return { adminId: verified.adminId, csrfToken: current.secret.csrfToken };
    },
    async logout(token: string, csrfToken: string) {
      // Runtime callers must require a concrete CSRF value, never omit it.
      if (typeof csrfToken !== 'string')
        throw new AppError('CSRF_REJECTED', 403, 'Không xác minh được thao tác.');
      await withConnection((client) => verifyDurableSession(client, token, csrfToken));
      // Refresh may have rotated provider credentials or envelope keys may be
      // unavailable. Neither condition may prevent an authenticated local logout.
      let current: Awaited<ReturnType<typeof read>> | undefined;
      try {
        current = await read(token);
      } catch {
        /* Cleanup becomes unavailable. */
      }
      await withConnection((client) => revokeDurableSession(client, token));
      // Internal result only: a route must clear its cookie and return its own DTO.
      if (!current) return { providerCleanup: 'failed' as const };
      try {
        await provider.signOutLocal(current.secret.accessToken);
        return { providerCleanup: 'complete' as const };
      } catch {
        return { providerCleanup: 'failed' as const };
      }
    },
  };
}
