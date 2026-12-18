import sharp from 'sharp';
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { resolve, join } from 'node:path';
import { AppError } from './errors';
import type { DomainStore } from './domain';
import { runtimeMode } from './runtime';
import { referencesImage } from './gallery';
import { requireGalleryCapability } from './gallery-runtime';
import type { GalleryImage } from './gallery';

export async function assertDraftMedia(draft: { image: string; gallery?: GalleryImage[] }) {
  requireGalleryCapability(draft);
  if (draft.image) await assertMediaReference(draft.image);
  for (const image of draft.gallery ?? []) await assertMediaReference(image.src);
}

export const maxImageBytes = 2 * 1024 * 1024;
const directory = () => resolve('.artifacts/local-media');
const mediaId = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const invalid = () =>
  new AppError(
    'INVALID_IMAGE',
    422,
    'Ảnh phải là JPEG, PNG hoặc WebP hợp lệ, không quá 8192 px mỗi chiều.',
  );

// https://sharp.pixelplumbing.com/api-constructor/ — resource limits are enforced while decoding.
export async function normalizeImage(bytes: Buffer, mime: string) {
  if (bytes.length > maxImageBytes) throw new AppError('IMAGE_TOO_LARGE', 413, 'Ảnh tối đa 2 MiB.');
  const format = (
    { 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp' } as Record<string, string>
  )[mime];
  if (!format || !bytes.length) throw invalid();
  try {
    const image = sharp(bytes, {
      limitInputPixels: 20_000_000,
      failOn: 'warning',
      animated: false,
    });
    const metadata = await image.metadata();
    if (
      metadata.format !== format ||
      !metadata.width ||
      !metadata.height ||
      metadata.width > 8192 ||
      metadata.height > 8192 ||
      (metadata.pages ?? 1) > 1
    )
      throw invalid();
    // Auto-orient, reduce excessive delivery size and strip all source metadata.
    const result = await image
      .rotate()
      .resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    return { bytes: result.data, width: result.info.width, height: result.info.height };
  } catch {
    throw invalid();
  }
}

export async function saveLocalImage(
  bytes: Buffer,
  mime: string,
  authorizeFinalize: () => Promise<unknown>,
) {
  const image = await normalizeImage(bytes, mime);
  await authorizeFinalize();
  const id = randomUUID();
  await mkdir(directory(), { recursive: true });
  await writeFile(join(directory(), `${id}.webp`), image.bytes, { flag: 'wx', mode: 0o600 });
  return { id, url: `/api/media/${id}`, width: image.width, height: image.height };
}

export async function readLocalImage(id: string) {
  if (!mediaId.test(id)) throw new AppError('NOT_FOUND', 404, 'Không tìm thấy ảnh.');
  try {
    return await readFile(join(directory(), `${id}.webp`));
  } catch {
    throw new AppError('NOT_FOUND', 404, 'Không tìm thấy ảnh.');
  }
}

export function publicMediaReference(store: DomainStore, url: string) {
  return [...store.getPublic('service'), ...store.getPublic('project')].some(
    (content) => referencesImage(content, url),
  );
}

export async function assertMediaReference(url: string) {
  if (url.startsWith('/api/media/')) {
    // Live references are checked by FK and ready/publication gates in SQL.
    // Never consult local files as evidence that a live asset exists.
    if (runtimeMode() === 'supabase') {
      if (!mediaId.test(url.slice('/api/media/'.length))) throw invalid();
      return;
    }
    await readLocalImage(url.slice('/api/media/'.length));
    return;
  }
  // Bundled illustrations are allowlisted local paths; never fetch a supplied URL.
  if (!/^\/images\/[A-Za-z0-9_-]+\.(?:jpe?g|png|webp)$/.test(url)) throw invalid();
  try {
    await access(join(resolve('public/images'), url.slice('/images/'.length)));
  } catch {
    throw invalid();
  }
}
