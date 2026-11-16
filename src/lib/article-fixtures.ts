import { workshopGuides } from './workshop-guides';
import type { ArticleDraft, ArticleRecord, ArticleTopic } from './article-types';

/** Educational fixture curation date, not a claim of a real workshop event. */
const date = '2026-11-10T00:00:00.000Z';
const topics: ArticleTopic[] = [
  'welding',
  'roofing',
  'roofing',
  'gates',
  'ceilings',
  'preparation',
];
const serviceIds: Record<string, string> = {
  'han-nhom': 'service-1',
  'mai-ton': 'service-3',
  'cua-cong-hang-rao': 'service-5',
  'tran-la-phong': 'service-4',
};
export function initialArticles(): ArticleRecord[] {
  return workshopGuides.map((guide, index) => {
    const draft: ArticleDraft = {
      title: guide.title,
      slug: guide.slug,
      summary: guide.excerpt,
      topic: topics[index],
      image: guide.image,
      imageAlt: guide.imageAlt,
      imageCredit:
        'Ảnh minh họa từ Pexels; thông tin nguồn và quyền sử dụng trong danh mục media của đồ án.',
      sections: guide.details.map((section) => ({ ...section })),
      sources: [
        { title: 'Thông tin cần cung cấp khi liên hệ tư vấn', url: '/contact' },
        ...(index === 0 || index === 3
          ? [
              {
                title:
                  'OSHA: nhận biết rủi ro hàn, cắt kim loại (tham khảo an toàn, không phải quy định Việt Nam)',
                url: 'https://www.osha.gov/welding-cutting-brazing',
              },
            ]
          : []),
        ...(index === 1 || index === 2 || index === 4
          ? [
              {
                title:
                  'OSHA: nhận biết rủi ro ngã cao (tham khảo an toàn, không phải quy định Việt Nam)',
                url: 'https://www.osha.gov/fall-protection',
              },
            ]
          : []),
      ],
      seoTitle: '',
      seoDescription: '',
      relatedServiceIds:
        guide.serviceSlug && serviceIds[guide.serviceSlug] ? [serviceIds[guide.serviceSlug]] : [],
      activityEvidence: '',
      activityVerified: false,
    };
    const { activityEvidence: _evidence, activityVerified: _verified, ...publicDraft } = draft;
    void _evidence;
    void _verified;
    const id = `article-${index + 1}`;
    return {
      id,
      draft,
      published: { ...publicDraft, id, revision: 1, publishedAt: date, updatedAt: date },
      visibility: 'published',
      deletedAt: null,
      version: 1,
      lastRevision: 1,
      firstPublishedAt: date,
      updatedAt: date,
    };
  });
}
