import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, afterAll, expect, it } from 'vitest';
import type { ArticleRecord } from '../../src/lib/article-types';

let db: PGlite;
const token = Buffer.alloc(32, 31),
  csrf = Buffer.alloc(32, 32);
const draft = (slug: string) => ({
  title: 'Kiến thức mái tôn',
  slug,
  summary: 'Chuẩn bị khảo sát',
  topic: 'roofing',
  image: '/images/workshop.jpg',
  imageAlt: 'Minh họa',
  imageCredit: 'Fixture được phép sử dụng',
  sections: [{ heading: 'Khảo sát', body: 'Trao đổi nhu cầu trước thi công.' }],
  sources: [{ title: 'Nguồn', url: 'https://example.com/guide' }],
  seoTitle: '',
  seoDescription: '',
  relatedServiceIds: [],
  activityEvidence: 'Private evidence',
  activityVerified: false,
});
async function call(name: string, args: unknown[], role = 'v2_admin_runtime') {
  if (
    ![
      'create_article',
      'mutate_article',
      'admin_article',
      'list_articles',
      'read_articles',
      'article_public_media',
    ].includes(name)
  )
    throw new Error('Invalid test operation');
  await db.exec(`SET ROLE ${role}`);
  try {
    return (
      await db.query<{ result: ArticleRecord & { slug: string } }>(
        `SELECT v2.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) result`,
        args,
      )
    ).rows;
  } finally {
    await db.exec('RESET ROLE');
  }
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec('CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;');
  for (const path of [
    'v2-isolated-schema.sql',
    'v2-authority-contract.sql',
    'v2-content-operations.sql',
    'v2-editorial-operations.sql',
  ])
    await db.exec(
      (await readFile(`supabase/drafts/${path}`, 'utf8')).replace(/ROLLBACK;\s*$/, 'COMMIT;'),
    );
  const id = randomUUID();
  await db.query(
    "INSERT INTO v2.designated_admin(id,provider,provider_subject,active) VALUES($1,'fake','editorial-subject',true)",
    [id],
  );
  await db.query(
    "INSERT INTO v2.server_sessions(token_digest,admin_id,admin_epoch,csrf_digest,secret_envelope,key_version,last_seen_at,idle_expires_at,absolute_expires_at) VALUES($1,$2,1,$3,$4,'test',now(),now()+interval '30 minutes',now()+interval '8 hours')",
    [token, id, csrf, Buffer.from('test')],
  );
  await db.exec(
    "INSERT INTO v2.static_media_allowlist(path,source_reference) VALUES('/images/workshop.jpg','fixture')",
  );
}, 30000);
afterAll(async () => {
  await db?.close();
});
it('separates drafts, publications and historical revision dates through trash/restore', async () => {
  const row = (await call('create_article', [token, csrf, draft('roof-guide')]))[0].result;
  expect(row).toMatchObject({ version: 1, lastRevision: 0, visibility: 'draft', published: null });
  const pub = (await call('mutate_article', [token, csrf, row.id, 1, 'publish', null]))[0].result;
  expect(pub).toMatchObject({
    version: 2,
    lastRevision: 1,
    published: { revision: 1, title: 'Kiến thức mái tôn' },
  });
  expect(pub.published).not.toHaveProperty('activityEvidence');
  const saved = (
    await call('mutate_article', [
      token,
      csrf,
      row.id,
      2,
      'save',
      { ...draft('new-roof-guide'), title: 'Bản sửa' },
    ])
  )[0].result;
  expect(saved.published?.title).toBe('Kiến thức mái tôn');
  expect((await call('read_articles', [], 'v2_public_runtime'))[0].result.slug).toBe('roof-guide');
  await expect(call('create_article', [token, csrf, draft('roof-guide')])).rejects.toThrow();
  await expect(call('mutate_article', [token, csrf, row.id, 2, 'publish', null])).rejects.toThrow();
  await call('mutate_article', [token, csrf, row.id, 3, 'trash', null]);
  expect(await call('read_articles', [], 'v2_public_runtime')).toEqual([]);
  expect((await call('list_articles', [token, true]))[0].result).toHaveLength(1);
  const restored = (await call('mutate_article', [token, csrf, row.id, 4, 'restore', null]))[0]
    .result;
  expect(restored).toMatchObject({
    visibility: 'draft',
    published: null,
    lastRevision: 1,
    firstPublishedAt: pub.firstPublishedAt,
  });
  const again = (await call('mutate_article', [token, csrf, row.id, 5, 'publish', null]))[0].result;
  expect(again.published).toMatchObject({ revision: 2, publishedAt: pub.firstPublishedAt });
  expect((await call('create_article', [token, csrf, draft('roof-guide')]))[0].result.version).toBe(
    1,
  );
  await call('mutate_article', [token, csrf, row.id, 6, 'hide', null]);
  expect(await call('read_articles', [], 'v2_public_runtime')).toEqual([]);
  await call('mutate_article', [token, csrf, row.id, 7, 'publish', null]);
  await db.exec(
    "UPDATE v2.static_media_allowlist SET enabled=false WHERE path='/images/workshop.jpg'",
  );
  expect(await call('read_articles', [], 'v2_public_runtime')).toEqual([]);
  await db.exec(
    "UPDATE v2.static_media_allowlist SET enabled=true WHERE path='/images/workshop.jpg'",
  );
});
it('enforces publication completeness, media and workshop evidence with no partial updates', async () => {
  const row = (
    await call('create_article', [
      token,
      csrf,
      { ...draft('workshop-news'), topic: 'workshop', activityEvidence: '' },
    ])
  )[0].result;
  await expect(call('mutate_article', [token, csrf, row.id, 1, 'publish', null])).rejects.toThrow();
  expect((await call('admin_article', [token, row.id]))[0].result.version).toBe(1);
  await expect(
    call('create_article', [
      token,
      csrf,
      { ...draft('bad-source'), sources: [{ title: 'private', url: 'https://127.0.0.1/' }] },
    ]),
  ).rejects.toThrow();
  await expect(
    call('create_article', [token, csrf, { ...draft('bad-extra'), unexpected: 'value' }]),
  ).rejects.toThrow();
  const empty = (
    await call('create_article', [token, csrf, { ...draft('incomplete'), summary: '' }])
  )[0].result;
  await expect(
    call('mutate_article', [token, csrf, empty.id, 1, 'publish', null]),
  ).rejects.toThrow();
});
it('denies forged CSRF, anonymous mutation and direct runtime table reads', async () => {
  await expect(call('create_article', [token, null, draft('no-csrf')])).rejects.toThrow();
  await expect(
    call('create_article', [token, csrf, draft('anonymous')], 'v2_public_runtime'),
  ).rejects.toThrow();
  await db.exec('SET ROLE v2_admin_runtime');
  await expect(db.query('SELECT * FROM v2.article_items')).rejects.toThrow();
  await db.exec('RESET ROLE');
});
