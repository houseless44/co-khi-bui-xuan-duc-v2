import { z } from 'zod';

export interface GalleryImage {
  src: string;
  alt: string;
  credit: string;
}
// Same private-media gateway and bundled root allowlist as the CMS cover image.
export const galleryImageSchema = z
  .object({
    src: z
      .string()
      .trim()
      .max(512)
      .regex(
        /^\/(?:images\/[A-Za-z0-9_-]+\.(?:jpe?g|png|webp)|api\/media\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/,
      ),
    alt: z.string().trim().min(1).max(180),
    credit: z.string().trim().min(1).max(240),
  })
  .strict();
export const gallerySchema = z
  .array(galleryImageSchema)
  .max(12)
  .refine(
    (images) => new Set(images.map((image) => image.src)).size === images.length,
    'Không thêm cùng một ảnh hai lần.',
  );
export const galleryRecoverySchema = z
  .array(
    galleryImageSchema.extend({
      alt: z.string().max(180),
      credit: z.string().max(240),
    }),
  )
  .max(12);

export function referencesImage(content: { image: string; gallery?: GalleryImage[] }, url: string) {
  return content.image === url || Boolean(content.gallery?.some((image) => image.src === url));
}
