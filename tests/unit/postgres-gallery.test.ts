import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { initialArticles } from '../../src/lib/article-fixtures';

let db: PGlite;
const token = Buffer.alloc(32, 51),
  csrf = Buffer.alloc(32, 52);
const photo = { src: '/images/gallery.jpg', alt: 'Sản phẩm', credit: 'Fixture' };
async function operation(name: string, args: unknown[], role = 'v2_admin_runtime') {
  if (
    ![
      'create_article',
      'mutate_article',
      'create_content',
      'save_content',
      'publish_content',
      'transition_content',
      'read_public_content',
      'read_articles',
      'article_public_media',
      'media_is_public',
    ].includes(name)
  )
    throw new Error('Unexpected operation');
  await db.exec(`SET ROLE ${role}`);
  try {
    return (
      await db.query<{ value: Record<string, unknown> }>(
        `SELECT v2.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) AS value`,
        args,
      )
    ).rows.map((row) => row.value);
  } finally {
    await db.exec('RESET ROLE');
  }
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec('CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;');
  for (const name of [
    'isolated-schema',
    'authority-contract',
    'content-operations',
    'editorial-operations',
    'media-operations',
  ])
    await db.exec(
      (await readFile(`supabase/drafts/v2-${name}.sql`, 'utf8')).replace(
        /ROLLBACK;\s*$/,
        'COMMIT;',
      ),
    );
  const migration = await readFile('supabase/drafts/v2-gallery-operations.sql', 'utf8');
  await db.exec(migration);
  expect(
    (
      await db.query(
        "SELECT 1 FROM information_schema.columns WHERE table_schema='v2' AND table_name='content_drafts' AND column_name='gallery'",
      )
    ).rows,
  ).toEqual([]);
  await db.exec(migration.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
  const admin = randomUUID();
  await db.query(
    "INSERT INTO v2.designated_admin(id,provider,provider_subject,active) VALUES($1,'fake','gallery-admin',true)",
    [admin],
  );
  await db.query(
    "INSERT INTO v2.server_sessions(token_digest,admin_id,admin_epoch,csrf_digest,secret_envelope,key_version,last_seen_at,idle_expires_at,absolute_expires_at) VALUES($1,$2,1,$3,$4,'test',now(),now()+interval '30 minutes',now()+interval '8 hours')",
    [token, admin, csrf, Buffer.from('test')],
  );
  await db.exec(
    "INSERT INTO v2.static_media_allowlist(path,source_reference) VALUES('/images/workshop.jpg','fixture'),('/images/gallery.jpg','fixture'); INSERT INTO v2.media_storage_config(singleton,bucket_name,enabled) VALUES(1,'v2-media',true)",
  );
}, 30000);
afterAll(async () => {
  await db?.close();
});

it('stores service gallery in independent working draft and immutable publication; rejects stale saves and unsafe galleries', async () => {
  const draft = {
    title: 'Gallery',
    slug: 'gallery-service',
    summary: 'Summary',
    description: 'Description',
    category: 'Service',
    image: '/images/workshop.jpg',
    scope: [],
    sections: [],
    faqs: [],
    gallery: [photo],
  };
  const [created] = await operation('create_content', [token, csrf, 'service', draft]);
  expect(created.draft).toMatchObject({ gallery: [photo] });
  const [pub] = await operation('publish_content', [token, csrf, created.id, 1]);
  expect(pub.published).toMatchObject({ gallery: [photo] });
  await operation('save_content', [token, csrf, created.id, 2, { ...draft, gallery: [] }]);
  expect(
    (await operation('read_public_content', ['service'], 'v2_public_runtime'))[0].gallery,
  ).toEqual([photo]);
  await expect(operation('save_content', [token, csrf, created.id, 2, draft])).rejects.toThrow(
    'VERSION_CONFLICT',
  );
  await operation('publish_content', [token, csrf, created.id, 3]);
  expect(
    (await operation('read_public_content', ['service'], 'v2_public_runtime'))[0].gallery,
  ).toEqual([]);
  await expect(
    operation('create_content', [
      token,
      csrf,
      'service',
      { ...draft, slug: 'invalid', gallery: [photo, photo] },
    ]),
  ).rejects.toThrow('INVALID_DRAFT');
  await db.exec('SET ROLE v2_public_runtime');
  await expect(db.query('SELECT gallery FROM v2.content_drafts')).rejects.toThrow();
  await db.exec('RESET ROLE');
});

it('retains legacy absence and blocks publishing an unready gallery reference', async () => {
  const base = initialArticles()[0].draft;
  const [legacy] = await operation('create_article', [
    token,
    csrf,
    { ...base, slug: 'legacy-gallery' },
  ]);
  expect(legacy.draft).not.toHaveProperty('gallery');
  const [row] = await operation('create_article', [
    token,
    csrf,
    { ...base, slug: 'missing-gallery', gallery: [{ ...photo, src: '/images/missing.jpg' }] },
  ]);
  await expect(
    operation('mutate_article', [token, csrf, row.id, 1, 'publish', null]),
  ).rejects.toThrow('MEDIA_UNAVAILABLE');
});

it('publishes article gallery independently and hides old gallery references after republish or hide', async () => {
  const mediaId = randomUUID();
  // Fixture assets only; no network/provider writes.
  await db.query(
    "INSERT INTO v2.media_assets(id,created_by_admin_id,bucket_name,object_key,source_mime,state,source_bytes,source_width,source_height,normalized_bytes,normalized_width,normalized_height,normalized_sha256,validated_at,upload_expires_at) SELECT $1::uuid,id,'v2-media','v2/'||$1::text||'.webp','image/webp','ready',100,10,10,100,10,10,decode(repeat('aa',32),'hex'),now(),now()+interval '1 hour' FROM v2.designated_admin LIMIT 1",
    [mediaId],
  );
  const gallery = [{ ...photo, src: `/api/media/${mediaId}` }];
  const draft = {
    ...initialArticles()[0].draft,
    image: '/images/workshop.jpg',
    slug: 'article-gallery',
    gallery,
  };
  const [row] = await operation('create_article', [token, csrf, draft]);
  expect((await operation('article_public_media', [mediaId], 'v2_public_runtime'))[0]).toBe(false);
  await operation('mutate_article', [token, csrf, row.id, 1, 'publish', null]);
  expect((await operation('article_public_media', [mediaId], 'v2_public_runtime'))[0]).toBe(true);
  await operation('mutate_article', [token, csrf, row.id, 2, 'save', { ...draft, gallery: [] }]);
  expect((await operation('article_public_media', [mediaId], 'v2_public_runtime'))[0]).toBe(true);
  await operation('mutate_article', [token, csrf, row.id, 3, 'publish', null]);
  expect((await operation('article_public_media', [mediaId], 'v2_public_runtime'))[0]).toBe(false);
});

it('serves service gallery assets only through the active visible publication', async () => {
  const media = (await db.query<{ id: string }>('SELECT id FROM v2.media_assets LIMIT 1')).rows[0];
  expect(media).toBeTruthy();
  const draft = {
    title: 'Media gallery',
    slug: 'service-media-gallery',
    summary: 'Summary',
    description: 'Description',
    category: 'Service',
    image: '/images/workshop.jpg',
    scope: [],
    sections: [],
    faqs: [],
    gallery: [{ ...photo, src: `/api/media/${media.id}` }],
  };
  const [created] = await operation('create_content', [token, csrf, 'service', draft]);
  expect((await operation('media_is_public', [media.id], 'v2_public_runtime'))[0]).toBe(false);
  await operation('publish_content', [token, csrf, created.id, 1]);
  expect((await operation('media_is_public', [media.id], 'v2_public_runtime'))[0]).toBe(true);
  await operation('save_content', [token, csrf, created.id, 2, { ...draft, gallery: [] }]);
  expect((await operation('media_is_public', [media.id], 'v2_public_runtime'))[0]).toBe(true);
  await operation('transition_content', [token, csrf, created.id, 3, 'hide']);
  expect((await operation('media_is_public', [media.id], 'v2_public_runtime'))[0]).toBe(false);
});

it('recovers operation definitions while retaining gallery data, history and assets', async () => {
  const before = await db.query(
    'SELECT content_id,revision,gallery FROM v2.publication_revisions ORDER BY content_id,revision',
  );
  const assets = (await db.query('SELECT id FROM v2.media_assets ORDER BY id')).rows;
  const recovery = await readFile('supabase/drafts/v2-gallery-recovery.sql', 'utf8');
  await db.exec(recovery.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
  expect(
    (
      await db.query(
        'SELECT content_id,revision,gallery FROM v2.publication_revisions ORDER BY content_id,revision',
      )
    ).rows,
  ).toEqual(before.rows);
  expect((await db.query('SELECT id FROM v2.media_assets ORDER BY id')).rows).toEqual(assets);
  expect(
    (await operation('read_public_content', ['service'], 'v2_public_runtime'))[0],
  ).not.toHaveProperty('gallery');
  expect(
    (
      await db.query<{ allowed: boolean }>(
        "SELECT has_schema_privilege('v2_operation_owner','v2','CREATE') AS allowed",
      )
    ).rows[0].allowed,
  ).toBe(false);
});
