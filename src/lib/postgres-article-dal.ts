import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { AppError } from './errors';
import { DomainError } from './domain';
import { ArticleStore } from './article-store';
import {
  articleDraftSchema,
  articleMutationSchema,
  articleQuerySchema,
} from './article-validation';
import type { ArticleQuery, PublicArticle } from './article-types';
import { withRuntimeConnection, type RuntimePool } from './postgres-runtime';

type Authority = { pool: RuntimePool; role: string };
type MutationContext = { token: string; csrfToken: string };
const version = z.number().int().positive().safe();
const uuid = z.uuid();
const date = z.iso.datetime();
const publicationSchema = articleDraftSchema
  .omit({ activityEvidence: true, activityVerified: true })
  .extend({ id: uuid, revision: version, publishedAt: date, updatedAt: date })
  .strict();
const recordSchema = z
  .object({
    id: uuid,
    draft: articleDraftSchema,
    published: publicationSchema.nullable(),
    visibility: z.enum(['draft', 'published', 'hidden']),
    deletedAt: date.nullable(),
    version,
    lastRevision: z.number().int().nonnegative().safe(),
    firstPublishedAt: date.nullable(),
    updatedAt: date,
  })
  .strict();
function input<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success)
    throw new DomainError('VALIDATION_ERROR', 422, 'Nội dung bài viết không hợp lệ.');
  return parsed.data;
}
function digest(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token))
    throw new AppError('UNAUTHENTICATED', 401, 'Phiên không hợp lệ.');
  return createHash('sha256').update(token).digest();
}
function operationError(error: unknown): never {
  const e = error as { code?: unknown; message?: unknown };
  if (e?.code === '28000') throw new AppError('UNAUTHENTICATED', 401, 'Phiên không hợp lệ.');
  const known: Record<string, [string, number]> = {
    VERSION_CONFLICT: ['40001', 409],
    SLUG_CONFLICT: ['23505', 409],
    CONTENT_UNAVAILABLE: ['P0002', 404],
    INVALID_ACTION: ['55000', 409],
    MEDIA_UNAVAILABLE: ['55000', 409],
    INVALID_DRAFT: ['22023', 422],
  };
  if (
    typeof e?.message === 'string' &&
    Object.hasOwn(known, e.message) &&
    e.code === known[e.message][0]
  )
    throw new DomainError(
      e.message,
      known[e.message][1],
      'Nội dung đã thay đổi hoặc thao tác chưa hợp lệ.',
    );
  throw new AppError('DATABASE_UNAVAILABLE', 503, 'Kết nối dữ liệu chưa khả dụng.');
}
/** Inactive injectable persistence adapter. No network/config selection or memory fallback.
 * SQL ingress and returned DTOs are checked independently of the UI. */
export class PostgresArticleDal {
  constructor(private readonly authorities: { admin: Authority; public: Authority }) {}
  private async rows<T>(
    authority: Authority,
    sql: string,
    values: readonly unknown[],
    schema: z.ZodType<T>,
  ): Promise<T[]> {
    return withRuntimeConnection(
      authority.pool,
      {
        role: authority.role,
        ownerRole: 'v2_schema_owner',
        additionalForbiddenRoles: ['v2_operation_owner'],
      },
      async (client) => {
        try {
          return (await client.query(sql, values)).rows.map((row) => schema.parse(row.result));
        } catch (error) {
          return operationError(error);
        }
      },
    );
  }
  private async one<T>(
    authority: Authority,
    sql: string,
    values: readonly unknown[],
    schema: z.ZodType<T>,
  ): Promise<T> {
    const rows = await this.rows(authority, sql, values, schema);
    if (rows.length !== 1)
      throw new AppError('DATABASE_UNAVAILABLE', 503, 'Kết nối dữ liệu chưa khả dụng.');
    return rows[0];
  }
  async list(token: string, trash = false) {
    return this.one(
      this.authorities.admin,
      'SELECT v2.list_articles($1,$2) result',
      [digest(token), input(z.boolean(), trash)],
      z.array(recordSchema),
    );
  }
  async get(token: string, id: string) {
    return this.one(
      this.authorities.admin,
      'SELECT v2.admin_article($1,$2) result',
      [digest(token), input(uuid, id)],
      recordSchema,
    );
  }
  async create(context: MutationContext, value: unknown) {
    const draft = input(articleDraftSchema, value);
    return this.one(
      this.authorities.admin,
      'SELECT v2.create_article($1,$2,$3::jsonb) result',
      [digest(context.token), digest(context.csrfToken), JSON.stringify(draft)],
      recordSchema,
    );
  }
  async mutate(context: MutationContext, id: string, value: unknown) {
    const mutation = input(articleMutationSchema, value);
    input(version, mutation.version);
    return this.one(
      this.authorities.admin,
      'SELECT v2.mutate_article($1,$2,$3,$4,$5,$6::jsonb) result',
      [
        digest(context.token),
        digest(context.csrfToken),
        input(uuid, id),
        mutation.version,
        mutation.action,
        mutation.action === 'save' ? JSON.stringify(mutation.draft) : null,
      ],
      recordSchema,
    );
  }
  private async catalog() {
    const publications = await this.rows(
      this.authorities.public,
      'SELECT v2.read_articles() result',
      [],
      publicationSchema,
    );
    // Reuse the already-tested pure search/pagination rules, seeded exclusively with
    // checked public snapshots. This is a query projection, never a persistence fallback.
    return new ArticleStore(
      publications.map((p) => ({
        id: p.id,
        draft: { ...p, activityEvidence: '', activityVerified: false },
        published: p,
        visibility: 'published',
        deletedAt: null,
        version: 1,
        lastRevision: p.revision,
        firstPublishedAt: p.publishedAt,
        updatedAt: p.updatedAt,
      })),
    );
  }
  async listPublished(query: Partial<ArticleQuery> = {}) {
    const parsed = input(articleQuerySchema, query);
    return (await this.catalog()).listPublished(parsed);
  }
  async getPublished(slug: string) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) return null;
    return (await this.catalog()).getPublishedBySlug(slug);
  }
  async related(article: PublicArticle | string, limit = 3) {
    return (await this.catalog()).related(
      typeof article === 'string' ? article : article.id,
      limit,
    );
  }
  async isPublicMedia(id: string) {
    return this.one(
      this.authorities.public,
      'SELECT v2.article_public_media($1) result',
      [input(uuid, id)],
      z.boolean(),
    );
  }
}
