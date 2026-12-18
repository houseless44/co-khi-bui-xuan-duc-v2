import { z } from 'zod';
import { gallerySchema } from './gallery';
import parsePhoneNumber from 'libphonenumber-js/max';

const text = (max: number) =>
  z.string().trim().min(1, 'Vui lòng nhập thông tin.').max(max, `Tối đa ${max} ký tự.`);
export const contentKindSchema = z.enum(['service', 'project']);
export const identifierSchema = z.string().regex(/^[A-Za-z0-9_-]{1,160}$/, 'Mã không hợp lệ.');
export const versionSchema = z.number().int().positive();
export const requestStatusSchema = z.enum([
  'new',
  'contacted',
  'in_progress',
  'completed',
  'cancelled',
]);
export const idempotencyKeySchema = z
  .string()
  .min(16)
  .max(100)
  .regex(/^[A-Za-z0-9_-]+$/, 'Mã gửi không hợp lệ.');

const imageSchema = z
  .string()
  .trim()
  .max(512)
  .refine((value) => {
    if (value.includes('..')) return false;
    return (
      /^\/(?!\/)[A-Za-z0-9/_.-]+\.(?:jpe?g|png|webp)$/i.test(value) ||
      /^\/api\/media\/[A-Za-z0-9_-]+$/.test(value)
    );
  }, 'Chọn ảnh JPEG, PNG, WebP nội bộ hoặc ảnh qua cổng media.');

export const contentDraftSchema = z
  .object({
    title: text(120),
    slug: text(120).regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Đường dẫn chỉ gồm chữ thường, số và dấu gạch nối.',
    ),
    summary: text(280),
    description: text(6000),
    category: text(80),
    image: imageSchema,
    gallery: gallerySchema.optional(),
    scope: z.array(text(280)).max(12).default([]),
    sections: z
      .array(z.object({ heading: text(120), body: text(1200) }).strict())
      .max(6)
      .default([]),
    faqs: z
      .array(z.object({ question: text(200), answer: text(900) }).strict())
      .max(6)
      .default([]),
  })
  .strict();

export const contentMutationSchema = z.discriminatedUnion('action', [
  z
    .object({ action: z.literal('save'), version: versionSchema, draft: contentDraftSchema })
    .strict(),
  z
    .object({ action: z.enum(['publish', 'hide', 'trash', 'restore']), version: versionSchema })
    .strict(),
]);

export const publicContentSchema = contentDraftSchema
  .extend({
    id: identifierSchema,
    kind: contentKindSchema,
    revision: versionSchema,
    publishedAt: z.iso.datetime(),
  })
  .strict();

export const contentRecordSchema = z
  .object({
    id: identifierSchema,
    kind: contentKindSchema,
    draft: contentDraftSchema,
    published: publicContentSchema.nullable(),
    visibility: z.enum(['draft', 'published', 'hidden']),
    deletedAt: z.iso.datetime().nullable(),
    version: versionSchema,
    updatedAt: z.iso.datetime(),
  })
  .strict();

const phoneSchema = z
  .string()
  .max(40, 'Số điện thoại tối đa 40 ký tự.')
  .trim()
  .min(1)
  .transform((value, context) => {
    const phone = parsePhoneNumber(value, { defaultCountry: 'VN', extract: false });
    const type = phone?.getType();
    if (
      !phone ||
      phone.country !== 'VN' ||
      !phone.isValid() ||
      phone.ext ||
      !['MOBILE', 'FIXED_LINE', 'FIXED_LINE_OR_MOBILE'].includes(type ?? '')
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Nhập số di động hoặc điện thoại bàn Việt Nam hợp lệ.',
      });
      return z.NEVER;
    }
    return phone.number;
  });

export const contactInputSchema = z
  .object({
    name: text(120),
    phone: phoneSchema,
    serviceId: identifierSchema,
    serviceRevision: versionSchema,
    description: text(2000),
    location: z.string().trim().max(160).default(''),
    timeframe: z.string().trim().max(160).default(''),
  })
  .strict();

export const requestMutationSchema = z
  .object({ version: versionSchema, status: requestStatusSchema })
  .strict();
export type ContentMutation = z.infer<typeof contentMutationSchema>;
