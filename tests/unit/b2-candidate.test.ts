import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, afterAll, expect, it } from 'vitest';
// This offline builder is a Node .mjs artifact, not a runtime import.
import { buildCandidate, SOURCE_PATHS } from '../../scripts/build-b2-candidate.mjs';

let db: PGlite;
let sources: Record<string, string>;
const bindings = {
  provisionerRole: 'postgres',
  database: 'postgres',
  targetFingerprint: 'bcfd609e681801d3',
};
beforeAll(async () => {
  sources = Object.fromEntries(
    await Promise.all(
      SOURCE_PATHS.map(async (path: string) => [path, await readFile(path, 'utf8')]),
    ),
  );
  db = new PGlite();
  await db.exec(
    "CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE TABLE public.v1_sentinel(value text); INSERT INTO public.v1_sentinel VALUES('kept');",
  );
}, 30000);
afterAll(async () => {
  await db?.close();
});
async function receipt(quiesced = false) {
  await db.query("SELECT set_config('v2.verified_project_fingerprint',$1,false)", [
    bindings.targetFingerprint,
  ]);
  if (quiesced) await db.query("SELECT set_config('v2.runtime_quiesced','on',false)");
}

it('rejects nested transaction control but preserves dollar-quoted functions and source checksums', () => {
  const candidate = buildCandidate(sources, bindings);
  expect(candidate.manifest.status).toBe('BLOCKED');
  expect(candidate.manifest.version).toBe('0001');
  expect(candidate.manifest.predecessor).toBeNull();
  expect(candidate.manifest.sources).toHaveLength(5);
  const broken = {
    ...sources,
    [SOURCE_PATHS[2]]: sources[SOURCE_PATHS[2]].replace(/ROLLBACK;\s*$/, 'COMMIT; ROLLBACK;'),
  };
  expect(() => buildCandidate(broken, bindings)).toThrow(/transaction boundary/i);
  expect(() =>
    buildCandidate(sources, { ...bindings, provisionerRole: 'postgres; DROP SCHEMA public' }),
  ).toThrow();
});

it('refuses wrong target receipt and unknown existing V2 before installing roles or DDL', async () => {
  const candidate = buildCandidate(sources, bindings);
  await expect(db.exec(candidate.applySql)).rejects.toThrow(/target receipt/i);
  await db.exec('ROLLBACK');
  await receipt();
  await db.exec('CREATE SCHEMA v2; CREATE TABLE v2.unknown(id integer)');
  await expect(db.exec(candidate.applySql)).rejects.toThrow(/collision/i);
  await db.exec('ROLLBACK');
  expect((await db.query("SELECT 1 FROM pg_roles WHERE rolname='v2_schema_owner'")).rows).toEqual(
    [],
  );
  expect((await db.query("SELECT to_regclass('v2.unknown')::text AS name")).rows).toEqual([
    { name: 'v2.unknown' },
  ]);
  // Fixture-only cleanup: no candidate recovery SQL contains DROP.
  await db.exec('DROP TABLE v2.unknown; DROP SCHEMA v2');
});

it('rolls back the entire composed five-source installation on a later fault', async () => {
  const broken = {
    ...sources,
    [SOURCE_PATHS[4]]: sources[SOURCE_PATHS[4]].replace(
      /ROLLBACK;\s*$/,
      'ALTER TABLE v2.media_assets ADD COLUMN id integer; ROLLBACK;',
    ),
  };
  await expect(db.exec(buildCandidate(broken, bindings).applySql)).rejects.toThrow();
  await db.exec('ROLLBACK');
  expect((await db.query("SELECT 1 FROM pg_namespace WHERE nspname='v2'")).rows).toEqual([]);
  expect(
    (await db.query("SELECT 1 FROM pg_roles WHERE rolname='v2_operation_owner'")).rows,
  ).toEqual([]);
});

it('rejects unexpected creator default grants instead of modifying shared defaults', async () => {
  await db.exec('CREATE ROLE candidate_unexpected_grantee');
  for (const [privilege, kind] of [
    ['SELECT', 'TABLES'],
    ['EXECUTE', 'FUNCTIONS'],
  ]) {
    await db.exec(
      `ALTER DEFAULT PRIVILEGES GRANT ${privilege} ON ${kind} TO candidate_unexpected_grantee`,
    );
    try {
      await expect(db.exec(buildCandidate(sources, bindings).applySql)).rejects.toThrow(
        /Unexpected V2 .* ACL/,
      );
      await db.exec('ROLLBACK');
      expect((await db.query("SELECT 1 FROM pg_namespace WHERE nspname='v2'")).rows).toEqual([]);
    } finally {
      await db.exec(
        `ALTER DEFAULT PRIVILEGES REVOKE ${privilege} ON ${kind} FROM candidate_unexpected_grantee`,
      );
    }
  }
});

it('atomically applies the full bundle, exact replays, rejects drift and contains without deleting data', async () => {
  const candidate = buildCandidate(sources, bindings);
  await db.exec(candidate.applySql);
  await db.exec(candidate.applySql);
  expect((await db.query('SELECT version,predecessor FROM v2.migration_ledger')).rows).toEqual([
    { version: '0001', predecessor: null },
  ]);
  const changed = {
    ...sources,
    [SOURCE_PATHS[2]]: sources[SOURCE_PATHS[2]].replace(
      /ROLLBACK;\s*$/,
      '-- revised body\nROLLBACK;',
    ),
  };
  await expect(db.exec(buildCandidate(changed, bindings).applySql)).rejects.toThrow(
    /checksum drift/i,
  );
  await db.exec('ROLLBACK');
  await expect(db.exec(candidate.containmentSql)).rejects.toThrow(/quiesced/i);
  await db.exec('ROLLBACK');
  await receipt(true);
  await db.exec(candidate.containmentSql);
  await db.exec(candidate.applySql);
  expect((await db.query('SELECT contained FROM v2.migration_ledger')).rows).toEqual([
    { contained: true },
  ]);
  expect((await db.query('SELECT value FROM public.v1_sentinel')).rows).toEqual([
    { value: 'kept' },
  ]);
  expect(
    (await db.query("SELECT has_schema_privilege('v2_admin_runtime','v2','USAGE') AS allowed"))
      .rows,
  ).toEqual([{ allowed: false }]);
  expect(candidate.containmentSql).not.toMatch(/\b(DROP|DELETE|TRUNCATE)\b/);
});
