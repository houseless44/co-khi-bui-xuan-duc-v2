import { expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { PostgresArticleDal } from '../../src/lib/postgres-article-dal';
const context = { token: 'a'.repeat(43), csrfToken: 'b'.repeat(43) };
const draft = {
  title: 'Mái tôn',
  slug: 'mai-ton',
  summary: 'Chuẩn bị',
  topic: 'roofing',
  image: '/images/workshop.jpg',
  imageAlt: 'Minh họa',
  imageCredit: 'Fixture',
  sections: [{ heading: 'Khảo sát', body: 'Trao đổi' }],
  sources: [{ title: 'Nguồn', url: 'https://example.com' }],
  seoTitle: '',
  seoDescription: '',
  relatedServiceIds: [],
  activityEvidence: 'private',
  activityVerified: false,
};
function fixture(result: unknown) {
  const query = async <T extends Record<string, unknown>>(sql: string): Promise<{ rows: T[] }> => ({
    rows: (sql.includes('pg_roles')
      ? [
          {
            current_role: 'v2_article_login',
            session_role: 'v2_article_login',
            privileged: false,
            member_of_owner: false,
          },
        ]
      : [{ result }]) as unknown as T[],
  });
  const pool = { connect: vi.fn(async () => ({ query, release: vi.fn() })) };
  return {
    dal: new PostgresArticleDal({
      admin: { pool, role: 'v2_article_login' },
      public: { pool, role: 'v2_article_login' },
    }),
    pool,
  };
}
it('validates inputs before connecting and rejects unchecked private/public DTOs', async () => {
  const f = fixture({ secret: 'private' });
  await expect(f.dal.create(context, { ...draft, title: ' ' })).rejects.toMatchObject({
    code: 'VALIDATION_ERROR',
  });
  expect(f.pool.connect).not.toHaveBeenCalled();
  await expect(f.dal.listPublished()).rejects.toMatchObject({ code: 'DATABASE_UNAVAILABLE' });
});
it('searches only checked published snapshots without exposing evidence', async () => {
  const { activityEvidence: _a, activityVerified: _b, ...publicDraft } = draft;
  void _a;
  void _b;
  const published = {
    ...publicDraft,
    id: '00000000-0000-4000-8000-000000000001',
    revision: 1,
    publishedAt: '2026-11-18T00:00:00.000Z',
    updatedAt: '2026-11-18T00:00:00.000Z',
  };
  const f = fixture(published);
  expect(await f.dal.listPublished({ q: 'mai ton' })).toMatchObject({
    total: 1,
    items: [{ slug: 'mai-ton' }],
  });
  expect(await f.dal.getPublished('mai-ton')).toEqual(published);
  expect(await f.dal.getPublished('invalid/path')).toBeNull();
});
