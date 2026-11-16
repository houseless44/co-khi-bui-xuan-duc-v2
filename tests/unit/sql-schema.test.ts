import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const projectId = '00000000-0000-4000-8000-000000000002';
const requestId = '00000000-0000-4000-8000-000000000003';
const sections = [{ heading: 'Phạm vi công việc', body: 'Khảo sát yêu cầu trước khi đề xuất.' }];
const faqs = [{ question: 'Có tự động báo giá không?', answer: 'Không, cần trao đổi trực tiếp.' }];

describe('isolated SQL draft on disposable local PostgreSQL WASM', () => {
  let db: PGlite;
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TABLE public.v1_sentinel (value text NOT NULL);
      INSERT INTO public.v1_sentinel VALUES ('unchanged');`);
    const draft = await readFile('supabase/drafts/v2-isolated-schema.sql', 'utf8');
    // First execute the exact guarded artifact: it must leave no V2 schema behind.
    await db.exec(draft);
    const absent = await db.query("SELECT 1 FROM pg_namespace WHERE nspname = 'v2'");
    expect(absent.rows).toEqual([]);
    // Only this in-memory test removes the final rollback to inspect constraints.
    expect(draft.trimEnd().endsWith('ROLLBACK;')).toBe(true);
    await db.exec(draft.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
  }, 30_000);
  afterAll(async () => {
    await db?.close();
  });

  async function publishService() {
    const contentId = randomUUID();
    const slug = `service-${contentId}`;
    await db.query('INSERT INTO v2.content_items(id,kind) VALUES ($1,\'service\')', [contentId]);
    await db.query('INSERT INTO v2.content_slug_claims VALUES ($1,$2)', [slug,contentId]);
    await db.query(
      `INSERT INTO v2.content_drafts
       (content_id,title,slug,summary,description,category,image_static_path,sections,faqs)
       VALUES ($1,'Hàn sắt',$2,'Tư vấn công việc','Nội dung chuyên môn','Hàn',
       '/images/workshop.jpg',$3::jsonb,$4::jsonb)`,
      [contentId, slug, JSON.stringify(sections), JSON.stringify(faqs)],
    );
    await db.exec(`BEGIN;
      INSERT INTO v2.publication_revisions(content_id,revision,kind,title,slug,summary,
        description,category,image_static_path,scope,sections,faqs)
      SELECT content_id,1,'service',title,slug,summary,description,category,image_static_path,
        scope,sections,faqs FROM v2.content_drafts WHERE content_id='${contentId}';
      UPDATE v2.content_items SET current_revision=1,last_revision=1,visibility='published'
        WHERE id='${contentId}'; COMMIT;`);
    return contentId;
  }

  it('keeps V1 sentinel intact and all V2 tables forced RLS with no browser grants', async () => {
    expect((await db.query('SELECT value FROM public.v1_sentinel')).rows).toEqual([
      { value: 'unchanged' },
    ]);
    const tables = await db.query<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      `SELECT relrowsecurity, relforcerowsecurity FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname='v2' AND c.relkind='r'`,
    );
    expect(tables.rows).toHaveLength(13);
    expect(tables.rows.every((row) => row.relrowsecurity && row.relforcerowsecurity)).toBe(true);
    const grants = await db.query(`SELECT grantee FROM information_schema.role_table_grants
      WHERE table_schema='v2' AND grantee IN ('anon','authenticated','service_role','PUBLIC')`);
    expect(grants.rows).toEqual([]);
    for (const role of ['anon', 'authenticated', 'service_role']) {
      const privilege = await db.query<{ allowed: boolean }>(
        `SELECT has_function_privilege($1,
          'v2.valid_editorial(jsonb,text,integer,text,integer)', 'EXECUTE') AS allowed`,
        [role],
      );
      expect(privilege.rows).toEqual([{ allowed: false }]);
      // Role names are fixed test literals; no user input enters SET ROLE.
      await db.exec(`SET ROLE ${role}`);
      try {
        await expect(db.query('SELECT * FROM v2.contact_requests')).rejects.toMatchObject({
          code: '42501',
        });
      } finally {
        await db.exec('RESET ROLE');
      }
    }
  });

  it('round-trips structured editorial data while the working copy stays independent', async () => {
    const contentId = await publishService();
    await db.query('UPDATE v2.content_drafts SET sections=$1::jsonb WHERE content_id=$2', [
      JSON.stringify([{ heading: 'Bản nháp mới', body: 'Chưa công bố.' }]),
      contentId,
    ]);
    expect(
      (await db.query('SELECT sections,faqs FROM v2.publication_revisions WHERE content_id=$1', [contentId]))
        .rows,
    ).toEqual([{ sections, faqs }]);
    expect((await db.query('SELECT sections FROM v2.content_drafts WHERE content_id=$1', [contentId])).rows)
      .not.toEqual([{ sections }]);
  });

  it('rejects malformed, oversized and unapproved structured fields', async () => {
    const contentId = await publishService();
    const invalidSections = [
      {},
      null,
      [4],
      [[]],
      [{ heading: ['Title'], body: 'Text' }],
      Array.from({ length: 7 }, () => sections[0]),
      [{ heading: '', body: 'Text' }],
      [{ heading: ' '.repeat(5), body: 'Text' }],
      [{ heading: 'a'.repeat(121), body: 'Text' }],
      [{ heading: 'Title', body: 'a'.repeat(1201) }],
      [{ heading: 'Title', body: 4 }],
      [{ heading: 'Title', body: 'Text', injected: true }],
    ];
    for (const value of invalidSections) {
      await expect(
        db.query('UPDATE v2.content_drafts SET sections=$1::jsonb WHERE content_id=$2', [
          JSON.stringify(value), contentId,
        ]),
      ).rejects.toMatchObject({ code: '23514' });
    }
    for (const value of [
      [{ question: 'a'.repeat(201), answer: 'Text' }],
      [{ question: 'Title', answer: 'a'.repeat(901) }],
      [{ question: 'Title' }],
      [{ question: 'Title', answer: null }],
      [{ question: 'Title', answer: 'Text', source: 'unexpected' }],
    ]) {
      await expect(
        db.query('UPDATE v2.publication_revisions SET faqs=$1::jsonb WHERE content_id=$2', [
          JSON.stringify(value), contentId,
        ]),
      ).rejects.toMatchObject({ code: '23514' });
    }
  });

  it('rolls back a failed publication pointer and prevents orphaned idempotency commits', async () => {
    const contentId = await publishService();
    await db.exec('BEGIN');
    await db.exec(`UPDATE v2.content_items SET last_revision=2,current_revision=2 WHERE id='${contentId}'`);
    await expect(db.exec('COMMIT')).rejects.toMatchObject({ code: '23503' });
    expect((await db.query('SELECT current_revision,last_revision FROM v2.content_items WHERE id=$1', [contentId])).rows)
      .toEqual([{ current_revision: 1, last_revision: 1 }]);
    await db.exec('BEGIN');
    await db.query(`INSERT INTO v2.contact_idempotency
      (key_digest,payload_fingerprint,canonical_version,fingerprint_key_version,request_id)
      VALUES (decode(repeat('ab',32),'hex'),decode(repeat('cd',32),'hex'),'v1','key-v1',$1)`, [requestId]);
    await expect(db.exec('COMMIT')).rejects.toMatchObject({ code: '23503' });
    expect((await db.query('SELECT * FROM v2.contact_idempotency')).rows).toEqual([]);
  });

  it('requires contact snapshots to reference a service revision rather than a project', async () => {
    await db.exec(`INSERT INTO v2.content_items(id,kind,last_revision) VALUES ('${projectId}','project',1);
      INSERT INTO v2.publication_revisions(content_id,revision,kind,title,slug,summary,description,
        category,image_static_path) VALUES ('${projectId}',1,'project','Mẫu','mau','Mô tả','Minh họa',
        'Cổng','/images/workshop.jpg');`);
    await expect(db.query(`INSERT INTO v2.contact_requests
      (id,receipt,name,phone_e164,description,service_id,service_revision,service_title,service_slug,service_summary)
      VALUES ($1,$1,'Người thử','+84912345678','Cần tư vấn',$2,1,'Mẫu','mau','Mô tả')`,
      [requestId, projectId])).rejects.toMatchObject({ code: '23503' });
    expect((await db.query('SELECT * FROM v2.contact_requests')).rows).toEqual([]);
  });
});
