import 'server-only';
import { AppError } from './errors';
import { createPrivateStorageReader } from './storage-http-reader';
import {
  maxStorageImageBytes,
  privateStorageIdentity,
  type StorageObjectIdentity,
} from './storage-stream';

const failed = () =>
  new AppError(
    'MEDIA_UPLOAD_FAILED',
    503,
    'Chưa thể tải ảnh; hãy kiểm tra lại trạng thái trước khi thử lại.',
  );
export type StorageObjectWriter = (
  object: StorageObjectIdentity,
  bytes: Buffer,
  signal: AbortSignal,
) => Promise<void>;

/** Server-only upload using designated admin JWT, never service_role or signed URLs.
 * The provider enforces signature/RLS; decoded claims only reject misbound credentials.
 * Upload is write-once: no retry/delete/upsert after an ambiguous provider response.
 */
export function createPrivateStorageWriter(config: {
  url: string;
  fingerprint: string;
  publishableKey: string;
  adminSubject: string;
  getAccessToken: () => Promise<string>;
  fetcher?: typeof fetch;
}): StorageObjectWriter {
  // Reuse the reader's strict endpoint/key/subject pinning before any network I/O.
  createPrivateStorageReader({ ...config, readerSubject: config.adminSubject });
  const origin = new URL(config.url).origin;
  const fetcher = config.fetcher ?? fetch;
  return async (object, input, signal) => {
    try {
      const id = object.objectKey.match(/^v2\/([a-f0-9-]{36})\.webp$/)?.[1];
      if (!id || signal.aborted) throw failed();
      const identity = privateStorageIdentity(object.bucket, id);
      const bytes = Buffer.from(input);
      if (
        bytes.length < 12 ||
        bytes.length > maxStorageImageBytes ||
        bytes.toString('ascii', 0, 4) !== 'RIFF' ||
        bytes.toString('ascii', 8, 12) !== 'WEBP'
      )
        throw failed();
      const token = await config.getAccessToken();
      if (
        signal.aborted ||
        token.length > 16384 ||
        !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)
      )
        throw failed();
      const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
      if (claims.role !== 'authenticated' || claims.sub !== config.adminSubject) throw failed();
      const response = await fetcher(
        `${origin}/storage/v1/object/${encodeURIComponent(identity.bucket)}/${identity.objectKey.split('/').map(encodeURIComponent).join('/')}`,
        {
          method: 'POST',
          headers: {
            apikey: config.publishableKey,
            Authorization: `Bearer ${token}`,
            'Content-Type': 'image/webp',
            'x-upsert': 'false',
          },
          body: new Uint8Array(bytes),
          redirect: 'error',
          cache: 'no-store',
          signal,
        },
      );
      await response.body?.cancel();
      if (response.redirected || ![200, 201].includes(response.status)) throw failed();
    } catch {
      throw failed();
    }
  };
}
