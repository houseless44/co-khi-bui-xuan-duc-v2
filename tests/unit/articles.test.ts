import { parseArticleQuery } from '../../src/lib/article-query';
import { describe, expect, it } from 'vitest';
import { ArticleStore } from '../../src/lib/article-store';
import { initialArticles } from '../../src/lib/article-fixtures';
import { articleDraftSchema, articlePublicationSchema, articleRecoverySchema } from '../../src/lib/article-validation';

const ready = () => ({ ...initialArticles()[0].draft, slug: 'bai-moi' });
describe('M2 article domain', () => {
  it('recovers bounded unfinished editor input without accepting it for save', () => {
    const unfinished = { ...ready(), title: '', slug: '', image: '/unfinished', sources: [{title: '', url: 'https:'}] };
    expect(articleRecoverySchema.safeParse(unfinished).success).toBe(true);
    expect(articleDraftSchema.safeParse(unfinished).success).toBe(false);
    expect(articleRecoverySchema.safeParse({...unfinished, slug: 'x'.repeat(121)}).success).toBe(false);
  });
  it('seeds six educational publications and clones input/output', () => {
    const seeds = initialArticles();
    const store = new ArticleStore(seeds);
    seeds[0].draft.title = 'bad';
    const result = store.listPublished();
    expect(result.total).toBe(6);
    expect(result.items.every((x) => x.topic !== 'workshop')).toBe(true);
    result.items[0].sections[0].body = 'bad';
    expect(store.listPublished().items[0].sections[0].body).not.toBe('bad');
  });
  it('allows incomplete drafts but requires publication details', () => {
    const draft = {
      ...ready(),
      summary: '',
      image: '',
      imageAlt: '',
      imageCredit: '',
      sources: [],
      sections: [],
    };
    expect(articleDraftSchema.safeParse(draft).success).toBe(true);
    expect(articlePublicationSchema.safeParse(draft).success).toBe(false);
    const store = new ArticleStore([]);
    const record = store.create(draft);
    expect(record.visibility).toBe('draft');
    expect(store.listPublished().total).toBe(0);
    expect(() => store.mutate(record.id, { action: 'publish', version: record.version })).toThrow();
  });
  it('keeps saved edits private, checks versions and controls publication dates', () => {
    let time = '2026-11-10T00:00:00.000Z';
    const store = new ArticleStore([], () => new Date(time));
    let record = store.create(ready());
    record = store.mutate(record.id, { action: 'publish', version: record.version });
    const first = record.published!;
    time = '2026-11-11T00:00:00.000Z';
    record = store.mutate(record.id, {
      action: 'save',
      version: record.version,
      draft: { ...record.draft, title: 'New title' },
    });
    expect(store.getPublishedBySlug(record.draft.slug)?.title).toBe(first.title);
    expect(() => store.mutate(record.id, { action: 'publish', version: 1 })).toThrow(
      expect.objectContaining({ status: 409 }),
    );
    record = store.mutate(record.id, { action: 'publish', version: record.version });
    expect(record.published).toMatchObject({
      revision: 2,
      publishedAt: first.publishedAt,
      updatedAt: time,
      title: 'New title',
    });
  });
  it('hides/trashes all public surfaces and restores as draft with monotonic revision', () => {
    const store = new ArticleStore([]);
    let record = store.create(ready());
    record = store.mutate(record.id, { action: 'publish', version: record.version });
    expect(store.isPublicMedia(record.draft.image)).toBe(true);
    record = store.mutate(record.id, { action: 'hide', version: record.version });
    expect(store.getPublishedBySlug(record.draft.slug)).toBeNull();
    expect(store.isPublicMedia(record.draft.image)).toBe(false);
    record = store.mutate(record.id, { action: 'trash', version: record.version });
    expect(store.list()).toHaveLength(0);
    expect(store.list(true)).toHaveLength(1);
    record = store.mutate(record.id, { action: 'restore', version: record.version });
    expect(record).toMatchObject({ visibility: 'draft', published: null, lastRevision: 1 });
    record = store.mutate(record.id, { action: 'publish', version: record.version });
    expect(record.published?.revision).toBe(2);
  });
  it('reserves both draft and retained publication slugs including trash', () => {
    const store = new ArticleStore([]);
    let record = store.create(ready());
    record = store.mutate(record.id, { action: 'publish', version: record.version });
    record = store.mutate(record.id, {
      action: 'save',
      version: record.version,
      draft: { ...record.draft, slug: 'draft-new' },
    });
    record = store.mutate(record.id, { action: 'trash', version: record.version });
    expect(record.deletedAt).not.toBeNull();
    expect(() => store.create(ready())).toThrow(expect.objectContaining({ status: 409 }));
    expect(() => store.create({ ...ready(), slug: 'draft-new' })).toThrow();
  });
  it('never projects private workshop evidence', () => {
    const store = new ArticleStore([]);
    let record = store.create({ ...ready(), topic: 'workshop' });
    expect(() => store.mutate(record.id, { action: 'publish', version: record.version })).toThrow();
    record = store.mutate(record.id, {
      action: 'save',
      version: record.version,
      draft: {
        ...record.draft,
        activityVerified: true,
        activityEvidence: 'Admin private reviewed evidence',
      },
    });
    record = store.mutate(record.id, { action: 'publish', version: record.version });
    expect(record.published).not.toHaveProperty('activityEvidence');
    expect(record.published).not.toHaveProperty('activityVerified');
  });
  it('rejects unsafe source URLs and client-managed fields', () => {
    for (const url of [
      'http://example.com',
      'https://user:pass@example.com',
      '//example.com',
      '/admin',
      'javascript:alert(1)',
    ]) {
      expect(
        articleDraftSchema.safeParse({ ...ready(), sources: [{ title: 'Source', url }] }).success,
      ).toBe(false);
    }
    expect(articleDraftSchema.safeParse({ ...ready(), publishedAt: 'yesterday' }).success).toBe(
      false,
    );
  });
  it('normalizes Vietnamese search, filters topics and keeps full catalog counts', () => {
    const store = new ArticleStore();
    const page = store.listPublished({ q: 'MAI', topic: 'roofing' });
    expect(page.total).toBeGreaterThan(0);
    expect(page.items.every((x) => x.topic === 'roofing')).toBe(true);
    expect(page.topics.reduce((sum, x) => sum + x.count, 0)).toBe(6);
    const first = store.list()[0];
    store.mutate(first.id, {
      action: 'save',
      version: first.version,
      draft: { ...first.draft, summary: 'Bí mật nháp' },
    });
    expect(store.listPublished({ q: 'bi mat nhap' }).total).toBe(0);
  });
  it('paginates nine items stably and excludes hidden related articles', () => {
    const store = new ArticleStore([]);
    for (let index = 0; index < 11; index++) {
      const row = store.create({ ...ready(), slug: `bai-${index}` });
      store.mutate(row.id, { action: 'publish', version: row.version });
    }
    expect(store.listPublished().items).toHaveLength(9);
    expect(store.listPublished({ page: 2 }).items).toHaveLength(2);
    const row = store.list()[0];
    store.mutate(row.id, { action: 'hide', version: row.version });
    expect(store.related(store.list()[1].id).map((x) => x.id)).not.toContain(row.id);
    expect(store.related(store.list()[1].id)).toHaveLength(3);
  });
  it('rejects malformed/unknown/duplicate query keys with 400', () => {
    for (const query of [
      'x=1',
      'q=a&q=b',
      'page=0',
      'page=1.5',
      'page=10001',
      'topic=unknown',
      `q=${'a'.repeat(81)}`,
    ]) {
      expect(() => parseArticleQuery(new URLSearchParams(query))).toThrow(
        expect.objectContaining({ status: 400 }),
      );
    }
    expect(parseArticleQuery(new URLSearchParams())).toEqual({ q: '', topic: '', page: 1 });
    expect(new ArticleStore().getPublishedBySlug('../bad')).toBeNull();
  });
});
