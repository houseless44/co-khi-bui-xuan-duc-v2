import 'server-only';
import { createHash } from 'node:crypto';
import { AppError } from './errors';
import { privateStorageIdentity, type StorageObjectReader } from './storage-stream';

const unavailable = () => new AppError('MEDIA_UNAVAILABLE', 503, 'Không thể truy cập ảnh lúc này.');
/** Key classification is a rejection guard, not signature/identity verification.
 * Supabase verifies the supplied key/token. No secret/service key belongs in this path.
 */
export function assertPublishableKey(key: string): void {
  if (/^sb_publishable_[A-Za-z0-9_-]{10,480}$/.test(key)) return;
  if (key.length <= 8192 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key)) {
    try {
      if (JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8')).role === 'anon')
        return;
    } catch {}
  }
  throw unavailable();
}

/** Real fetch adapter for bounded streaming. Endpoint is server configuration pinned
 * to an attested project fingerprint; HTTP callers cannot choose a URL/key/redirect.
 * Route source: installed storage-js StorageFileApi.download uses /storage/v1/object/.
 */
export function createPrivateStorageReader(config: {
  url: string;
  fingerprint: string;
  publishableKey: string;
  /** Provisioning-bound infrastructure reader, not an arbitrary user subject. */
  readerSubject: string;
  getAccessToken: () => Promise<string>;
  fetcher?: typeof fetch;
}): StorageObjectReader {
  let endpoint: URL;
  try {
    endpoint = new URL(config.url);
    const ref = endpoint.hostname.match(/^([a-z0-9]{20})\.supabase\.co$/)?.[1];
    if (
      endpoint.protocol !== 'https:' ||
      !ref ||
      endpoint.username ||
      endpoint.password ||
      endpoint.port ||
      endpoint.pathname !== '/' ||
      endpoint.search ||
      endpoint.hash ||
      !/^[a-f0-9]{16}$/.test(config.fingerprint) ||
      createHash('sha256').update(ref).digest('hex').slice(0, 16) !== config.fingerprint
    )
      throw unavailable();
    assertPublishableKey(config.publishableKey);
    if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(config.readerSubject))
      throw unavailable();
  } catch {
    throw unavailable();
  }
  const origin = endpoint.origin;
  const fetcher = config.fetcher ?? fetch;
  return async (object, signal) => {
    try {
      if (signal.aborted) throw unavailable();
      const id = object.objectKey.match(/^v2\/([a-f0-9-]{36})\.webp$/)?.[1];
      if (!id) throw unavailable();
      const identity = privateStorageIdentity(object.bucket, id);
      const token = await config.getAccessToken();
      if (
        signal.aborted ||
        token.length > 16384 ||
        !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)
      )
        throw unavailable();
      // Decode only to reject elevated/misbound credentials; the provider still
      // verifies signature, expiry and Storage RLS. This is not JWT authentication.
      const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
      if (claims.role !== 'authenticated' || claims.sub !== config.readerSubject)
        throw unavailable();
      const url = `${origin}/storage/v1/object/${encodeURIComponent(identity.bucket)}/${identity.objectKey.split('/').map(encodeURIComponent).join('/')}`;
      const response = await fetcher(url, {
        method: 'GET',
        headers: { apikey: config.publishableKey, Authorization: `Bearer ${token}` },
        redirect: 'error',
        cache: 'no-store',
        signal,
      });
      return { ...identity, response };
    } catch {
      throw unavailable();
    }
  };
}
