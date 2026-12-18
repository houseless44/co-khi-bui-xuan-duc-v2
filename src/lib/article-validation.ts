import { z } from 'zod';
import { gallerySchema, galleryRecoverySchema } from './gallery';
import { ARTICLE_TOPICS } from './article-types';

const optionalText = (max: number) => z.string().trim().max(max);
const sourceUrl = z
  .string()
  .trim()
  .max(1500)
  .refine((value) => {
    if (value === '' || value === '/contact') return true;
    try {
      const url = new URL(value);
      const host = url.hostname.toLowerCase();
      return (
        url.protocol === 'https:' &&
        !url.username &&
        !url.password &&
        host.includes('.') &&
        host !== 'localhost' &&
        !host.endsWith('.localhost') &&
        !host.endsWith('.local') &&
        !host.endsWith('.internal') &&
        !/^[\d.]+$/.test(host) &&
        !host.includes(':')
      );
    } catch {
      return false;
    }
  }, 'Nguồn phải là URL HTTPS công khai hoặc /contact.');
export const articleDraftSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    slug: z
      .string()
      .max(120)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    summary: optionalText(280),
    topic: z.enum(
      Object.keys(ARTICLE_TOPICS) as [
        keyof typeof ARTICLE_TOPICS,
        ...(keyof typeof ARTICLE_TOPICS)[],
      ],
    ),
    image: optionalText(512).refine(
      (value) =>
        !value ||
        /^\/images\/[A-Za-z0-9_-]+\.(?:jpe?g|png|webp)$/.test(value) ||
        /^\/api\/media\/[A-Za-z0-9_-]+$/.test(value),
    ),
    imageAlt: optionalText(180),
    imageCredit: optionalText(240),
    gallery: gallerySchema.optional(),
    sections: z
      .array(z.object({ heading: optionalText(120), body: optionalText(4000) }).strict())
      .max(12),
    sources: z.array(z.object({ title: optionalText(160), url: sourceUrl }).strict()).max(8),
    seoTitle: optionalText(70),
    seoDescription: optionalText(160),
    relatedServiceIds: z.array(z.string().regex(/^[A-Za-z0-9_-]{1,160}$/)).max(5),
    activityEvidence: optionalText(4000),
    activityVerified: z.boolean(),
  })
  .strict();
// Tab-local recovery validates shape and bounds, not save readiness while someone is typing.
export const articleRecoverySchema = articleDraftSchema.extend({
  gallery: galleryRecoverySchema.optional(),
  title: z.string().max(120),
  slug: z.string().max(120),
  image: z.string().max(512),
  sources: z.array(z.object({ title: z.string().max(160), url: z.string().max(1500) }).strict()).max(8),
});
export const articlePublicationSchema = articleDraftSchema.superRefine((draft, context) => {
  for (const field of ['summary', 'image', 'imageAlt', 'imageCredit'] as const) {
    if (!draft[field])
      context.addIssue({
        code: 'custom',
        path: [field],
        message: 'Cần bổ sung trước khi xuất bản.',
      });
  }
  if (!draft.sections.length || draft.sections.some((section) => !section.heading || !section.body))
    context.addIssue({ code: 'custom', path: ['sections'], message: 'Cần nội dung hoàn chỉnh.' });
  if (!draft.sources.length || draft.sources.some((source) => !source.title || !source.url))
    context.addIssue({ code: 'custom', path: ['sources'], message: 'Cần nguồn tham khảo đầy đủ.' });
  if (draft.topic === 'workshop' && (!draft.activityVerified || !draft.activityEvidence))
    context.addIssue({
      code: 'custom',
      path: ['activityEvidence'],
      message: 'Cần xác nhận và căn cứ hoạt động thực tế.',
    });
});
export const articleMutationSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('save'),
      version: z.number().int().positive(),
      draft: articleDraftSchema,
    })
    .strict(),
  z
    .object({
      action: z.enum(['publish', 'hide', 'trash', 'restore']),
      version: z.number().int().positive(),
    })
    .strict(),
]);
export const articleQuerySchema = z
  .object({
    q: z.string().trim().max(80).default(''),
    topic: z.union([articleDraftSchema.shape.topic, z.literal('')]).default(''),
    page: z.number().int().min(1).max(10000).default(1),
  })
  .strict();
