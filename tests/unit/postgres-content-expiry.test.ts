import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';

let db: PGlite;
const token = Buffer.alloc(32, 82);
const csrf = Buffer.alloc(32, 83);
const targetTables = [
  'content_items',
  'content_drafts',
  'publication_revisions',
  'contact_requests',
] as const;
type TargetTable = (typeof targetTables)[number];
const draft = (slug = `expiry-${randomUUID()}`) => ({
  title: 'Dịch vụ thử nghiệm',
  slug,
  summary: 'Mô tả minh họa',
  description: 'Nội dung cho kiểm thử rollback.',
  category: 'Cơ khí',
  image: '/images/workshop.jpg',
  scope: [],
  sections: [],
  faqs: [],
});

beforeAll(async () => {
  db = new PGlite();
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
  for (const path of [
    'supabase/drafts/v2-isolated-schema.sql',
    'supabase/drafts/v2-authority-contract.sql',
    'supabase/drafts/v2-content-operations.sql',
  ]) {
    await db.exec((await readFile(path, 'utf8')).replace(/ROLLBACK;\s*$/, 'COMMIT;'));
  }
  const admin = randomUUID();
  await db.query(
    "INSERT INTO v2.designated_admin(id,provider,provider_subject,active) VALUES($1,'fake','expiry-test-admin',true)",
    [admin],
  );
  await db.query(
    `INSERT INTO v2.server_sessions(token_digest,admin_id,admin_epoch,csrf_digest,secret_envelope,key_version,created_at,last_seen_at,idle_expires_at,absolute_expires_at)
    VALUES($1,$2,1,$3,decode('aa','hex'),'expiry-test',clock_timestamp()-interval '6 minutes',clock_timestamp()-interval '5 minutes',clock_timestamp()+interval '20 minutes',clock_timestamp()+interval '1 hour')`,
    [token, admin, csrf],
  );
  await db.query(
    "INSERT INTO v2.static_media_allowlist(path,source_reference) VALUES('/images/workshop.jpg','synthetic local expiry test')",
  );
  // Test-only fault injection. This privileged trigger is not part of any migration.
  // It changes only this suite's synthetic session after the initial permission check.
  await db.exec(`CREATE FUNCTION public.expire_session_after_write() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fixture$
    BEGIN
      UPDATE v2.server_sessions SET idle_expires_at=clock_timestamp()+interval '20 milliseconds'
      WHERE token_digest=decode('${token.toString('hex')}','hex');
      PERFORM pg_sleep(0.08);
      RETURN NEW;
    END $fixture$;`);
}, 30_000);
afterAll(async () => {
  await db?.close();
});
beforeEach(async () => {
  for (const table of targetTables)
    await db.exec(`DROP TRIGGER IF EXISTS expire_during_write ON v2.${table}`);
  await db.query(
    "UPDATE v2.server_sessions SET idle_expires_at=clock_timestamp()+interval '20 minutes' WHERE token_digest=$1",
    [token],
  );
});

async function call(name: string, args: unknown[]) {
  if (
    ![
      'create_content',
      'save_content',
      'publish_content',
      'transition_content',
      'update_contact_status',
    ].includes(name)
  )
    throw new Error('Fixture operation invalid');
  await db.exec('SET SESSION AUTHORIZATION v2_admin_runtime');
  try {
    return (
      await db.query<{ value: Record<string, unknown> }>(
        `SELECT v2.${name}(${args.map((_, index) => `$${index + 1}`).join(',')}) AS value`,
        args,
      )
    ).rows[0].value;
  } finally {
    await db.exec('SET SESSION AUTHORIZATION postgres');
  }
}

async function snapshot() {
  const result: Record<string, unknown> = {};
  for (const table of [
    'content_items',
    'content_drafts',
    'content_slug_claims',
    'publication_revisions',
    'contact_requests',
    'server_sessions',
  ]) {
    result[table] = (
      await db.query<{ value: unknown }>(
        `SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),'[]'::jsonb) AS value FROM v2.${table} t`,
      )
    ).rows[0].value;
  }
  return result;
}

async function expiresBeforeReturn(
  table: TargetTable,
  event: 'INSERT' | 'UPDATE',
  action: () => Promise<unknown>,
) {
  const before = await snapshot();
  await db.exec(
    `CREATE TRIGGER expire_during_write AFTER ${event} ON v2.${table} FOR EACH ROW EXECUTE FUNCTION public.expire_session_after_write()`,
  );
  await expect(action()).rejects.toMatchObject({ code: '28000' });
  expect(await snapshot()).toEqual(before);
}

it('rolls back create identity, draft and slug claim when permission expires after its write', async () => {
  await expiresBeforeReturn('content_items', 'INSERT', () =>
    call('create_content', [token, csrf, 'service', draft()]),
  );
});

it('rolls back draft save, new slug claim and version when permission expires during the write', async () => {
  const item = await call('create_content', [token, csrf, 'service', draft()]);
  await expiresBeforeReturn('content_drafts', 'UPDATE', () =>
    call('save_content', [token, csrf, item.id, 1, draft()]),
  );
});

it('rolls back publication, pointer and counters when permission expires after inserting a revision', async () => {
  const item = await call('create_content', [token, csrf, 'service', draft()]);
  await expiresBeforeReturn('publication_revisions', 'INSERT', () =>
    call('publish_content', [token, csrf, item.id, 1]),
  );
});

for (const action of ['hide', 'trash', 'restore'] as const) {
  it(`rolls back ${action} and counters when permission expires before returning`, async () => {
    const item = await call('create_content', [token, csrf, 'service', draft()]);
    await call('publish_content', [token, csrf, item.id, 1]);
    let version = 2;
    if (action === 'restore') {
      await call('transition_content', [token, csrf, item.id, version, 'trash']);
      version++;
    }
    await expiresBeforeReturn('content_items', 'UPDATE', () =>
      call('transition_content', [token, csrf, item.id, version, action]),
    );
  });
}

it('rolls back contact status and version when permission expires during its update', async () => {
  const item = await call('create_content', [token, csrf, 'service', draft()]);
  await call('publish_content', [token, csrf, item.id, 1]);
  const id = randomUUID();
  await db.query(
    `INSERT INTO v2.contact_requests(id,receipt,name,phone_e164,description,service_id,service_revision,service_title,service_slug,service_summary)
    SELECT $1,$2,'Người thử tổng hợp','+84912345678','Dữ liệu thử',content_id,revision,title,slug,summary FROM v2.publication_revisions WHERE content_id=$3 AND revision=1`,
    [id, randomUUID(), item.id],
  );
  await expiresBeforeReturn('contact_requests', 'UPDATE', () =>
    call('update_contact_status', [token, csrf, id, 1, 'contacted']),
  );
});
