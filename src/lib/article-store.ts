import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { DomainError } from './domain';
import { initialArticles } from './article-fixtures';
import {
  ARTICLE_TOPICS,
  type ArticleRecord,
  type ArticleQuery,
  type ArticlePage,
  type PublicArticle,
} from './article-types';
import {
  articleDraftSchema,
  articleMutationSchema,
  articlePublicationSchema,
  articleQuerySchema,
} from './article-validation';

const clone = <T>(value: T): T => structuredClone(value);
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success)
    throw new DomainError('VALIDATION_ERROR', 422, 'Nội dung bài viết không hợp lệ.');
  return result.data;
}
export class ArticleStore {
  private records: ArticleRecord[];
  constructor(
    initial: ArticleRecord[] = initialArticles(),
    private clock: () => Date = () => new Date(),
  ) {
    this.records = clone(initial);
  }
  list(trash = false) {
    return clone(this.records.filter((row) => Boolean(row.deletedAt) === trash));
  }
  get(id: string) {
    return clone(this.require(id));
  }
  private require(id: string) {
    const row = this.records.find((record) => record.id === id);
    if (!row) throw new DomainError('NOT_FOUND', 404, 'Không tìm thấy bài viết.');
    return row;
  }
  private assertSlug(slug: string, id?: string) {
    if (
      this.records.some(
        (row) => row.id !== id && (row.draft.slug === slug || row.published?.slug === slug),
      )
    )
      throw new DomainError('SLUG_CONFLICT', 409, 'Đường dẫn đã được sử dụng.');
  }
  create(input: unknown) {
    const draft = parse(articleDraftSchema, input);
    this.assertSlug(draft.slug);
    const row: ArticleRecord = {
      id: randomUUID(),
      draft,
      published: null,
      visibility: 'draft',
      deletedAt: null,
      version: 1,
      lastRevision: 0,
      firstPublishedAt: null,
      updatedAt: this.clock().toISOString(),
    };
    this.records.push(row);
    return clone(row);
  }
  mutate(id: string, input: unknown) {
    const mutation = parse(articleMutationSchema, input);
    const row = this.require(id);
    if (row.version !== mutation.version)
      throw new DomainError(
        'VERSION_CONFLICT',
        409,
        'Nội dung đã thay đổi. Vui lòng tải lại để kiểm tra.',
      );
    if (Boolean(row.deletedAt) !== (mutation.action === 'restore'))
      throw new DomainError(
        'INVALID_STATE',
        409,
        'Thao tác không phù hợp với trạng thái bài viết.',
      );
    const date = this.clock().toISOString();
    if (mutation.action === 'save') {
      this.assertSlug(mutation.draft.slug, id);
      row.draft = mutation.draft;
    }
    if (mutation.action === 'publish') {
      const draft = parse(articlePublicationSchema, row.draft);
      this.assertSlug(draft.slug, id);
      const { activityEvidence: _evidence, activityVerified: _verified, ...publicDraft } = draft;
      void _evidence;
      void _verified;
      row.lastRevision++;
      row.firstPublishedAt ??= date;
      row.published = {
        ...clone(publicDraft),
        id,
        revision: row.lastRevision,
        publishedAt: row.firstPublishedAt,
        updatedAt: date,
      };
      row.visibility = 'published';
    }
    if (mutation.action === 'hide') row.visibility = 'hidden';
    if (mutation.action === 'trash') row.deletedAt = date;
    if (mutation.action === 'restore') {
      row.deletedAt = null;
      row.visibility = 'draft';
      row.published = null;
    }
    row.version++;
    row.updatedAt = date;
    return clone(row);
  }
  private publications(): PublicArticle[] {
    return this.records
      .flatMap((row) =>
        !row.deletedAt && row.visibility === 'published' && row.published ? [row.published] : [],
      )
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.id.localeCompare(b.id));
  }
  listPublished(input: Partial<ArticleQuery> = {}): ArticlePage {
    const query = parse(articleQuerySchema, input);
    const all = this.publications();
    const term = normalize(query.q);
    const filtered = all.filter(
      (row) =>
        (!query.topic || row.topic === query.topic) &&
        (!term ||
          normalize(
            [
              row.title,
              row.summary,
              ...row.sections.flatMap((section) => [section.heading, section.body]),
            ].join(' '),
          ).includes(term)),
    );
    return clone({
      items: filtered.slice((query.page - 1) * 9, query.page * 9),
      total: filtered.length,
      page: query.page,
      pageSize: 9,
      topics: Object.entries(ARTICLE_TOPICS).map(([slug, title]) => ({
        slug: slug as keyof typeof ARTICLE_TOPICS,
        title,
        count: all.filter((row) => row.topic === slug).length,
      })),
    });
  }
  getPublishedBySlug(slug: string) {
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 120
      ? clone(this.publications().find((row) => row.slug === slug) ?? null)
      : null;
  }
  related(id: string, limit = 3) {
    const all = this.publications();
    const current = all.find((row) => row.id === id);
    if (!current) return [];
    return clone(
      all
        .filter((row) => row.id !== id)
        .sort((a, b) => Number(b.topic === current.topic) - Number(a.topic === current.topic))
        .slice(0, Math.min(3, Math.max(0, Math.floor(limit)))),
    );
  }
  isPublicMedia(url: string) {
    return this.publications().some(
      (row) => row.image === url || row.gallery?.some((image) => image.src === url),
    );
  }
}
