import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { AppError, isPublicError } from './errors';
import { assertPublishableKey } from './storage-http-reader';
import type { VerifiedProviderSession } from './provider-adapters';

const unavailable = () =>
  new AppError('AUTH_UNAVAILABLE', 503, 'Không thể xác minh đăng nhập lúc này.');
const invalid = () => new AppError('INVALID_CREDENTIALS', 401, 'Thông tin đăng nhập không hợp lệ.');
const tokenSchema = z.object({
  access_token: z.string().min(1).max(16384),
  refresh_token: z.string().min(1).max(4096),
  expires_in: z.number().int().positive().max(86400),
  token_type: z.literal('bearer'),
});

/** Stateless provider HTTP boundary. No env, SDK global session, automatic retry or
 * network activation at construction. Caller owns durable refresh fencing.
 * Paths/bodies: pinned auth-js GoTrueClient and GoTrueAdminApi; logout scope is local.
 */
export function createAuthProviderHttp(config: {
  url: string;
  fingerprint: string;
  publishableKey: string;
  designatedSubject: string;
  fetcher?: typeof fetch;
  nowSeconds?: () => number;
}) {
  let origin: string;
  try {
    const url = new URL(config.url);
    const ref = url.hostname.match(/^([a-z0-9]{20})\.supabase\.co$/)?.[1];
    if (
      url.protocol !== 'https:' ||
      !ref ||
      url.username ||
      url.password ||
      url.port ||
      url.pathname !== '/' ||
      url.search ||
      url.hash ||
      createHash('sha256').update(ref).digest('hex').slice(0, 16) !== config.fingerprint ||
      !z.uuid().safeParse(config.designatedSubject).success
    )
      throw unavailable();
    assertPublishableKey(config.publishableKey);
    origin = url.origin;
  } catch {
    throw unavailable();
  }
  const fetcher = config.fetcher ?? fetch;
  const now = config.nowSeconds ?? (() => Math.floor(Date.now() / 1000));
  async function request(
    path: string,
    method: 'GET' | 'POST',
    body?: unknown,
    token?: string,
    grant = false,
    noBody = false,
  ): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    try {
      if (token !== undefined && (!token || token.length > 16384 || /[\x00-\x1f\x7f]/.test(token)))
        throw unavailable();
      const response = await fetcher(`${origin}/auth/v1/${path}`, {
        method,
        cache: 'no-store',
        redirect: 'error',
        signal: controller.signal,
        headers: {
          apikey: config.publishableKey,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      if (!response.ok) {
        await response.body?.cancel();
        if (grant && [400, 401, 403].includes(response.status)) throw invalid();
        throw unavailable();
      }
      if (noBody) {
        await response.body?.cancel();
        return null;
      }
      if (Number(response.headers.get('content-length')) > 65536 || !response.body)
        throw unavailable();
      reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 65536) throw unavailable();
        chunks.push(part.value);
      }
      if (controller.signal.aborted) throw unavailable();
      return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch (error) {
      controller.abort();
      try {
        await reader?.cancel();
      } catch {}
      if (isPublicError(error)) throw error;
      throw unavailable();
    } finally {
      clearTimeout(timer);
      reader?.releaseLock();
    }
  }
  async function signOutLocal(accessToken: string) {
    await request('logout?scope=local', 'POST', undefined, accessToken, false, true);
  }
  async function getUser(accessToken: string): Promise<string> {
    const parsed = z
      .object({ id: z.uuid() })
      .safeParse(await request('user', 'GET', undefined, accessToken));
    if (!parsed.success) throw unavailable();
    if (parsed.data.id !== config.designatedSubject) throw invalid();
    return parsed.data.id;
  }
  async function grant(
    kind: 'password' | 'refresh_token',
    body: unknown,
  ): Promise<VerifiedProviderSession> {
    const started = now();
    const parsed = tokenSchema.safeParse(
      await request(`token?grant_type=${kind}`, 'POST', body, undefined, true),
    );
    if (!parsed.success) throw unavailable();
    const session = parsed.data;
    try {
      const subject = await getUser(session.access_token);
      const expiresAt = started + session.expires_in;
      if (!Number.isSafeInteger(expiresAt) || expiresAt <= now()) throw unavailable();
      return {
        subject,
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        expiresAt,
      };
    } catch (error) {
      try {
        await signOutLocal(session.access_token);
      } catch {
        /* Denial stays denial; no provider retry. */
      }
      throw error;
    }
  }
  return {
    async password(credentials: { email: string; password: string }) {
      if (
        !z
          .object({ email: z.email().max(254), password: z.string().min(1).max(256) })
          .strict()
          .safeParse(credentials).success
      )
        throw new AppError('VALIDATION_ERROR', 422, 'Kiểm tra lại thông tin đăng nhập.');
      return grant('password', credentials);
    },
    async refresh(refreshToken: string) {
      if (!refreshToken || refreshToken.length > 4096) throw unavailable();
      return grant('refresh_token', { refresh_token: refreshToken });
    },
    getUser,
    signOutLocal,
  };
}
