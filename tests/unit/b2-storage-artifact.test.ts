import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, afterAll, expect, it } from 'vitest';
import { buildCandidate, SOURCE_PATHS } from '../../scripts/build-b2-candidate.mjs';
import { buildStorageArtifact, type StorageBindings } from '../../scripts/build-b2-storage.mjs';

let db: PGlite;
let template: string;
let recovery: string;
let core: ReturnType<typeof buildCandidate>;
let artifact: ReturnType<typeof buildStorageArtifact>;
let bindings: StorageBindings;
const policyBaselineSql = `SELECT coalesce(jsonb_object_agg(polname,md5(jsonb_build_array(
  polcmd,polpermissive,polroles::text,pg_get_expr(polqual,polrelid),pg_get_expr(polwithcheck,polrelid))::text)),'{}'::jsonb) AS policies
  FROM pg_policy WHERE polrelid='storage.objects'::regclass`;
beforeAll(async () => {
  const sources = Object.fromEntries(
    await Promise.all(SOURCE_PATHS.map(async (path) => [path, await readFile(path, 'utf8')])),
  );
  template = await readFile('supabase/drafts/v2-storage-policy-template.sql', 'utf8');
  recovery = await readFile('supabase/drafts/v2-storage-containment.sql', 'utf8');
  core = buildCandidate(sources, { provisionerRole: 'postgres' });
  bindings = {
    provisionerRole: 'postgres',
    database: 'postgres',
    targetFingerprint: 'bcfd609e681801d3',
    coreContractSha256: core.manifest.contractSha256,
  };
  db = await createFixture();
  bindings.baselinePolicies = (
    await db.query<{ policies: Record<string, string> }>(policyBaselineSql)
  ).rows[0].policies;
  artifact = buildStorageArtifact(template, recovery, bindings);
}, 30_000);
async function createFixture() {
  const fixture = new PGlite();
  await fixture.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE ROLE rogue_storage; CREATE SCHEMA storage;
    CREATE TABLE storage.objects(bucket_id text,name text,owner_id text);
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    CREATE FUNCTION storage.allow_any_operation(text[]) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
    CREATE POLICY v1_fixture ON storage.objects FOR SELECT USING(bucket_id='v1');
    INSERT INTO storage.objects VALUES('v1','keep','v1');
    CREATE TABLE public.v1_sentinel(value text); INSERT INTO public.v1_sentinel VALUES('kept');
    SELECT set_config('v2.verified_project_fingerprint','bcfd609e681801d3',false);`);
  await fixture.exec(core.applySql);
  return fixture;
}
afterAll(async () => {
  await db?.close();
});
async function rejects(sql: string, error: RegExp) {
  await expect(db.exec(sql)).rejects.toThrow(error);
  await db.exec('ROLLBACK');
}
it('pins exact sources, validates bindings and hashes deterministic committing artifacts', () => {
  expect(() => buildStorageArtifact(template + '\nCOMMIT;', recovery, bindings)).toThrow(/exact/i);
  expect(() => buildStorageArtifact(template, recovery + '\n', bindings)).toThrow(/exact/i);
  for (const patch of [
    { provisionerRole: 'v2_provisioner_pending' },
    { database: 'other' },
    { targetFingerprint: 'other' },
    { coreContractSha256: 'invalid' },
    { baselinePolicies: { v1_fixture: 'invalid' } },
    { baselinePolicies: { v2_storage_object_read: '0'.repeat(32) } },
  ]) {
    expect(() =>
      buildStorageArtifact(template, recovery, { ...bindings, ...patch } as StorageBindings),
    ).toThrow();
  }
  expect(buildStorageArtifact(template, recovery, bindings)).toEqual(artifact);
  expect(artifact.manifest.outputSha256.apply).toBe(
    createHash('sha256').update(artifact.applySql).digest('hex'),
  );
  expect(artifact.manifest.outputSha256.containment).toBe(
    createHash('sha256').update(artifact.containmentSql).digest('hex'),
  );
  expect(artifact.applySql.trimEnd().endsWith('COMMIT;')).toBe(true);
  expect(
    buildStorageArtifact(template, recovery, { ...bindings, baselinePolicies: undefined }).manifest
      .baselinePolicies,
  ).toEqual({});
  expect(
    buildStorageArtifact(template, recovery, { ...bindings, baselinePolicies: {} }).manifest
      .contractSha256,
  ).not.toBe(artifact.manifest.contractSha256);
});
it('requires the complete pre-install policy baseline and rejects extra permissive policies', async () => {
  await rejects(
    buildStorageArtifact(template, recovery, { ...bindings, baselinePolicies: {} }).applySql,
    /initial policy baseline mismatch/,
  );
  for (const mutation of [
    'CREATE POLICY rogue_permissive ON storage.objects USING(true)',
    'ALTER POLICY v1_fixture ON storage.objects USING(true)',
    'DROP POLICY v1_fixture ON storage.objects',
  ]) {
    await db.exec('BEGIN');
    await db.exec(mutation);
    await rejects(artifact.applySql, /initial policy baseline mismatch/);
  }
});
it('rejects wrong target, authority, core checksum and unknown object adoption', async () => {
  await db.exec("SELECT set_config('v2.verified_project_fingerprint','wrong',false)");
  await rejects(artifact.applySql, /target receipt/);
  await db.exec("SELECT set_config('v2.verified_project_fingerprint','bcfd609e681801d3',false)");
  await rejects(
    buildStorageArtifact(template, recovery, {
      ...bindings,
      provisionerRole: 'fixture_provisioner',
    }).applySql,
    /authority/,
  );
  await rejects(
    buildStorageArtifact(template, recovery, { ...bindings, coreContractSha256: '0'.repeat(64) })
      .applySql,
    /core ledger mismatch/,
  );
  await db.exec('CREATE TABLE v2.storage_reader_binding(id integer)');
  await rejects(artifact.applySql, /collision/);
  await db.exec('DROP TABLE v2.storage_reader_binding');
});
it('rejects rogue creator default table/function grants atomically without changing defaults', async () => {
  for (const [privilege, kind] of [
    ['SELECT', 'TABLES'],
    ['EXECUTE', 'FUNCTIONS'],
  ]) {
    await db.exec(`ALTER DEFAULT PRIVILEGES GRANT ${privilege} ON ${kind} TO rogue_storage`);
    const defaults = (await db.query('SELECT defaclacl::text FROM pg_default_acl ORDER BY oid'))
      .rows;
    await rejects(artifact.applySql, /Unexpected Storage .* ACL/);
    expect(
      (await db.query("SELECT to_regclass('v2.storage_migration_ledger') AS ledger")).rows,
    ).toEqual([{ ledger: null }]);
    expect(
      (await db.query('SELECT defaclacl::text FROM pg_default_acl ORDER BY oid')).rows,
    ).toEqual(defaults);
    await db.exec(`ALTER DEFAULT PRIVILEGES REVOKE ${privilege} ON ${kind} FROM rogue_storage`);
  }
});
it('applies and exactly replays with scoped ownership, FORCE RLS and SELECT-only ledger ACLs', async () => {
  await db.exec(artifact.applySql);
  const ledger = (await db.query('SELECT * FROM v2.storage_migration_ledger')).rows;
  await db.exec(artifact.applySql);
  expect((await db.query('SELECT * FROM v2.storage_migration_ledger')).rows).toEqual(ledger);
  expect(
    (
      await db.query(`SELECT pg_get_userbyid(relowner) AS owner FROM pg_class
    WHERE oid='storage.objects'::regclass`)
    ).rows,
  ).toEqual([{ owner: 'postgres' }]);
  expect(
    (
      await db.query(`SELECT relrowsecurity,relforcerowsecurity FROM pg_class
    WHERE oid='v2.storage_migration_ledger'::regclass`)
    ).rows,
  ).toEqual([{ relrowsecurity: true, relforcerowsecurity: true }]);
  expect(
    (
      await db.query(`SELECT DISTINCT privilege_type FROM pg_class c,
    LATERAL aclexplode(c.relacl) WHERE c.oid='v2.storage_migration_ledger'::regclass`)
    ).rows,
  ).toEqual([{ privilege_type: 'SELECT' }]);
});
it('rejects replay ledger, policy, predicate, schema and grant-option drift', async () => {
  for (const mutation of [
    "UPDATE v2.storage_migration_ledger SET checksum=repeat('0',64)",
    'ALTER POLICY v2_storage_object_read ON storage.objects USING(true)',
    'GRANT SELECT ON v2.storage_reader_binding TO rogue_storage',
    'GRANT SELECT ON v2.storage_migration_ledger TO rogue_storage',
    'GRANT EXECUTE ON FUNCTION v2.storage_object_allowed(text,text,text,boolean) TO authenticated WITH GRANT OPTION',
    'GRANT USAGE ON SCHEMA v2 TO rogue_storage',
    'GRANT USAGE ON SCHEMA v2 TO authenticated WITH GRANT OPTION',
    'ALTER FUNCTION v2.storage_object_allowed(text,text,text,boolean) SECURITY INVOKER',
    'CREATE POLICY rogue_permissive ON storage.objects USING(true)',
    'ALTER POLICY v1_fixture ON storage.objects USING(true)',
    'DROP POLICY v1_fixture ON storage.objects',
  ]) {
    await db.exec('BEGIN');
    await db.exec(mutation);
    // The generated BEGIN is redundant within this disposable outer transaction.
    await rejects(artifact.applySql, /mismatch|Unexpected Storage/);
  }
});
it('rejects missing expected privileges before containment without repairing them', async () => {
  for (const mutation of [
    'REVOKE EXECUTE ON FUNCTION v2.storage_object_allowed(text,text,text,boolean) FROM authenticated',
    'REVOKE EXECUTE ON FUNCTION v2.storage_object_allowed(text,text,text,boolean) FROM v2_operation_owner',
    'REVOKE SELECT ON v2.storage_reader_binding FROM v2_operation_owner',
    'REVOKE SELECT ON v2.storage_reader_binding FROM v2_schema_owner',
    'REVOKE SELECT ON v2.storage_migration_ledger FROM v2_schema_owner',
    'REVOKE SELECT ON v2.storage_migration_ledger FROM postgres',
    'REVOKE USAGE ON SCHEMA v2 FROM authenticated',
    'REVOKE USAGE ON SCHEMA v2 FROM v2_operation_owner',
    'REVOKE USAGE ON SCHEMA v2 FROM v2_public_runtime',
  ]) {
    await db.exec('BEGIN');
    await db.exec(mutation);
    await rejects(artifact.applySql, /Unexpected Storage .* ACL/);
  }
});
it('requires quiescence and approved core receipt, detects changed policies before recovery', async () => {
  await rejects(artifact.containmentSql, /quiesced/);
  await db.exec("SELECT set_config('v2.runtime_quiesced','on',false)");
  await rejects(artifact.containmentSql, /approved core/);
  await db.query("SELECT set_config('v2.approved_contract_sha256',$1,false)", [
    bindings.coreContractSha256,
  ]);
  await db.exec('BEGIN; ALTER POLICY v2_storage_object_insert ON storage.objects WITH CHECK(true)');
  await rejects(artifact.containmentSql, /policy definitions mismatch/);
  for (const mutation of [
    'CREATE POLICY rogue_permissive ON storage.objects USING(true)',
    'ALTER POLICY v1_fixture ON storage.objects USING(true)',
    'REVOKE EXECUTE ON FUNCTION v2.storage_object_allowed(text,text,text,boolean) FROM authenticated',
    'REVOKE SELECT ON v2.storage_reader_binding FROM v2_operation_owner',
    'REVOKE USAGE ON SCHEMA v2 FROM authenticated',
  ]) {
    await db.exec('BEGIN');
    await db.exec(mutation);
    await rejects(artifact.containmentSql, /policy definitions mismatch|Unexpected Storage .* ACL/);
  }
});
it('contains and replays before core containment, retaining V1 policies and every data row', async () => {
  await db.exec(artifact.containmentSql);
  const ledger = (await db.query('SELECT * FROM v2.storage_migration_ledger')).rows;
  await db.exec(artifact.containmentSql);
  await db.exec(artifact.applySql); // A replay never resurrects contained policies.
  expect((await db.query('SELECT * FROM v2.storage_migration_ledger')).rows).toEqual(ledger);
  expect(
    (await db.query("SELECT polname FROM pg_policy WHERE polrelid='storage.objects'::regclass"))
      .rows,
  ).toEqual([{ polname: 'v1_fixture' }]);
  expect((await db.query('SELECT * FROM storage.objects')).rows).toEqual([
    { bucket_id: 'v1', name: 'keep', owner_id: 'v1' },
  ]);
  expect((await db.query('SELECT * FROM public.v1_sentinel')).rows).toEqual([{ value: 'kept' }]);
  await db.exec(core.containmentSql);
  await db.exec(artifact.containmentSql);
  await db.exec(artifact.containmentSql);
  for (const mutation of [
    'CREATE POLICY rogue_permissive ON storage.objects USING(true)',
    'ALTER POLICY v1_fixture ON storage.objects USING(true)',
    'DROP POLICY v1_fixture ON storage.objects',
    'GRANT USAGE ON SCHEMA v2 TO authenticated',
    'GRANT EXECUTE ON FUNCTION v2.storage_object_allowed(text,text,text,boolean) TO authenticated',
    'REVOKE USAGE ON SCHEMA v2 FROM v2_operation_owner',
    'REVOKE SELECT ON v2.storage_reader_binding FROM v2_operation_owner',
  ]) {
    await db.exec('BEGIN');
    await db.exec(mutation);
    await rejects(artifact.containmentSql, /policy definitions mismatch|Unexpected Storage .* ACL/);
  }
  expect((await db.query('SELECT * FROM v2.storage_migration_ledger')).rows).toEqual(ledger);
  expect(
    (await db.query("SELECT polname FROM pg_policy WHERE polrelid='storage.objects'::regclass"))
      .rows,
  ).toEqual([{ polname: 'v1_fixture' }]);
  await rejects(artifact.applySql, /core ledger mismatch\/contained/);
});
it('rejects initial core-first containment in a separate full-core fixture', async () => {
  const fixture = await createFixture();
  try {
    await fixture.exec(artifact.applySql);
    await fixture.exec("SELECT set_config('v2.runtime_quiesced','on',false)");
    await fixture.query("SELECT set_config('v2.approved_contract_sha256',$1,false)", [
      bindings.coreContractSha256,
    ]);
    await fixture.exec(core.containmentSql);
    await expect(fixture.exec(artifact.containmentSql)).rejects.toThrow(/before core/);
    await fixture.exec('ROLLBACK');
    expect((await fixture.query('SELECT contained FROM v2.storage_migration_ledger')).rows).toEqual(
      [{ contained: false }],
    );
    expect(
      (
        await fixture.query(
          "SELECT count(*)::int AS count FROM pg_policy WHERE polrelid='storage.objects'::regclass AND polname LIKE 'v2_storage_%'",
        )
      ).rows,
    ).toEqual([{ count: 2 }]);
  } finally {
    await fixture.close();
  }
}, 30_000);
