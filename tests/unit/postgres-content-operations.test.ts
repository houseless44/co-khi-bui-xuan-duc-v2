import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';

let db: PGlite;
const token = Buffer.alloc(32, 5);
const csrf = Buffer.alloc(32, 6);
const draft = (slug: string) => ({
  title: 'Hàn sắt',
  slug,
  summary: 'Tư vấn dịch vụ',
  description: 'Khảo sát yêu cầu trước khi thi công.',
  category: 'Cơ khí',
  image: '/images/workshop.jpg',
  scope: [],
  sections: [],
  faqs: [],
});
async function call(name: string, args: unknown[]) {
  // Closed test operation names only, never user SQL.
  if (
    ![
      'create_content',
      'save_content',
      'admin_content',
      'publish_content',
      'transition_content',
      'list_contents',
      'list_contacts',
      'contact_detail',
      'update_contact_status',
    ].includes(name)
  )
    throw new Error('Test operation denied');
  await db.exec('SET ROLE v2_admin_runtime');
  try {
    return (
      await db.query<{ result: Record<string, unknown> }>(
        `SELECT v2.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) AS result`,
        args,
      )
    ).rows[0].result;
  } finally {
    await db.exec('RESET ROLE');
  }
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    "CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role; CREATE TABLE public.v1_sentinel(value text); INSERT INTO public.v1_sentinel VALUES ('unchanged');",
  );
  for (const path of [
    'supabase/drafts/v2-isolated-schema.sql',
    'supabase/drafts/v2-authority-contract.sql',
    'supabase/drafts/v2-content-operations.sql',
  ]) {
    const sql = await readFile(path, 'utf8');
    expect(sql.trimEnd().endsWith('ROLLBACK;')).toBe(true);
    await db.exec(sql.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
  }
  const admin = randomUUID();
  await db.query(
    "INSERT INTO v2.designated_admin(id,provider,provider_subject,active) VALUES ($1,'fake','verified-subject',true)",
    [admin],
  );
  await db.query(
    `INSERT INTO v2.server_sessions(token_digest,admin_id,admin_epoch,csrf_digest,secret_envelope,key_version,last_seen_at,idle_expires_at,absolute_expires_at)
    VALUES ($1,$2,1,$3,$4,'test',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP+interval '30 minutes',CURRENT_TIMESTAMP+interval '8 hours')`,
    [token, admin, csrf, Buffer.from('test')],
  );
}, 30000);
afterAll(async () => {
  await db?.close();
});
it('creates Draft and saves atomically while rejecting stale version and slug ownership conflicts', async () => {
  const first = await call('create_content', [token, csrf, 'service', draft('first-service')]);
  expect(first).toMatchObject({
    kind: 'service',
    version: 1,
    visibility: 'draft',
    published: null,
  });
  const second = await call('create_content', [token, csrf, 'project', draft('second-project')]);
  const saved = await call('save_content', [token, csrf, first.id, 1, draft('new-service-slug')]);
  expect(saved).toMatchObject({ version: 2, draft: { slug: 'new-service-slug' } });
  await expect(call('save_content', [token, csrf, first.id, 1, draft('stale')])).rejects.toThrow();
  await expect(
    call('save_content', [token, csrf, first.id, 2, draft('second-project')]),
  ).rejects.toThrow();
  expect(await call('admin_content', [token, first.id])).toMatchObject({
    version: 2,
    draft: { slug: 'new-service-slug' },
  });
  // A released draft slug may be reused; active publication slug will be tested separately.
  expect(
    await call('save_content', [token, csrf, second.id, 1, draft('first-service')]),
  ).toMatchObject({ version: 2 });
});
it('denies forged CSRF, inactive epoch, direct table access and anonymous operation calls', async () => {
  await expect(
    call('create_content', [token, Buffer.alloc(32, 9), 'service', draft('denied')]),
  ).rejects.toThrow();
  await expect(call('create_content', [token, null, 'service', draft('denied')])).rejects.toThrow();
  await db.exec('SET ROLE v2_admin_runtime');
  await expect(db.query('SELECT * FROM v2.server_sessions')).rejects.toThrow();
  await expect(db.query("UPDATE v2.content_items SET visibility='hidden'")).rejects.toThrow();
  await db.exec('RESET ROLE; SET ROLE anon');
  await expect(
    db.query("SELECT v2.create_content($1,$2,'service',$3)", [token, csrf, draft('anon')]),
  ).rejects.toThrow();
  await db.exec('RESET ROLE');
  expect((await db.query('SELECT value FROM public.v1_sentinel')).rows).toEqual([
    { value: 'unchanged' },
  ]);
});
it('rejects unknown draft keys and invalid scope/media without partial identity/claim writes', async () => {
  const count = (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM v2.content_items'))
    .rows[0].n;
  await expect(
    call('create_content', [token, csrf, 'service', { ...draft('invalid'), scope: [' '] }]),
  ).rejects.toThrow();
  await expect(
    call('create_content', [token, csrf, 'service', { ...draft('invalid'), extra: 'not allowed' }]),
  ).rejects.toThrow();
  await expect(
    call('create_content', [
      token,
      csrf,
      'service',
      { ...draft('invalid'), image: 'https://example.test/a.jpg' },
    ]),
  ).rejects.toThrow();
  expect(
    (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM v2.content_items')).rows[0].n,
  ).toBe(count);
});
it('retains active publication slug while editing, releases it after republish/restore, and preserves contact snapshots', async () => {
  await db.query(
    "INSERT INTO v2.static_media_allowlist(path,source_reference) VALUES('/images/workshop.jpg','local synthetic licensed-fixture test')",
  );
  const original = await call('create_content', [token, csrf, 'service', draft('published-slug')]);
  await call('publish_content', [token, csrf, original.id, 1]);
  const edited = await call('save_content', [
    token,
    csrf,
    original.id,
    2,
    { ...draft('replacement-slug'), title: 'Bản sửa' },
  ]);
  expect(edited).toMatchObject({
    version: 3,
    published: { slug: 'published-slug', title: 'Hàn sắt' },
    draft: { slug: 'replacement-slug' },
  });
  await expect(
    call('create_content', [token, csrf, 'project', draft('published-slug')]),
  ).rejects.toThrow();
  const contact = randomUUID();
  await db.query(
    `INSERT INTO v2.contact_requests(id,receipt,name,phone_e164,description,service_id,service_revision,service_title,service_slug,service_summary)
    VALUES($1,$2,'Người thử','+84912345678','Yêu cầu cũ',$3,1,'Hàn sắt','published-slug','Tư vấn dịch vụ')`,
    [contact, randomUUID(), original.id],
  );
  await call('publish_content', [token, csrf, original.id, 3]);
  expect(
    await call('create_content', [token, csrf, 'project', draft('published-slug')]),
  ).toMatchObject({ version: 1 });
  await call('transition_content', [token, csrf, original.id, 4, 'trash']);
  expect(await call('transition_content', [token, csrf, original.id, 5, 'restore'])).toMatchObject({
    version: 6,
    visibility: 'draft',
    published: null,
  });
  const updated = await call('update_contact_status', [token, csrf, contact, 1, 'contacted']);
  expect(updated).toMatchObject({
    version: 2,
    status: 'contacted',
    serviceSnapshot: { title: 'Hàn sắt', slug: 'published-slug', revision: 1 },
  });
  await expect(
    call('update_contact_status', [token, csrf, contact, 1, 'completed']),
  ).rejects.toThrow();
  expect(await call('list_contacts', [token, 'contacted', 10, 0])).toMatchObject({
    total: 1,
    items: [{ id: contact }],
  });
  expect(await call('contact_detail', [token, contact])).toMatchObject({
    description: 'Yêu cầu cũ',
  });
});
it('public submit returns only a receipt and replays after hide without read access to contacts', async () => {
  const service = await call('create_content', [
    token,
    csrf,
    'service',
    draft('public-submit-service'),
  ]);
  await call('publish_content', [token, csrf, service.id, 1]);
  const value = {
    name: 'Người thử',
    phone: '+84912345678',
    serviceId: service.id,
    serviceRevision: 1,
    description: 'Cần trao đổi',
    location: '',
    timeframe: '',
  };
  const key = Buffer.alloc(32, 11);
  const fingerprint = Buffer.alloc(32, 12);
  async function submit() {
    await db.exec('SET ROLE v2_public_runtime');
    try {
      return (
        await db.query<{ result: Record<string, unknown> }>(
          'SELECT v2.submit_contact($1,$2,$3,$4) AS result',
          [value, key, fingerprint, 'test-v1'],
        )
      ).rows[0].result;
    } finally {
      await db.exec('RESET ROLE');
    }
  }
  const receipt = await submit();
  expect(Object.keys(receipt).sort()).toEqual(['createdAt', 'receipt']);
  await call('transition_content', [token, csrf, service.id, 2, 'hide']);
  expect(await submit()).toEqual(receipt);
  await db.exec('SET ROLE v2_public_runtime');
  await expect(db.query('SELECT * FROM v2.contact_requests')).rejects.toThrow();
  await expect(
    db.query('SELECT v2.contact_detail($1,$2)', [token, randomUUID()]),
  ).rejects.toThrow();
  await db.exec('RESET ROLE');
});
