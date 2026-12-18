import { createHash, randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { createPrivateStorageReader } from '../../src/lib/storage-http-reader';
const ref = 'abcdefghijklmnopqrst';
const fingerprint = createHash('sha256').update(ref).digest('hex').slice(0, 16);
const readerSubject = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const tokenFor = (role = 'authenticated', sub = readerSubject) =>
  `header.${Buffer.from(JSON.stringify({ role, sub })).toString('base64url')}.signature`;
const accessToken = tokenFor();
const publishableKey = 'sb_publishable_illustrative_test_key_only';
it('constructs one authenticated no-store object request with redirect errors and a bound identity', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(
      new Response(new Uint8Array([1]), { headers: { 'content-type': 'image/webp' } }),
    );
  const reader = createPrivateStorageReader({
    url: `https://${ref}.supabase.co`,
    fingerprint,
    publishableKey,
    readerSubject,
    getAccessToken: async () => accessToken,
    fetcher,
  });
  const id = randomUUID();
  const object = { bucket: 'v2-media', objectKey: `v2/${id}.webp` };
  expect(await reader(object, new AbortController().signal)).toMatchObject(object);
  const [url, options] = fetcher.mock.calls[0];
  expect(url).toBe(`https://${ref}.supabase.co/storage/v1/object/v2-media/v2/${id}.webp`);
  expect(options).toMatchObject({
    redirect: 'error',
    cache: 'no-store',
    headers: { apikey: publishableKey, Authorization: `Bearer ${accessToken}` },
  });
});
it('rejects service credentials, endpoint drift, caller paths and aborted requests before fetch', async () => {
  const fetcher = vi.fn();
  const config = {
    url: `https://${ref}.supabase.co`,
    fingerprint,
    publishableKey,
    readerSubject,
    getAccessToken: async () => accessToken,
    fetcher,
  };
  expect(() =>
    createPrivateStorageReader({ ...config, publishableKey: 'sb_secret_forbidden' }),
  ).toThrow();
  expect(() => createPrivateStorageReader({ ...config, url: 'https://example.test' })).toThrow();
  expect(() => createPrivateStorageReader({ ...config, fingerprint: '0'.repeat(16) })).toThrow();
  const reader = createPrivateStorageReader(config);
  await expect(
    reader({ bucket: 'v2-media', objectKey: '../private' }, new AbortController().signal),
  ).rejects.toMatchObject({ code: 'MEDIA_UNAVAILABLE' });
  await expect(
    reader({ bucket: 'v2-media', objectKey: `v2/${randomUUID()}.webp` }, AbortSignal.abort()),
  ).rejects.toMatchObject({ code: 'MEDIA_UNAVAILABLE' });
  expect(fetcher).not.toHaveBeenCalled();
});
it('never includes provider errors or signed redirect URLs in returned errors', async () => {
  const fetcher = vi.fn().mockRejectedValue(new Error('private bearer token and address'));
  const reader = createPrivateStorageReader({
    url: `https://${ref}.supabase.co`,
    fingerprint,
    publishableKey,
    readerSubject,
    getAccessToken: async () => accessToken,
    fetcher,
  });
  await expect(
    reader(
      { bucket: 'v2-media', objectKey: `v2/${randomUUID()}.webp` },
      new AbortController().signal,
    ),
  ).rejects.toMatchObject({
    code: 'MEDIA_UNAVAILABLE',
    message: 'Không thể truy cập ảnh lúc này.',
  });
});

it('rejects elevated, anonymous, malformed and differently bound reader tokens before fetch', async () => {
  const fetcher = vi.fn();
  for (const token of [
    tokenFor('service_role'),
    tokenFor('anon'),
    tokenFor('authenticated', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
    'header.payload.signature',
  ]) {
    const reader = createPrivateStorageReader({
      url: `https://${ref}.supabase.co`,
      fingerprint,
      publishableKey,
      readerSubject,
      getAccessToken: async () => token,
      fetcher,
    });
    await expect(
      reader(
        { bucket: 'v2-media', objectKey: `v2/${randomUUID()}.webp` },
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ code: 'MEDIA_UNAVAILABLE' });
  }
  expect(fetcher).not.toHaveBeenCalled();
});
