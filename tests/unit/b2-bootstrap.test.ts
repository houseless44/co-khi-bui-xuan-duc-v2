import { createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';
import { buildBootstrapSql, buildBootstrapArtifact } from '../../scripts/build-b2-bootstrap.mjs';

const admin = '11111111-1111-4111-8111-111111111111';
const reader = '22222222-2222-4222-8222-222222222222';
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const config = {
  provisionerRole: 'postgres',
  targetFingerprint: 'bcfd609e681801d3',
  coreContractSha256: 'a'.repeat(64),
  adminSubjectSha256: sha(JSON.stringify(admin)),
  adminEmailSha256: sha('admin@example.invalid'),
  readerSubject: reader,
  readerEmailSha256: sha('reader@example.invalid'),
};

async function fixture() {
  const db = new PGlite();
  await db.exec(`CREATE ROLE v2_schema_owner NOLOGIN; CREATE SCHEMA auth; CREATE SCHEMA storage;
    CREATE TABLE auth.users(id uuid,email text,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz);
    INSERT INTO auth.users VALUES('${admin}','admin@example.invalid',now(),null,null),
      ('${reader}','reader@example.invalid',now(),null,null);
    CREATE TABLE storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    INSERT INTO storage.buckets VALUES('v2-media','v2-media',false,2097152,ARRAY['image/jpeg','image/png','image/webp']);
    CREATE SCHEMA v2 AUTHORIZATION v2_schema_owner;
    CREATE TABLE v2.migration_ledger(version text,predecessor text,checksum text,target_fingerprint text,contained boolean);
    COMMENT ON TABLE v2.migration_ledger IS 'v2-b2-candidate-ledger-v1';
    INSERT INTO v2.migration_ledger VALUES('0001',null,'${config.coreContractSha256}','${config.targetFingerprint}',false);
    CREATE TABLE v2.designated_admin(singleton smallint PRIMARY KEY DEFAULT 1,id uuid,provider text,provider_subject text,active boolean);
    CREATE TABLE v2.media_storage_config(singleton smallint PRIMARY KEY DEFAULT 1,bucket_name text,enabled boolean);
    CREATE TABLE v2.storage_reader_binding(singleton smallint PRIMARY KEY DEFAULT 1,provider_subject uuid,enabled boolean);
    CREATE TABLE v2.static_media_allowlist(path text PRIMARY KEY,source_reference text,enabled boolean);
    SELECT set_config('v2.verified_project_fingerprint','${config.targetFingerprint}',false);
    SELECT set_config('v2.provider_resources_verified','on',false);`);
  for (const table of [
    'designated_admin',
    'media_storage_config',
    'storage_reader_binding',
    'static_media_allowlist',
  ]) {
    await db.exec(`ALTER TABLE v2.${table} OWNER TO v2_schema_owner;
      ALTER TABLE v2.${table} ENABLE ROW LEVEL SECURITY; ALTER TABLE v2.${table} FORCE ROW LEVEL SECURITY;`);
    if (table !== 'static_media_allowlist')
      await db.exec(
        `CREATE POLICY owner_access ON v2.${table} TO v2_schema_owner USING(true) WITH CHECK(true);`,
      );
  }
  return db;
}

it('validates every interpolation and defaults to no static seed', () => {
  const artifact = buildBootstrapArtifact(config);
  expect(artifact.manifest.applySha256).toBe(sha(artifact.applySql));
  expect(artifact.manifest.staticMediaPaths).toEqual([]);
  expect(artifact).toEqual(buildBootstrapArtifact(config));
  expect(buildBootstrapSql(config)).not.toContain('CREATE POLICY bootstrap_static_owner');
  for (const bad of [
    { provisionerRole: 'x";--' },
    { provisionerRole: 'v2_schema_owner' },
    { targetFingerprint: 'other' },
    { coreContractSha256: 'a' },
    { adminSubjectSha256: 'x' },
    { adminEmailSha256: 'x' },
    { readerEmailSha256: 'x' },
    { readerSubject: 'invalid' },
    { staticMediaPaths: ['/images/../secret.png'] },
    { staticMediaPaths: ['/images/*.png'] },
    { staticMediaPaths: ['/images/a.png', '/images/a.png'] },
  ]) {
    expect(() => buildBootstrapSql({ ...config, ...bad })).toThrow(
      'Invalid bootstrap configuration',
    );
  }
});

it('bootstraps exact identities with forced RLS, replays and provisions optional exact paths', async () => {
  const db = await fixture();
  try {
    const sql = buildBootstrapSql({ ...config, staticMediaPaths: ['/images/example.webp'] });
    await db.exec(sql);
    await db.exec(sql);
    expect(
      (await db.query('SELECT id,provider,provider_subject,active FROM v2.designated_admin')).rows,
    ).toEqual([{ id: admin, provider: 'supabase', provider_subject: admin, active: true }]);
    expect((await db.query('SELECT * FROM v2.storage_reader_binding')).rows).toEqual([
      { singleton: 1, provider_subject: reader, enabled: true },
    ]);
    expect((await db.query('SELECT * FROM v2.static_media_allowlist')).rows).toEqual([
      { path: '/images/example.webp', source_reference: '/images/example.webp', enabled: true },
    ]);
    expect(
      (await db.query("SELECT 1 FROM pg_policy WHERE polname='bootstrap_static_owner'")).rows,
    ).toEqual([]);
  } finally {
    await db.close();
  }
}, 30000);

it.each([
  'UPDATE v2.migration_ledger SET contained=true',
  "UPDATE v2.migration_ledger SET checksum='wrong'",
  "SELECT set_config('v2.provider_resources_verified','off',false)",
  "SELECT set_config('v2.verified_project_fingerprint','wrong',false)",
  'UPDATE auth.users SET deleted_at=now()',
  "UPDATE auth.users SET banned_until=now()+interval '1 day'",
  'UPDATE auth.users SET email_confirmed_at=null',
  "UPDATE auth.users SET email='wrong@example.invalid'",
  'UPDATE storage.buckets SET public=true',
  "UPDATE storage.buckets SET allowed_mime_types=ARRAY['image/jpeg','text/html']",
  'UPDATE storage.buckets SET file_size_limit=2097153',
  `INSERT INTO v2.storage_reader_binding VALUES(1,'${admin}',true)`,
  `INSERT INTO v2.designated_admin VALUES(1,'${reader}','supabase','${reader}',true)`,
  "INSERT INTO v2.static_media_allowlist VALUES('/images/example.webp','existing-reference',true)",
])(
  'fails closed and rolls back: %s',
  async (mutation) => {
    const db = await fixture();
    try {
      await db.exec(mutation);
      await expect(
        db.exec(buildBootstrapSql({ ...config, staticMediaPaths: ['/images/example.webp'] })),
      ).rejects.toThrow();
      await db.exec('ROLLBACK');
      expect((await db.query('SELECT * FROM v2.media_storage_config')).rows).toEqual([]);
      expect((await db.query('SELECT count(*)::int AS n FROM auth.users')).rows).toEqual([
        { n: 2 },
      ]);
      expect(
        (await db.query("SELECT 1 FROM pg_policy WHERE polname='bootstrap_static_owner'")).rows,
      ).toEqual([]);
    } finally {
      await db.close();
    }
  },
  30000,
);
