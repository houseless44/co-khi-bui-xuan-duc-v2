import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import sharp from 'sharp';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { finalizeMediaOperation, verifyMediaUpload } from '../../src/lib/media-finalize';
import { normalizeImage } from '../../src/lib/media';
import type { TransactionClient } from '../../src/lib/postgres-transactions';

let db: PGlite;
const admin = randomUUID();
const token = Buffer.alloc(32, 71);
const csrf = Buffer.alloc(32, 72);
type Initiated = {
  id: string;
  bucket: string;
  objectKey: string;
  version: number;
  uploadExpiresAt: string;
};

async function asRole<T>(role: string, run: () => Promise<T>): Promise<T> {
  if (
    ![
      'v2_admin_runtime',
      'v2_public_runtime',
      'v2_session_runtime',
      'anon',
      'authenticated',
      'service_role',
    ].includes(role)
  )
    throw new Error('Fixture role invalid');
  await db.exec(`SET SESSION AUTHORIZATION ${role}`);
  try {
    return await run();
  } finally {
    await db.exec('SET SESSION AUTHORIZATION postgres');
  }
}
async function initiate(mime = 'image/png'): Promise<Initiated> {
  return asRole(
    'v2_admin_runtime',
    async () =>
      (
        await db.query<{ value: Initiated }>('SELECT v2.init_media($1,$2,$3) AS value', [
          token,
          csrf,
          mime,
        ])
      ).rows[0].value,
  );
}
function facts(item: Initiated) {
  return {
    id: item.id,
    version: item.version,
    bucket: item.bucket,
    objectKey: item.objectKey,
    sourceMime: 'image/png',
    sourceBytes: 80,
    sourceWidth: 8,
    sourceHeight: 6,
    normalizedBytes: 40,
    normalizedWidth: 8,
    normalizedHeight: 6,
    sha256: 'a'.repeat(64),
  };
}
async function finalize(item: Initiated, changes: Record<string, unknown> = {}) {
  return asRole('v2_admin_runtime', async () =>
    db.query('SELECT v2.finalize_media($1,$2,$3::jsonb) AS value', [
      token,
      csrf,
      JSON.stringify({ ...facts(item), ...changes }),
    ]),
  );
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    "CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;CREATE TABLE public.v1_media_sentinel(value text);INSERT INTO public.v1_media_sentinel VALUES ('unchanged');",
  );
  for (const path of [
    'supabase/drafts/v2-isolated-schema.sql',
    'supabase/drafts/v2-authority-contract.sql',
  ]) {
    await db.exec((await readFile(path, 'utf8')).replace(/ROLLBACK;\s*$/, 'COMMIT;'));
  }
  const sql = await readFile('supabase/drafts/v2-media-operations.sql', 'utf8');
  expect(sql.trimEnd().endsWith('ROLLBACK;')).toBe(true);
  await db.exec(sql);
  expect(
    (
      await db.query(
        "SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='v2' AND c.relname='media_storage_config'",
      )
    ).rows,
  ).toEqual([]);
  await db.exec(sql.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
  await db.query(
    "INSERT INTO v2.designated_admin(id,provider,provider_subject,active) VALUES ($1,'fake','verified-media-admin',true)",
    [admin],
  );
  await db.query(
    `INSERT INTO v2.server_sessions(token_digest,admin_id,admin_epoch,csrf_digest,secret_envelope,key_version,last_seen_at,idle_expires_at,absolute_expires_at)
    VALUES ($1,$2,1,$3,$4,'local-test',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP+interval '30 minutes',CURRENT_TIMESTAMP+interval '8 hours')`,
    [token, admin, csrf, Buffer.from('local-test')],
  );
}, 30_000);
afterAll(async () => {
  await db?.close();
});

it('fails closed until a provisioning-only private bucket configuration is enabled', async () => {
  await expect(initiate()).rejects.toMatchObject({ code: '55000' });
  await db.query('INSERT INTO v2.media_storage_config(singleton) VALUES (1)');
  await expect(initiate()).rejects.toMatchObject({ code: '55000' });
  await db.exec("UPDATE v2.media_storage_config SET enabled=true,bucket_name='v2-media'");
  const item = await initiate();
  expect(item).toMatchObject({ bucket: 'v2-media', objectKey: `v2/${item.id}.webp`, version: 1 });
  expect(new Date(item.uploadExpiresAt).getTime() - Date.now()).toBeGreaterThan(10 * 60_000);
  for (const role of [
    'v2_admin_runtime',
    'v2_public_runtime',
    'v2_session_runtime',
    'anon',
    'authenticated',
    'service_role',
  ]) {
    await asRole(role, async () => {
      await expect(db.query('SELECT * FROM v2.media_storage_config')).rejects.toMatchObject({
        code: '42501',
      });
      await expect(
        db.exec('UPDATE v2.media_storage_config SET enabled=true'),
      ).rejects.toMatchObject({ code: '42501' });
      await expect(db.query('SELECT * FROM v2.media_assets')).rejects.toMatchObject({
        code: '42501',
      });
    });
  }
});

it('rejects null/wrong digest, missing CSRF and inactive/revoked authority before mutations', async () => {
  for (const pair of [
    [null, csrf],
    [token, null],
    [token, Buffer.alloc(32)],
    [Buffer.alloc(31), csrf],
  ]) {
    await asRole('v2_admin_runtime', async () => {
      await expect(
        db.query('SELECT v2.init_media($1,$2,$3)', [...pair, 'image/png']),
      ).rejects.toMatchObject({ code: '28000' });
      await expect(
        db.query('SELECT v2.finalize_media($1,$2,$3)', [...pair, '{}']),
      ).rejects.toMatchObject({ code: '28000' });
    });
  }
  await db.exec('UPDATE v2.designated_admin SET active=false');
  await expect(initiate()).rejects.toMatchObject({ code: '28000' });
  await db.exec('UPDATE v2.designated_admin SET active=true');
  await db.exec('UPDATE v2.server_sessions SET revoked_at=clock_timestamp()');
  await expect(initiate()).rejects.toMatchObject({ code: '28000' });
  await db.exec('UPDATE v2.server_sessions SET revoked_at=NULL');
});

it('permits only the operation path and atomically writes verified metadata', async () => {
  const item = await initiate();
  expect((await finalize(item)).rows[0]).toEqual({ value: { id: item.id, version: 2 } });
  await expect(finalize(item)).rejects.toMatchObject({ code: '40001' });
  const rows = (
    await db.query(
      'SELECT state,version,normalized_bytes,octet_length(normalized_sha256) AS hash_size FROM v2.media_assets WHERE id=$1',
      [item.id],
    )
  ).rows;
  expect(rows).toEqual([{ state: 'ready', version: 2, normalized_bytes: 40, hash_size: 32 }]);
  await asRole('v2_admin_runtime', async () => {
    await expect(db.exec("UPDATE v2.media_assets SET state='ready'")).rejects.toMatchObject({
      code: '42501',
    });
  });
  for (const role of [
    'v2_public_runtime',
    'v2_session_runtime',
    'anon',
    'authenticated',
    'service_role',
  ]) {
    await asRole(role, async () => {
      await expect(
        db.query('SELECT v2.init_media($1,$2,$3)', [token, csrf, 'image/png']),
      ).rejects.toMatchObject({ code: '42501' });
      await expect(
        db.query('SELECT v2.finalize_media($1,$2,$3::jsonb)', [
          token,
          csrf,
          JSON.stringify(facts(item)),
        ]),
      ).rejects.toMatchObject({ code: '42501' });
    });
  }
});

it('rejects invalid shapes, dimensions, digest, object identity and oversize metadata', async () => {
  await expect(initiate('image/svg+xml')).rejects.toMatchObject({ code: '22023' });
  for (const changes of [
    { extra: true },
    { normalizedBytes: 2097153 },
    { sourceWidth: 8193 },
    { sourceHeight: 0 },
    { sourceWidth: 8192, sourceHeight: 8192 },
    { sha256: 'bad' },
    { version: 1.5 },
  ]) {
    const item = await initiate();
    await expect(finalize(item, changes)).rejects.toMatchObject({ code: '22023' });
    expect(
      (await db.query('SELECT state FROM v2.media_assets WHERE id=$1', [item.id])).rows[0],
    ).toEqual({ state: 'initiated' });
  }
  for (const changes of [
    { bucket: 'other-bucket' },
    { objectKey: 'v2/other.webp' },
    { sourceMime: 'image/jpeg' },
    { version: 3 },
  ]) {
    const item = await initiate();
    await expect(finalize(item, changes)).rejects.toMatchObject({ code: '40001' });
  }
});

it('rejects expired reservations and a changed or disabled bucket configuration', async () => {
  const expired = await initiate();
  await db.query(
    "UPDATE v2.media_assets SET created_at=clock_timestamp()-interval '2 hours',upload_expires_at=clock_timestamp()-interval '1 hour' WHERE id=$1",
    [expired.id],
  );
  await expect(finalize(expired)).rejects.toMatchObject({ code: '40001' });
  const item = await initiate();
  await db.exec('UPDATE v2.media_storage_config SET enabled=false');
  await expect(finalize(item)).rejects.toMatchObject({ code: '55000' });
  await db.exec('UPDATE v2.media_storage_config SET enabled=true');
});

it('exposes only a public eligibility boolean for the current publication', async () => {
  const item = await initiate();
  await finalize(item);
  const contentId = randomUUID();
  const slug = `m-${contentId}`;
  const eligible = () =>
    asRole(
      'v2_public_runtime',
      async () =>
        (await db.query<{ value: boolean }>('SELECT v2.media_is_public($1) AS value', [item.id]))
          .rows[0].value,
    );
  expect(await eligible()).toBe(false);
  await db.query("INSERT INTO v2.content_items(id,kind) VALUES ($1,'project')", [contentId]);
  await db.query('INSERT INTO v2.content_slug_claims VALUES ($1,$2)', [slug, contentId]);
  await db.query(
    `INSERT INTO v2.publication_revisions(content_id,revision,kind,title,slug,summary,description,category,image_asset_id)
    VALUES($1,1,'project','Illustration',$2,'Summary','Description','Illustration',$3)`,
    [contentId, slug, item.id],
  );
  await db.query(
    "UPDATE v2.content_items SET visibility='published',current_revision=1,last_revision=1 WHERE id=$1",
    [contentId],
  );
  expect(await eligible()).toBe(true);
  await db.query("UPDATE v2.content_items SET visibility='hidden' WHERE id=$1", [contentId]);
  expect(await eligible()).toBe(false);
  await db.query(
    "UPDATE v2.content_items SET visibility='published',deleted_at=clock_timestamp() WHERE id=$1",
    [contentId],
  );
  expect(await eligible()).toBe(false);
  expect((await db.query('SELECT value FROM public.v1_media_sentinel')).rows).toEqual([
    { value: 'unchanged' },
  ]);
});

it('consumes only an opaque verified receipt through one SQL operation without BEGIN or retries', async () => {
  const item = await initiate();
  const source = await sharp({
    create: { width: 8, height: 6, channels: 3, background: '#777777' },
  })
    .png()
    .toBuffer();
  const normalized = await normalizeImage(source, 'image/png');
  const receipt = await verifyMediaUpload(
    {
      id: item.id,
      bucket: item.bucket,
      version: item.version,
      sourceBytes: source,
      sourceMime: 'image/png',
    },
    async (object) => ({
      ...object,
      response: new Response(new Uint8Array(normalized.bytes), {
        headers: { 'Content-Type': 'image/webp' },
      }),
    }),
  );
  const calls = vi.fn();
  const query:TransactionClient['query'] = async<T extends Record<string,unknown>>(sql:string,values?:readonly unknown[])=>{
    calls(sql,values);
    return db.query<T>(sql,values?[...values]:undefined);
  };
  const result = await asRole('v2_admin_runtime', () =>
    finalizeMediaOperation({ query }, receipt, token, csrf),
  );
  expect(result).toEqual({ id: item.id, version: 2 });
  expect(calls).toHaveBeenCalledTimes(1);
  expect(calls.mock.calls[0][0]).toBe('SELECT v2.finalize_media($1,$2,$3::jsonb) AS value');
  const deniedCalls = vi.fn();
  const denied:TransactionClient['query']=async(sql,values)=>{deniedCalls(sql,values);throw new Error('Unexpected query');};
  await expect(
    finalizeMediaOperation({ query: denied }, { ...receipt }, token, csrf),
  ).rejects.toMatchObject({ code: 'MEDIA_VERIFICATION_FAILED' });
  expect(deniedCalls).not.toHaveBeenCalled();
  await expect(
    finalizeMediaOperation({ query: denied }, receipt, Buffer.alloc(31), csrf),
  ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  expect(deniedCalls).not.toHaveBeenCalled();
});

it('does not retry a committed operation after the connection loses its response', async () => {
  const item = await initiate();
  const source = await sharp({
    create: { width: 3, height: 3, channels: 3, background: '#222222' },
  })
    .png()
    .toBuffer();
  const normalized = await normalizeImage(source, 'image/png');
  const receipt = await verifyMediaUpload(
    {
      id: item.id,
      bucket: item.bucket,
      version: item.version,
      sourceBytes: source,
      sourceMime: 'image/png',
    },
    async (object) => ({
      ...object,
      response: new Response(new Uint8Array(normalized.bytes), {
        headers: { 'Content-Type': 'image/webp' },
      }),
    }),
  );
  const calls=vi.fn();
  const query:TransactionClient['query'] = async (sql, values) => {
    calls(sql,values);
    await db.query(sql, values ? [...values] : undefined);
    throw new Error('connection response lost after statement commit');
  };
  await asRole('v2_admin_runtime', async () => {
    await expect(finalizeMediaOperation({ query }, receipt, token, csrf)).rejects.toMatchObject({
      code: 'MEDIA_OUTCOME_UNKNOWN',
    });
  });
  expect(calls).toHaveBeenCalledTimes(1);
  expect(
    (await db.query('SELECT state,version FROM v2.media_assets WHERE id=$1', [item.id])).rows[0],
  ).toEqual({ state: 'ready', version: 2 });
  for (const value of [
    { id: item.id, version: 2, unexpected: true },
    { id: randomUUID(), version: 2 },
    null,
  ]) {
    const malformed: TransactionClient = {
      query: async <T extends Record<string, unknown>>() => ({
        rows: [{ value }] as unknown as T[],
      }),
    };
    await expect(finalizeMediaOperation(malformed, receipt, token, csrf)).rejects.toMatchObject({
      code: 'MEDIA_OUTCOME_UNKNOWN',
    });
  }
});

it('keeps function privileges scoped and composes with the existing content operation draft', async () => {
  const content = await readFile('supabase/drafts/v2-content-operations.sql', 'utf8');
  await db.exec(content.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
  await asRole('v2_admin_runtime', async () => {
    await expect(db.exec('UPDATE v2.media_storage_config SET enabled=false')).rejects.toMatchObject(
      { code: '42501' },
    );
    await expect(db.exec("UPDATE v2.media_assets SET state='ready'")).rejects.toMatchObject({
      code: '42501',
    });
    await expect(db.exec('SET ROLE v2_operation_owner')).rejects.toMatchObject({ code: '42501' });
    await expect(db.query('SELECT v2.media_is_public($1)', [randomUUID()])).rejects.toMatchObject({
      code: '42501',
    });
  });
  expect(await initiate()).toMatchObject({ bucket: 'v2-media', version: 1 });
  const enabled = (await db.query('SELECT bucket_name,enabled FROM v2.media_storage_config')).rows;
  expect(enabled).toEqual([{ bucket_name: 'v2-media', enabled: true }]);
  expect((await db.query('SELECT value FROM public.v1_media_sentinel')).rows).toEqual([
    { value: 'unchanged' },
  ]);
});
