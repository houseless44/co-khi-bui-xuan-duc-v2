import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';

let db: PGlite;
const admin = '11111111-1111-4111-8111-111111111111';
const reader = '22222222-2222-4222-8222-222222222222';
const asset = '33333333-3333-4333-8333-333333333333';
const key = `v2/${asset}.webp`;
async function actor(subject: string, operation = 'object.get_authenticated') {
  await db.exec('RESET ROLE');
  await db.query(
    "SELECT set_config('request.jwt.claim.sub',$1,false), set_config('test.storage.operation',$2,false)",
    [subject, operation],
  );
  await db.exec('SET ROLE authenticated');
}
async function visible() {
  return (await db.query('SELECT name FROM storage.objects')).rows;
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE public.v1_storage_sentinel(value text); INSERT INTO public.v1_storage_sentinel VALUES ('unchanged');
    CREATE SCHEMA auth; CREATE SCHEMA storage;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE FUNCTION storage.allow_any_operation(text[]) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT current_setting('test.storage.operation',true)=ANY($1) $$;
    GRANT USAGE ON SCHEMA auth,storage TO authenticated;
  `);
  for (const path of [
    'v2-isolated-schema.sql',
    'v2-authority-contract.sql',
    'v2-content-operations.sql',
    'v2-media-operations.sql',
    'v2-editorial-operations.sql',
  ]) {
    await db.exec(
      (await readFile(`supabase/drafts/${path}`, 'utf8')).replace(/ROLLBACK;\s*$/, 'COMMIT;'),
    );
  }
  await db.exec(`CREATE TABLE storage.objects(bucket_id text,name text,owner_id text, PRIMARY KEY(bucket_id,name));
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO authenticated;`);
  const draft = await readFile('supabase/drafts/v2-storage-policy-template.sql', 'utf8');
  expect(draft.trimEnd().endsWith('ROLLBACK;')).toBe(true);
  await db.exec(draft.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
  await db.query(
    "INSERT INTO v2.designated_admin(id,provider,provider_subject,active) VALUES($1::uuid,'supabase',$1::text,true)",
    [admin],
  );
  await db.exec("INSERT INTO v2.media_storage_config(bucket_name,enabled) VALUES('v2-media',true)");
  await db.query(
    `INSERT INTO v2.media_assets(id,created_by_admin_id,bucket_name,object_key,source_mime,upload_expires_at)
    VALUES($1,$2,'v2-media',$3,'image/png',clock_timestamp()+interval '15 minutes')`,
    [asset, admin, key],
  );
}, 30_000);
afterAll(async () => {
  await db?.close();
});

it('checks Storage JWT identity without privileges on the managed auth schema', async () => {
  await db.exec('SET ROLE v2_operation_owner');
  await expect(db.query('SELECT auth.uid()')).rejects.toThrow();
  await actor(admin);
  expect(
    (
      await db.query('SELECT v2.storage_object_allowed($1,$2,$3,true) AS allowed', [
        'v2-media',
        key,
        admin,
      ])
    ).rows,
  ).toEqual([{ allowed: true }]);
  await db.exec('RESET ROLE');
  await db.query(
    "SELECT set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claims',$1,false)",
    [JSON.stringify({ sub: admin })],
  );
  await db.exec('SET ROLE authenticated');
  expect(
    (
      await db.query('SELECT v2.storage_object_allowed($1,$2,$3,true) AS allowed', [
        'v2-media',
        key,
        admin,
      ])
    ).rows,
  ).toEqual([{ allowed: true }]);
  await db.exec('RESET ROLE');
  await db.query("SELECT set_config('request.jwt.claims','',false)");
});

it('admits only a bound admin immutable pending upload and preview, denies other subjects and operations', async () => {
  await actor(reader);
  await expect(
    db.query('INSERT INTO storage.objects VALUES($1,$2,$3)', ['v2-media', key, reader]),
  ).rejects.toThrow();
  await actor(admin);
  await expect(
    db.query('INSERT INTO storage.objects VALUES($1,$2,$3)', ['v2-media', 'wrong', admin]),
  ).rejects.toThrow();
  await expect(
    db.query('INSERT INTO storage.objects VALUES($1,$2,$3)', ['v2-media', key, reader]),
  ).rejects.toThrow();
  await expect(
    db.query('INSERT INTO storage.objects VALUES($1,$2,$3)', ['other-bucket', key, admin]),
  ).rejects.toThrow();
  await db.query('INSERT INTO storage.objects VALUES($1,$2,$3)', ['v2-media', key, admin]);
  expect(await visible()).toEqual([{ name: key }]);
  await actor(admin, 'unsupported-operation');
  expect(await visible()).toEqual([]);
  await actor(reader);
  expect(await visible()).toEqual([]);
  await actor(admin);
  expect((await db.query("UPDATE storage.objects SET name='changed' RETURNING name")).rows).toEqual(
    [],
  );
  expect((await db.query('DELETE FROM storage.objects RETURNING name')).rows).toEqual([]);
});

it('keeps metadata private and grants only boolean predicate execution', async () => {
  await actor(reader);
  await expect(db.query('SELECT * FROM v2.designated_admin')).rejects.toThrow();
  await expect(db.query('SELECT * FROM v2.storage_reader_binding')).rejects.toThrow();
  await expect(db.query('SELECT * FROM v2.media_assets')).rejects.toThrow();
  await expect(db.query('SELECT v2.media_is_public($1)', [asset])).rejects.toThrow();
  expect(
    (await db.query("SELECT has_schema_privilege('authenticated','v2','CREATE') AS allowed")).rows,
  ).toEqual([{ allowed: false }]);
  await db.exec('RESET ROLE');
  expect((await db.query('SELECT * FROM public.v1_storage_sentinel')).rows).toEqual([
    { value: 'unchanged' },
  ]);
});

it('rejects expired upload and inactive or wrong-provider administrator bindings', async () => {
  await actor(admin);
  const allowed = async () =>
    (
      await db.query<{ allowed: boolean }>(
        'SELECT v2.storage_object_allowed($1,$2,$3,true) AS allowed',
        ['v2-media', key, admin],
      )
    ).rows[0].allowed;
  expect(await allowed()).toBe(true);
  for (const change of ['active=false', "active=true,provider='other'"]) {
    await db.exec(`RESET ROLE; UPDATE v2.designated_admin SET ${change}`);
    await actor(admin);
    expect(await allowed()).toBe(false);
  }
  await db.exec(
    "RESET ROLE; UPDATE v2.designated_admin SET provider='supabase'; UPDATE v2.media_assets SET created_at=clock_timestamp()-interval '2 hours',upload_expires_at=clock_timestamp()-interval '1 minute'",
  );
  await actor(admin);
  expect(await allowed()).toBe(false);
});

it('enables a provisioned reader only for ready current publication and rechecks hiding and trash', async () => {
  await db.exec('RESET ROLE');
  await db.query('INSERT INTO v2.storage_reader_binding(provider_subject) VALUES($1)', [reader]);
  await db.query(
    `UPDATE v2.media_assets SET state='ready',source_bytes=1,source_width=1,source_height=1,
    normalized_bytes=1,normalized_width=1,normalized_height=1,normalized_sha256=decode(repeat('a',64),'hex'),validated_at=clock_timestamp() WHERE id=$1`,
    [asset],
  );
  await db.query("INSERT INTO v2.content_items(id,kind) VALUES($1,'service')", [asset]);
  await db.query(
    `INSERT INTO v2.publication_revisions(content_id,revision,kind,title,slug,summary,description,category,image_asset_id)
    VALUES($1,1,'service','Title','title','Summary','Description','Category',$1)`,
    [asset],
  );
  await db.query(
    "UPDATE v2.content_items SET last_revision=1,current_revision=1,visibility='published' WHERE id=$1",
    [asset],
  );
  await actor(reader);
  expect(await visible()).toEqual([]);
  await db.exec('RESET ROLE; UPDATE v2.storage_reader_binding SET enabled=true');
  await actor(reader);
  expect(await visible()).toEqual([{ name: key }]);
  for (const change of [
    "visibility='hidden'",
    "visibility='published',deleted_at=clock_timestamp()",
    "visibility='draft',deleted_at=NULL,current_revision=NULL",
  ]) {
    await db.exec(`RESET ROLE; UPDATE v2.content_items SET ${change}`);
    await actor(reader);
    expect(await visible()).toEqual([]);
  }
});

it('includes published article media without exposing hidden or trashed article references', async () => {
  await db.exec('RESET ROLE');
  await db.query("INSERT INTO v2.article_items(id,draft) VALUES($1,'{}'::jsonb)", [asset]);
  await db.query(
    'INSERT INTO v2.article_revisions(article_id,revision,document) VALUES($1,1,$2::jsonb)',
    [asset, JSON.stringify({ image: `/api/media/${asset}` })],
  );
  await db.query(
    "UPDATE v2.article_items SET visibility='published',last_revision=1,current_revision=1 WHERE id=$1",
    [asset],
  );
  await actor(reader);
  expect(await visible()).toEqual([{ name: key }]);
  for (const change of [
    "visibility='hidden'",
    "visibility='published',deleted_at=clock_timestamp()",
  ]) {
    await db.exec(`RESET ROLE; UPDATE v2.article_items SET ${change}`);
    await actor(reader);
    expect(await visible()).toEqual([]);
  }
});

it('allows only the NOLOGIN schema owner to provision reader bindings under forced RLS', async () => {
  await db.exec('RESET ROLE; SET ROLE v2_schema_owner');
  try {
    const result = await db.query<{ enabled: boolean }>(
      'UPDATE v2.storage_reader_binding SET enabled=false WHERE provider_subject=$1 RETURNING enabled',
      [reader],
    );
    expect(result.rows).toEqual([{ enabled: false }]);
    await db.query('UPDATE v2.storage_reader_binding SET enabled=true WHERE provider_subject=$1', [
      reader,
    ]);
  } finally {
    await db.exec('RESET ROLE');
  }
  for (const role of [
    'anon',
    'authenticated',
    'service_role',
    'v2_public_runtime',
    'v2_admin_runtime',
    'v2_session_runtime',
  ]) {
    await db.exec(`SET ROLE ${role}`);
    await expect(db.query('UPDATE v2.storage_reader_binding SET enabled=false')).rejects.toThrow();
    await db.exec('RESET ROLE');
  }
  expect(
    (await db.query("SELECT rolcanlogin FROM pg_roles WHERE rolname='v2_schema_owner'")).rows,
  ).toEqual([{ rolcanlogin: false }]);
});

it('removes only V2 policies before core containment so V1 policies do not call revoked helpers', async () => {
  await db.exec(`RESET ROLE;
    CREATE TABLE v2.migration_ledger(checksum text);
    INSERT INTO v2.migration_ledger VALUES('fixture-contract');
    CREATE POLICY v1_fixture_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='v1-fixture');
    INSERT INTO storage.objects VALUES('v1-fixture','kept','fixture-owner');`);
  const recovery = await readFile('supabase/drafts/v2-storage-containment.sql', 'utf8');
  await expect(db.exec(recovery)).rejects.toThrow(/receipt/);
  await db.exec('ROLLBACK');
  await db.query(
    "SELECT set_config('v2.verified_project_fingerprint','bcfd609e681801d3',false),set_config('v2.runtime_quiesced','on',false),set_config('v2.approved_contract_sha256','fixture-contract',false)",
  );
  await db.exec(recovery);
  await db.exec(recovery);
  await db.exec(
    'REVOKE EXECUTE ON FUNCTION v2.storage_object_allowed(text,text,text,boolean) FROM authenticated',
  );
  await actor(reader);
  expect(await visible()).toEqual([{ name: 'kept' }]);
  await db.exec('RESET ROLE');
  expect(
    (
      await db.query(
        "SELECT polname FROM pg_policy WHERE polrelid='storage.objects'::regclass ORDER BY polname",
      )
    ).rows,
  ).toEqual([{ polname: 'v1_fixture_read' }]);
});
