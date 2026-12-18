import { expect, it } from 'vitest';
import { contentDraftSchema } from '../../src/lib/validation';
import { articleDraftSchema, articleRecoverySchema } from '../../src/lib/article-validation';
import { initialArticles } from '../../src/lib/article-fixtures';

const photo = { src: '/images/workshop.jpg', alt: 'Sản phẩm', credit: 'Tư liệu được phép sử dụng' };
it('preserves ordered gallery data and distinguishes absent legacy gallery from intentionally empty gallery', () => {
  const draft = initialArticles()[0].draft;
  expect(articleDraftSchema.parse({ ...draft, gallery: [photo] }).gallery).toEqual([photo]);
  expect(articleDraftSchema.parse({ ...draft, gallery: [] }).gallery).toEqual([]);
  expect(articleDraftSchema.parse(draft).gallery).toBeUndefined();
  const incomplete = { ...draft, gallery: [{ ...photo, alt: '', credit: '' }] };
  expect(articleRecoverySchema.parse(incomplete).gallery).toEqual(incomplete.gallery);
  expect(articleDraftSchema.safeParse(incomplete).success).toBe(false);
});
it('rejects unsafe references, duplicates, incomplete descriptions and oversized galleries in both editors', () => {
  const content = {
    title: 'Dịch vụ',
    slug: 'dich-vu',
    summary: 'Mô tả',
    description: 'Nội dung',
    category: 'Cơ khí',
    image: '/images/workshop.jpg',
    scope: [],
  };
  for (const gallery of [
    [{ ...photo, src: 'https://example.com/image.jpg' }],
    [photo, photo],
    [{ ...photo, alt: '' }],
    Array.from({ length: 13 }, (_, i) => ({ ...photo, src: `/images/photo-${i}.jpg` })),
  ]) {
    expect(contentDraftSchema.safeParse({ ...content, gallery }).success).toBe(false);
    expect(articleDraftSchema.safeParse({ ...initialArticles()[0].draft, gallery }).success).toBe(
      false,
    );
  }
});
