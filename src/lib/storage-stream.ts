import 'server-only';
import { AppError } from './errors';

export const maxStorageImageBytes = 2 * 1024 * 1024;
const assetId = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const unavailable = () => new AppError('MEDIA_UNAVAILABLE', 503, 'Không thể truy cập ảnh lúc này.');
const tooLarge = () => new AppError('IMAGE_TOO_LARGE', 413, 'Ảnh tối đa 2 MiB.');

export interface StorageObjectIdentity {
  bucket: string;
  objectKey: string;
}
export interface StorageObjectResponse extends StorageObjectIdentity {
  response: Response;
}
/** Trusted server boundary: construct authenticated requests internally, reject redirects,
 * bind the returned identity to that exact immutable object; never accept an arbitrary URL.
 */
export type StorageObjectReader = (
  object: StorageObjectIdentity,
  signal: AbortSignal,
) => Promise<StorageObjectResponse>;

export function privateStorageIdentity(bucket: string, id: string): StorageObjectIdentity {
  if (!assetId.test(id)) throw new AppError('INVALID_IMAGE', 422, 'Mã ảnh không hợp lệ.');
  if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket)) throw unavailable();
  return Object.freeze({ bucket, objectKey: `v2/${id}.webp` });
}

async function abortable<T>(pending: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) throw unavailable();
  let listener: () => void = () => {};
  const aborted = new Promise<never>((_, reject) => {
    listener = () => reject(unavailable());
    signal.addEventListener('abort', listener, { once: true });
  });
  try {
    return await Promise.race([pending, aborted]);
  } finally {
    signal.removeEventListener('abort', listener);
  }
}

/** Actual-byte bounded response. Header lengths are an extra check, never the size authority.
 * The RIFF/WEBP signature is a delivery guard, not a substitute for image normalization.
 */
export async function streamPrivateMedia(
  id: string,
  options: {
    bucket: string;
    authorize: (id: string) => Promise<void>;
    fetchObject: StorageObjectReader;
  },
): Promise<Response> {
  const { bucket, authorize, fetchObject } = options;
  const identity = privateStorageIdentity(bucket, id);
  const abort = new AbortController();
  const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(15_000)]);
  let upstream: Response | undefined;
  try {
    await authorize(id);
    const pending = fetchObject(identity, signal);
    // A misbehaving injected provider might settle after abort. Do not leave its body open.
    void pending
      .then((value) => {
        if (signal.aborted) return value.response.body?.cancel().catch(() => {});
      })
      .catch(() => {});
    const result = await abortable(pending, signal);
    upstream = result.response;
    const declared = upstream.headers.get('content-length');
    if (
      result.bucket !== identity.bucket ||
      result.objectKey !== identity.objectKey ||
      upstream.status !== 200 ||
      upstream.redirected ||
      !upstream.body ||
      upstream.headers.get('content-type')?.toLowerCase() !== 'image/webp' ||
      (declared !== null &&
        (!/^[1-9]\d*$/.test(declared) ||
          !Number.isSafeInteger(Number(declared)) ||
          Number(declared) > maxStorageImageBytes))
    ) {
      throw unavailable();
    }
    const reader = upstream.body.getReader();
    let total = 0;
    let finished = false;
    let header = new Uint8Array();
    let output: ReadableStreamDefaultController<Uint8Array>;
    const stop = async () => {
      if (finished) return;
      finished = true;
      signal.removeEventListener('abort', onAbort);
      abort.abort();
      try {
        await reader.cancel();
      } catch {
        /* Original sanitized failure remains authoritative. */
      }
    };
    const onAbort = () => {
      if (!finished) {
        output.error(unavailable());
        void stop();
      }
    };
    const body = new ReadableStream<Uint8Array>(
      {
        start(controller) {
          output = controller;
          signal.addEventListener('abort', onAbort, { once: true });
          if (signal.aborted) onAbort();
        },
        async pull(controller) {
          try {
            while (!finished) {
              const chunk = await abortable(reader.read(), signal);
              if (finished) return;
              if (chunk.done) {
                if (
                  total < 12 ||
                  header.byteLength > 0 ||
                  (declared !== null && total !== Number(declared))
                )
                  throw unavailable();
                finished = true;
                signal.removeEventListener('abort', onAbort);
                reader.releaseLock();
                controller.close();
                return;
              }
              total += chunk.value.byteLength;
              if (total > maxStorageImageBytes) throw tooLarge();
              if (header.byteLength > 0 || total === chunk.value.byteLength) {
                const prefixLength = Math.min(12 - header.byteLength, chunk.value.byteLength);
                const merged = new Uint8Array(header.byteLength + prefixLength);
                merged.set(header);
                merged.set(chunk.value.subarray(0, prefixLength), header.byteLength);
                header = merged;
                if (header.byteLength < 12) continue;
                if (
                  String.fromCharCode(...header.subarray(0, 4)) !== 'RIFF' ||
                  String.fromCharCode(...header.subarray(8, 12)) !== 'WEBP'
                )
                  throw unavailable();
                controller.enqueue(header);
                header = new Uint8Array();
                if (prefixLength < chunk.value.byteLength)
                  controller.enqueue(chunk.value.subarray(prefixLength));
              } else if (chunk.value.byteLength > 0) controller.enqueue(chunk.value);
              return;
            }
          } catch (error) {
            if (!finished) {
              controller.error(
                error instanceof AppError && error.code === 'IMAGE_TOO_LARGE'
                  ? error
                  : unavailable(),
              );
              await stop();
            }
          }
        },
        cancel: stop,
      },
      { highWaterMark: 0 },
    );
    return new Response(body, {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch {
    abort.abort();
    try {
      await upstream?.body?.cancel();
    } catch {
      /* No provider details escape. */
    }
    throw unavailable();
  }
}
