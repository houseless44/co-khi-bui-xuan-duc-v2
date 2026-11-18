// Offline candidate generator only. No database driver, .env, network or apply command.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SOURCE_PATHS = Object.freeze([
  'supabase/drafts/v2-isolated-schema.sql',
  'supabase/drafts/v2-authority-contract.sql',
  'supabase/drafts/v2-content-operations.sql',
  'supabase/drafts/v2-session-operations.sql',
  'supabase/drafts/v2-media-operations.sql',
  'supabase/drafts/v2-editorial-operations.sql',
]);
const hash = (text) => createHash('sha256').update(text).digest('hex');
const literal = (text) => `'${text.replaceAll("'", "''")}'`;
const identifier = (text) => `"${text}"`;

/** Split only top-level statements; quoted function bodies/comments do not become commands.
 * Trusted checked-in SQL only. This scanner is not a hostile-SQL sandbox.
 * @param {string} sql
 */
function statements(sql) {
  const result = [];
  let start = 0;
  let surface = '';
  let i = 0;
  while (i < sql.length) {
    if (sql.startsWith('--', i)) {
      const end = sql.indexOf('\n', i);
      i = end < 0 ? sql.length : end + 1;
      surface += ' ';
      continue;
    }
    if (sql.startsWith('/*', i)) {
      let depth = 1;
      i += 2;
      while (i < sql.length && depth) {
        if (sql.startsWith('/*', i)) {
          depth++;
          i += 2;
        } else if (sql.startsWith('*/', i)) {
          depth--;
          i += 2;
        } else i++;
      }
      if (depth) throw new Error('Unterminated SQL comment');
      surface += ' ';
      continue;
    }
    const dollar = sql.slice(i).match(/^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/)?.[0];
    if (dollar) {
      const end = sql.indexOf(dollar, i + dollar.length);
      if (end < 0) throw new Error('Unterminated SQL dollar quote');
      i = end + dollar.length;
      surface += ' ';
      continue;
    }
    if (sql[i] === "'" || sql[i] === '"') {
      const quote = sql[i++];
      let closed = false;
      while (i < sql.length) {
        if (sql[i] === quote) {
          if (sql[i + 1] === quote) {
            i += 2;
            continue;
          }
          i++;
          closed = true;
          break;
        }
        i++;
      }
      if (!closed) throw new Error('Unterminated SQL quote');
      surface += ' ';
      continue;
    }
    if (sql[i] === ';') {
      if (surface.trim()) result.push({ sql: sql.slice(start, i + 1), surface: surface.trim() });
      start = ++i;
      surface = '';
      continue;
    }
    surface += sql[i++];
  }
  if (surface.trim()) throw new Error('SQL source must terminate each top-level statement');
  return result;
}
function body(sql) {
  const parts = statements(sql);
  if (
    parts.length < 3 ||
    !/^BEGIN$/i.test(parts[0].surface) ||
    !/^ROLLBACK$/i.test(parts.at(-1).surface)
  )
    throw new Error('Unexpected SQL transaction boundary');
  const inner = parts.slice(1, -1);
  if (
    inner.some((part) =>
      /^(BEGIN|START\s+TRANSACTION|COMMIT|END|ROLLBACK|ABORT|SAVEPOINT|RELEASE|PREPARE\s+TRANSACTION|DISCARD|SET\s+(?:LOCAL\s+)?ROLE|SET\s+SESSION\s+AUTHORIZATION|RESET\s+(?:ROLE|SESSION\s+AUTHORIZATION))\b/i.test(
        part.surface,
      ),
    )
  )
    throw new Error('Unexpected nested transaction boundary');
  return inner.map((part) => part.sql).join('\n');
}

/** @param {Record<string,string>} sources
 * @param {{provisionerRole?:string,database?:string,targetFingerprint?:string}} bindings
 */
export function buildCandidate(sources, bindings = {}) {
  const provisionerRole = bindings.provisionerRole ?? 'v2_provisioner_pending';
  const database = bindings.database ?? 'postgres';
  const targetFingerprint = bindings.targetFingerprint ?? 'bcfd609e681801d3';
  if (
    !/^[a-z][a-z0-9_]{0,62}$/.test(provisionerRole) ||
    !/^postgres$/.test(database) ||
    !/^bcfd609e681801d3$/.test(targetFingerprint)
  )
    throw new Error('Unsupported candidate target binding');
  if (
    Object.keys(sources).length !== SOURCE_PATHS.length ||
    SOURCE_PATHS.some((path) => typeof sources[path] !== 'string')
  )
    throw new Error('Exact six SQL sources required');
  const bodies = SOURCE_PATHS.map((path) => body(sources[path]));
  const contract = {
    version: '0001',
    predecessor: null,
    schema: 'v2',
    provisionerRole,
    database,
    targetFingerprint,
    sources: SOURCE_PATHS.map((path) => ({ path, sha256: hash(sources[path]) })),
  };
  const checksum = hash(JSON.stringify(contract));
  const role = identifier(provisionerRole);
  const sourceJson = literal(JSON.stringify(contract.sources));
  const targetGuard = `IF current_user<>${literal(provisionerRole)} OR session_user<>${literal(provisionerRole)} OR current_database()<>${literal(database)} THEN
      RAISE EXCEPTION 'Candidate provisioning authority/database mismatch'; END IF;
    IF current_setting('v2.verified_project_fingerprint',true) IS DISTINCT FROM ${literal(targetFingerprint)} THEN
      RAISE EXCEPTION 'Candidate verified target receipt missing/mismatched'; END IF;`;
  const ledgerGuard = `IF to_regclass('v2.migration_ledger') IS NULL OR obj_description(to_regclass('v2.migration_ledger'),'pg_class') IS DISTINCT FROM 'v2-b2-candidate-ledger-v1' THEN
      RAISE EXCEPTION 'Unknown V2 schema/ledger collision'; END IF;
    IF (SELECT count(*) FROM v2.migration_ledger)<>1 THEN RAISE EXCEPTION 'Unexpected candidate predecessor/ledger history'; END IF;
    SELECT * INTO entry FROM v2.migration_ledger WHERE version='0001';
    IF NOT FOUND OR entry.predecessor IS NOT NULL OR entry.checksum<>${literal(checksum)} OR entry.target_fingerprint<>${literal(targetFingerprint)} OR entry.source_sha256<>${sourceJson}::jsonb THEN
      RAISE EXCEPTION 'Candidate checksum drift/predecessor mismatch'; END IF;`;
  const header = `-- BLOCKED REVIEW CANDIDATE ONLY. B1 catalog inventory completed after Resume; B2 not granted.
-- No account/Storage binding, credentials, deployment or AI payment is provisioned.
-- Contract SHA256 ${checksum}; source/output hashes are in manifest.json.
BEGIN;
SET LOCAL search_path=pg_catalog;
SET LOCAL standard_conforming_strings=on;
SET LOCAL statement_timeout='30s';
SET LOCAL lock_timeout='2s';
SET LOCAL idle_in_transaction_session_timeout='10s';
`;
  const aclGuard = `
    -- Reject unexpected default/inherited object ACLs; never repair global defaults.
    IF EXISTS(SELECT 1 FROM pg_namespace n CROSS JOIN LATERAL aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) a
      WHERE n.nspname='v2' AND NOT(a.grantee=n.nspowner OR (a.privilege_type='USAGE' AND a.grantee IN('v2_operation_owner'::regrole,'v2_public_runtime'::regrole,'v2_admin_runtime'::regrole,'v2_session_runtime'::regrole)))) THEN
      RAISE EXCEPTION 'Unexpected V2 schema default ACL'; END IF;
    IF EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      CROSS JOIN LATERAL aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a
      WHERE n.nspname='v2' AND c.relkind='r' AND a.grantee NOT IN(c.relowner,'v2_operation_owner'::regrole)) THEN
      RAISE EXCEPTION 'Unexpected V2 table default ACL'; END IF;
    IF EXISTS(SELECT 1 FROM pg_attribute t JOIN pg_class c ON c.oid=t.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
      CROSS JOIN LATERAL aclexplode(t.attacl) a WHERE n.nspname='v2' AND a.grantee NOT IN(c.relowner,'v2_operation_owner'::regrole,'v2_session_runtime'::regrole)) THEN
      RAISE EXCEPTION 'Unexpected V2 column ACL'; END IF;
    IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
      WHERE n.nspname='v2' AND NOT(a.grantee=p.proowner OR a.grantee='v2_operation_owner'::regrole
        OR (a.grantee='v2_public_runtime'::regrole AND p.proname IN('read_public_content','submit_contact','media_is_public','read_articles','article_public_media'))
        OR (a.grantee='v2_admin_runtime'::regrole AND p.proname IN('create_content','save_content','admin_content','list_contents','publish_content','transition_content','contact_detail','list_contacts','update_contact_status','init_media','finalize_media','create_article','mutate_article','admin_article','list_articles'))
        OR (a.grantee='v2_session_runtime'::regrole AND p.proname='require_admin'))) THEN
      RAISE EXCEPTION 'Unexpected V2 function default ACL'; END IF;`;
  const applySql =
    header +
    `DO $b2_candidate$ DECLARE entry record; BEGIN
    ${targetGuard}
    PERFORM pg_advisory_xact_lock(20261117,20001);
    IF EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='v2') THEN
      ${ledgerGuard}
      -- Exact replay deliberately does not rerun source DDL or re-enable contained state.
    ELSE
      ${bodies.map((sql) => `EXECUTE ${literal(sql)};`).join('\n      ')}
      ${aclGuard}
      GRANT v2_schema_owner,v2_operation_owner TO ${role};
      -- Provisioner-only owner membership, never a runtime role membership.
      CREATE TABLE v2.migration_ledger(
        version text PRIMARY KEY CHECK(version='0001'),predecessor text CHECK(predecessor IS NULL),
        checksum text NOT NULL CHECK(checksum ~ '^[a-f0-9]{64}$'),
        target_fingerprint text NOT NULL,source_sha256 jsonb NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT clock_timestamp(),contained boolean NOT NULL DEFAULT false,contained_at timestamptz);
      INSERT INTO v2.migration_ledger(version,predecessor,checksum,target_fingerprint,source_sha256)
        VALUES('0001',NULL,${literal(checksum)},${literal(targetFingerprint)},${sourceJson}::jsonb);
      COMMENT ON TABLE v2.migration_ledger IS 'v2-b2-candidate-ledger-v1';
      ALTER TABLE v2.migration_ledger OWNER TO v2_schema_owner;
      ALTER TABLE v2.migration_ledger ENABLE ROW LEVEL SECURITY;
      ALTER TABLE v2.migration_ledger FORCE ROW LEVEL SECURITY;
      REVOKE ALL ON TABLE v2.migration_ledger FROM PUBLIC,anon,authenticated,service_role,v2_public_runtime,v2_admin_runtime,v2_session_runtime;
      CREATE POLICY candidate_ledger_owner ON v2.migration_ledger TO v2_schema_owner USING(true) WITH CHECK(true);
      GRANT SELECT ON v2.migration_ledger TO ${role};
      CREATE POLICY candidate_ledger_provisioner ON v2.migration_ledger FOR SELECT TO ${role} USING(true);
      CREATE POLICY containment_admin_owner ON v2.designated_admin TO v2_schema_owner USING(true) WITH CHECK(true);
      CREATE POLICY containment_session_owner ON v2.server_sessions TO v2_schema_owner USING(true) WITH CHECK(true);
      CREATE POLICY containment_media_owner ON v2.media_storage_config TO v2_schema_owner USING(true) WITH CHECK(true);
      CREATE POLICY containment_budget_owner ON v2.ai_budget_account TO v2_schema_owner USING(true) WITH CHECK(true);
      -- The ledger is created after the business-object ACL guard. Check its
      -- complete ACL separately, including grant options and missing privileges.
      IF EXISTS(
        WITH actual AS (
          SELECT a.grantee,a.privilege_type,a.is_grantable
          FROM pg_class c CROSS JOIN LATERAL aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a
          WHERE c.oid='v2.migration_ledger'::regclass
        ), expected AS (
          SELECT grantee,privilege_type,is_grantable FROM aclexplode(acldefault('r','v2_schema_owner'::regrole))
          UNION SELECT ${literal(provisionerRole)}::regrole::oid,'SELECT',false
        )
        (SELECT * FROM actual EXCEPT SELECT * FROM expected)
        UNION ALL
        (SELECT * FROM expected EXCEPT SELECT * FROM actual)
      ) OR EXISTS(
        SELECT 1 FROM pg_attribute WHERE attrelid='v2.migration_ledger'::regclass AND attacl IS NOT NULL
      ) OR (SELECT relowner FROM pg_class WHERE oid='v2.migration_ledger'::regclass)<>'v2_schema_owner'::regrole THEN
        RAISE EXCEPTION 'Unexpected V2 ledger ACL';
      END IF;
    END IF;
  END $b2_candidate$;
COMMIT;
`;
  const containmentSql =
    header +
    `DO $b2_containment$ DECLARE entry record; f record; BEGIN
    ${targetGuard}
    IF current_setting('v2.runtime_quiesced',true) IS DISTINCT FROM 'on' THEN RAISE EXCEPTION 'Runtime must be quiesced/drained before containment'; END IF;
    PERFORM pg_advisory_xact_lock(20261117,20001);
    ${ledgerGuard}
    SET LOCAL ROLE v2_schema_owner;
    UPDATE v2.designated_admin SET active=false,auth_epoch=CASE WHEN NOT entry.contained AND auth_epoch<9223372036854775807 THEN auth_epoch+1 ELSE auth_epoch END;
    UPDATE v2.server_sessions SET revoked_at=coalesce(revoked_at,clock_timestamp());
    UPDATE v2.media_storage_config SET enabled=false;
    UPDATE v2.ai_budget_account SET enabled=false;
    UPDATE v2.migration_ledger SET contained=true,contained_at=coalesce(contained_at,clock_timestamp());
    REVOKE ALL ON SCHEMA v2 FROM PUBLIC,anon,authenticated,service_role,v2_public_runtime,v2_admin_runtime,v2_session_runtime;
    FOR f IN SELECT p.proname,pg_get_function_identity_arguments(p.oid) AS args FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='v2' AND p.proowner=current_user::regrole LOOP
      EXECUTE format('REVOKE ALL ON FUNCTION v2.%I(%s) FROM PUBLIC,anon,authenticated,service_role,v2_public_runtime,v2_admin_runtime,v2_session_runtime',f.proname,f.args);
    END LOOP;
    RESET ROLE;
    SET LOCAL ROLE v2_operation_owner;
    FOR f IN SELECT p.proname,pg_get_function_identity_arguments(p.oid) AS args FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='v2' AND p.proowner=current_user::regrole LOOP
      EXECUTE format('REVOKE ALL ON FUNCTION v2.%I(%s) FROM PUBLIC,anon,authenticated,service_role,v2_public_runtime,v2_admin_runtime,v2_session_runtime',f.proname,f.args);
    END LOOP;
    RESET ROLE;
  END $b2_containment$;
COMMIT;
`;
  return {
    applySql,
    containmentSql,
    manifest: {
      ...contract,
      contractSha256: checksum,
      status: 'BLOCKED',
      blockers: [
        'B1 catalog inventory completed after Resume; provider behavior and provisioning authority remain unverified',
        'B2 not granted; provisioning role/target capabilities require Owner binding and fresh evidence',
        'Designated-admin Auth account, encryption/HMAC keys and private Storage/reader bindings pending',
        'Runtime quiescence/drain and V1 metadata invariants require verified operator receipts',
      ],
      outputSha256: { apply: hash(applySql), containment: hash(containmentSql) },
    },
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const args = process.argv.slice(2);
    if (args.length && !(args.length === 2 && args[0] === '--provisioner-role'))
      throw new Error('Use optional --provisioner-role only');
    const root = new URL('../', import.meta.url);
    const sources = Object.fromEntries(
      await Promise.all(
        SOURCE_PATHS.map(async (path) => [path, await readFile(new URL(path, root), 'utf8')]),
      ),
    );
    const candidate = buildCandidate(sources, { provisionerRole: args[1] });
    const output = new URL('.artifacts/b2-candidate/', root);
    await mkdir(output, { recursive: true });
    await writeFile(new URL('apply.sql', output), candidate.applySql);
    await writeFile(new URL('containment.sql', output), candidate.containmentSql);
    await writeFile(
      new URL('manifest.json', output),
      JSON.stringify(candidate.manifest, null, 2) + '\n',
    );
    console.log(
      JSON.stringify({
        status: candidate.manifest.status,
        output: fileURLToPath(output),
        contractSha256: candidate.manifest.contractSha256,
      }),
    );
  } catch {
    console.error(
      'Offline candidate generation failed; inspect reviewed source boundaries/bindings.',
    );
    process.exitCode = 1;
  }
}
