import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { createLiveMediaService } from '../../src/lib/live-media-service';
import type { StorageObjectIdentity } from '../../src/lib/storage-stream';

const context = { token: 'opaque', csrfToken: 'csrf' };
async function fixture() {
  const id = randomUUID();
  const source = await sharp({
    create: { width: 8, height: 6, channels: 3, background: '#123456' },
  })
    .png()
    .toBuffer();
  let stored: Buffer | undefined;
  const dal = {
    initMedia: vi
      .fn()
      .mockResolvedValue({ id, bucket: 'v2-media', objectKey: `v2/${id}.webp`, version: 1 }),
    finalizeMedia: vi.fn().mockResolvedValue({ id, version: 2 }),
    mediaIsPublic: vi.fn().mockResolvedValue(false),
  };
  const write = vi.fn(async (_object: StorageObjectIdentity, bytes: Buffer) => {
    stored = Buffer.from(bytes);
  });
  const read = vi.fn(async (object: StorageObjectIdentity) => ({
    ...object,
    response: new Response(new Uint8Array(stored!), { headers: { 'content-type': 'image/webp' } }),
  }));
  const publicReader = vi.fn((object: StorageObjectIdentity) => read(object));
  const authorizeAdmin = vi.fn().mockResolvedValue(undefined);
  const adminStorage = async <T>(
    _context: typeof context,
    operation: (storage: { write: typeof write; read: typeof read }) => Promise<T>,
  ) => operation({ write, read });
  const dependencies = { dal, authorizeAdmin, adminStorage, publicReader, bucket: 'v2-media' };
  return {
    id,
    source,
    dal,
    write,
    read,
    publicReader,
    authorizeAdmin,
    dependencies,
    service: createLiveMediaService(dependencies),
  };
}
it('normalizes, write-once uploads, reads back and verifies before database finalize', async () => {
  const f = await fixture();
  const result = await f.service.upload(context, f.source, 'image/png');
  expect(result).toEqual({ id: f.id, url: `/api/media/${f.id}`, width: 8, height: 6 });
  expect(f.write).toHaveBeenCalledOnce();
  expect(f.read).toHaveBeenCalledOnce();
  expect(f.publicReader).not.toHaveBeenCalled();
  expect(f.dal.finalizeMedia).toHaveBeenCalledOnce();
  expect(f.dal.finalizeMedia.mock.calls[0][1]).toEqual({ assetId: f.id });
});
it('stops before CPU/provider/database upload on expired session and does not fallback', async () => {
  const f = await fixture();
  f.authorizeAdmin.mockRejectedValue(new Error('expired'));
  await expect(f.service.upload(context, f.source, 'image/png')).rejects.toThrow('expired');
  expect(f.dal.initMedia).not.toHaveBeenCalled();
  expect(f.write).not.toHaveBeenCalled();
});
it('does not finalize or retry a failed upload and preserves unknown-finalize outcome', async () => {
  const f = await fixture();
  f.write.mockRejectedValueOnce(new Error('provider failed'));
  await expect(f.service.upload(context, f.source, 'image/png')).rejects.toThrow('provider failed');
  expect(f.dal.finalizeMedia).not.toHaveBeenCalled();
  expect(f.write).toHaveBeenCalledOnce();
  f.dal.finalizeMedia.mockRejectedValueOnce(new Error('unknown outcome'));
  await expect(f.service.upload(context, f.source, 'image/png')).rejects.toThrow('unknown outcome');
  expect(f.dal.finalizeMedia).toHaveBeenCalledOnce();
  expect(f.write).toHaveBeenCalledTimes(2);
});
it('denies private media anonymously and uses admin reader only after authorization', async () => {
  const f = await fixture();
  await expect(f.service.read(f.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  expect(f.read).not.toHaveBeenCalled();
  await f.service.upload(context, f.source, 'image/png');
  const response = await f.service.read(f.id, context);
  await response.arrayBuffer();
  expect(f.publicReader).not.toHaveBeenCalled();
});
it('accepts current article publication eligibility through its own predicate', async () => {
  const f = await fixture();
  await f.service.upload(context, f.source, 'image/png');
  const articleMediaIsPublic = vi.fn().mockResolvedValue(true);
  const service = createLiveMediaService({ ...f.dependencies, articleMediaIsPublic });
  const response = await service.read(f.id);
  await response.arrayBuffer();
  expect(articleMediaIsPublic).toHaveBeenCalledWith(f.id);
  expect(f.publicReader).toHaveBeenCalledOnce();
});

it('rejects mismatched database object identity before provider upload', async () => {
  const f = await fixture();
  f.dal.initMedia.mockResolvedValue({
    id: f.id,
    bucket: 'v1-media',
    objectKey: `v2/${f.id}.webp`,
    version: 1,
  });
  await expect(f.service.upload(context, f.source, 'image/png')).rejects.toMatchObject({
    code: 'MEDIA_UNAVAILABLE',
  });
  expect(f.write).not.toHaveBeenCalled();
});

it('never finalizes corrupt uploaded bytes', async () => {
  const f = await fixture();
  f.read.mockImplementation(async (object) => ({
    ...object,
    response: new Response('RIFF0000WEBPcorrupt', { headers: { 'content-type': 'image/webp' } }),
  }));
  await expect(f.service.upload(context, f.source, 'image/png')).rejects.toMatchObject({
    code: 'MEDIA_VERIFICATION_FAILED',
  });
  expect(f.dal.finalizeMedia).not.toHaveBeenCalled();
});
