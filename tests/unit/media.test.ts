import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { normalizeImage, publicMediaReference } from '../../src/lib/media';
import { DomainStore } from '../../src/lib/domain';

describe('CMS image boundary', () => {
  it('rejects markup, mismatched types and oversized input before decoding', async () => {
    await expect(normalizeImage(Buffer.from('<svg/>'), 'image/svg+xml')).rejects.toMatchObject({
      status: 422,
    });
    await expect(
      normalizeImage(Buffer.alloc(2 * 1024 * 1024 + 1), 'image/png'),
    ).rejects.toMatchObject({ status: 413 });
    const png = await sharp({ create: { width: 4, height: 3, channels: 3, background: '#ffffff' } })
      .png()
      .toBuffer();
    await expect(normalizeImage(png, 'image/jpeg')).rejects.toMatchObject({ status: 422 });
  });
  it('decodes real image bytes and returns a metadata-free WebP', async () => {
    const png = await sharp({ create: { width: 4, height: 3, channels: 3, background: '#ffffff' } })
      .png()
      .toBuffer();
    const result = await normalizeImage(png, 'image/png');
    const metadata = await sharp(result.bytes).metadata();
    expect(metadata.format).toBe('webp');
    expect(result).toMatchObject({ width: 4, height: 3 });
    expect(metadata.exif).toBeUndefined();
  });
  it('rejects excessive dimensions even in small compressed files', async () => {
    const png = await sharp({
      create: { width: 9000, height: 1, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer();
    await expect(normalizeImage(png, 'image/png')).rejects.toMatchObject({ status: 422 });
  });
  it('gates delivery by current published references, not an old or draft pointer', () => {
    const store = new DomainStore();
    const record = store.listContent('service')[0];
    expect(publicMediaReference(store, record.draft.image)).toBe(true);
    store.mutateContent(record.id, { action: 'hide', version: 1 });
    expect(publicMediaReference(store, record.draft.image)).toBe(false);
  });
});
