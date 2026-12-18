import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import {
  maxStorageImageBytes,
  streamPrivateMedia,
  type StorageObjectReader,
} from '../../src/lib/storage-stream';

const id = '00000000-0000-4000-8000-000000000001';
const webp = new Uint8Array([82, 73, 70, 70, 4, 0, 0, 0, 87, 69, 66, 80]);

function fixture(
  body: ReadableStream<Uint8Array>,
  headers: Record<string, string> = { 'Content-Type': 'image/webp' },
) {
  const fetchObject = vi.fn<StorageObjectReader>(async () => ({
    bucket: 'v2-media',
    objectKey: `v2/${id}.webp`,
    response: new Response(body, { headers }),
  }));
  return { bucket: 'v2-media', authorize: vi.fn(async () => {}), fetchObject };
}

describe('bounded private Storage streaming with injected provider only', () => {
  it('checks authority before fetching a fixed object and returns private WebP headers', async () => {
    const options = fixture(
      new ReadableStream({
        start(c) {
          c.enqueue(webp.slice(0, 6));
          c.enqueue(webp.slice(6));
          c.close();
        },
      }),
    );
    const response = await streamPrivateMedia(id, options);
    expect(options.authorize).toHaveBeenCalledWith(id);
    expect(options.fetchObject).toHaveBeenCalledWith(
      { bucket: 'v2-media', objectKey: `v2/${id}.webp` },
      expect.any(AbortSignal),
    );
    expect(response.headers.get('content-type')).toBe('image/webp');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(webp);
  });

  it('denies requests before I/O and rejects caller URL-shaped IDs', async () => {
    const options = fixture(new ReadableStream());
    options.authorize.mockRejectedValueOnce(new Error('denied'));
    await expect(streamPrivateMedia(id, options)).rejects.toMatchObject({
      code: 'MEDIA_UNAVAILABLE',
    });
    await expect(
      streamPrivateMedia('https://external.invalid/photo', options),
    ).rejects.toMatchObject({ code: 'INVALID_IMAGE' });
    expect(options.fetchObject).not.toHaveBeenCalled();
  });

  it('enforces actual bytes despite a false small Content-Length and cancels the source', async () => {
    const cancel = vi.fn();
    const options = fixture(
      new ReadableStream({
        start(c) {
          c.enqueue(webp);
          c.enqueue(new Uint8Array(maxStorageImageBytes));
        },
        cancel,
      }),
      { 'Content-Type': 'image/webp', 'Content-Length': '12' },
    );
    const response = await streamPrivateMedia(id, options);
    await expect(response.arrayBuffer()).rejects.toMatchObject({ code: 'IMAGE_TOO_LARGE' });
    expect(cancel).toHaveBeenCalled();
    expect(options.fetchObject.mock.calls[0][1].aborted).toBe(true);
  });

  it('cancels identity/type/declared-size mismatch without returning bytes', async () => {
    for (const kind of ['identity', 'type', 'size']) {
      const cancel = vi.fn();
      const options = fixture(
        new ReadableStream({
          start(c) {
            c.enqueue(webp);
          },
          cancel,
        }),
      );
      options.fetchObject.mockImplementationOnce(async () => ({
        bucket: 'v2-media',
        objectKey: kind === 'identity' ? 'other' : `v2/${id}.webp`,
        response: new Response(
          new ReadableStream({
            start(c) {
              c.enqueue(webp);
            },
            cancel,
          }),
          {
            headers: {
              'Content-Type': kind === 'type' ? 'image/svg+xml' : 'image/webp',
              'Content-Length': String(kind === 'size' ? maxStorageImageBytes + 1 : 12),
            },
          },
        ),
      }));
      await expect(streamPrivateMedia(id, options)).rejects.toMatchObject({
        code: 'MEDIA_UNAVAILABLE',
      });
      expect(cancel).toHaveBeenCalled();
    }
  });

  it('propagates consumer cancellation to the provider body and abort signal', async () => {
    const cancel = vi.fn();
    const options = fixture(
      new ReadableStream({
        start(c) {
          c.enqueue(webp);
        },
        cancel,
      }),
    );
    const response = await streamPrivateMedia(id, options);
    const reader = response.body!.getReader();
    await reader.read();
    await reader.cancel();
    expect(cancel).toHaveBeenCalled();
    expect(options.fetchObject.mock.calls[0][1].aborted).toBe(true);
  });

  it('rejects non-WebP bytes, empty bodies and truncated Content-Length', async () => {
    for (const bytes of [new Uint8Array(), new TextEncoder().encode('<svg>unsafe</svg>'), webp]) {
      const options = fixture(
        new ReadableStream({
          start(c) {
            c.enqueue(bytes);
            c.close();
          },
        }),
        { 'Content-Type': 'image/webp', 'Content-Length': '99' },
      );
      const response = await streamPrivateMedia(id, options);
      await expect(response.arrayBuffer()).rejects.toMatchObject({ code: 'MEDIA_UNAVAILABLE' });
    }
  });

  it('aborts on upstream stream failure and does not disclose provider errors', async () => {
    const options = fixture(
      new ReadableStream({
        pull(c) {
          c.error(new Error('private provider details'));
        },
      }),
    );
    const response = await streamPrivateMedia(id, options);
    await expect(response.arrayBuffer()).rejects.toMatchObject({ code: 'MEDIA_UNAVAILABLE' });
    expect(options.fetchObject.mock.calls[0][1].aborted).toBe(true);
  });

  it('rejects chunked overflow without relying on Content-Length', async () => {
    const cancel = vi.fn();
    const options = fixture(
      new ReadableStream({
        start(c) {
          c.enqueue(webp);
          c.enqueue(new Uint8Array(maxStorageImageBytes));
        },
        cancel,
      }),
    );
    const response = await streamPrivateMedia(id, options);
    await expect(response.arrayBuffer()).rejects.toMatchObject({ code: 'IMAGE_TOO_LARGE' });
    expect(cancel).toHaveBeenCalled();
  });

  it('accepts the exact actual-byte limit and strips untrusted upstream response headers', async () => {
    const bytes = new Uint8Array(maxStorageImageBytes);
    bytes.set(webp);
    const options = fixture(
      new ReadableStream({
        start(c) {
          c.enqueue(bytes);
          c.close();
        },
      }),
      {
        'Content-Type': 'image/webp',
        'Content-Length': String(bytes.length),
        'Cache-Control': 'public, max-age=31536000',
        'Set-Cookie': 'upstream-private-value',
      },
    );
    const response = await streamPrivateMedia(id, options);
    expect((await response.arrayBuffer()).byteLength).toBe(maxStorageImageBytes);
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('content-length')).toBeNull();
  });
});
