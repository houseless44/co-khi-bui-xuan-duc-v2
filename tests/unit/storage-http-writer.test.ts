import { createHash, randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { createPrivateStorageWriter } from '../../src/lib/storage-http-writer';
const ref = 'abcdefghijklmnopqrst';
const subject = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const token = (role = 'authenticated') =>
  `header.${Buffer.from(JSON.stringify({ role, sub: subject })).toString('base64url')}.signature`;
const config = {
  url: `https://${ref}.supabase.co`,
  fingerprint: createHash('sha256').update(ref).digest('hex').slice(0, 16),
  publishableKey: 'sb_publishable_illustrative_test_key_only',
  adminSubject: subject,
  getAccessToken: async () => token(),
};
it('uploads only a bounded write-once WebP with authenticated identity and no upsert', async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
  const write = createPrivateStorageWriter({ ...config, fetcher });
  const id = randomUUID();
  await write(
    { bucket: 'v2-media', objectKey: `v2/${id}.webp` },
    Buffer.from('RIFF0000WEBPpayload'),
    new AbortController().signal,
  );
  expect(fetcher).toHaveBeenCalledOnce();
  expect(fetcher.mock.calls[0][1]).toMatchObject({
    method: 'POST',
    redirect: 'error',
    cache: 'no-store',
    headers: { 'Content-Type': 'image/webp', 'x-upsert': 'false' },
  });
});
it('rejects elevated tokens, invalid paths, invalid bytes, redirects and provider errors without leaking details', async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response('private detail', { status: 409 }));
  const object = { bucket: 'v2-media', objectKey: `v2/${randomUUID()}.webp` };
  const bytes = Buffer.from('RIFF0000WEBPpayload');
  const write = createPrivateStorageWriter({ ...config, fetcher });
  await expect(
    write({ ...object, objectKey: '../escape' }, bytes, new AbortController().signal),
  ).rejects.toMatchObject({ code: 'MEDIA_UPLOAD_FAILED' });
  await expect(
    write(object, Buffer.from('invalid'), new AbortController().signal),
  ).rejects.toMatchObject({ code: 'MEDIA_UPLOAD_FAILED' });
  await expect(
    createPrivateStorageWriter({
      ...config,
      fetcher,
      getAccessToken: async () => token('service_role'),
    })(object, bytes, new AbortController().signal),
  ).rejects.toMatchObject({ code: 'MEDIA_UPLOAD_FAILED' });
  expect(fetcher).not.toHaveBeenCalled();
  await expect(write(object, bytes, new AbortController().signal)).rejects.toMatchObject({
    code: 'MEDIA_UPLOAD_FAILED',
  });
  const redirect = new Response('{}', { status: 200 });
  Object.defineProperty(redirect, 'redirected', { value: true });
  fetcher.mockResolvedValueOnce(redirect);
  await expect(write(object, bytes, new AbortController().signal)).rejects.toMatchObject({
    code: 'MEDIA_UPLOAD_FAILED',
  });
});
