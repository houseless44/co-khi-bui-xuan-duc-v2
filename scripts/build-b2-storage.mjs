// Pure offline artifact builder. No environment, filesystem, provider or apply entry point.
import { createHash } from 'node:crypto';

const hash = (source) => createHash('sha256').update(source).digest('hex');
const quote = (value) => `'${value.replaceAll("'", "''")}'`;
const TEMPLATE = '690c04a439efded4b56e264105b563360213c685de40e25b80ed00b44fad9caf';
const RECOVERY = '9a5cd6c5e1e6d0fa322883594b047f5618b2afe7f1c64ec2062e77dc36e06c04';

/** Only these byte-exact reviewed sources may be unwrapped, never arbitrary SQL.
 * @param {string} templateSource
 * @param {string} recoverySource
 * @param {import('./build-b2-storage.mjs').StorageBindings} bindings
 */
export function buildStorageArtifact(templateSource, recoverySource, bindings) {
  if (
    typeof templateSource !== 'string' ||
    typeof recoverySource !== 'string' ||
    hash(templateSource) !== TEMPLATE ||
    hash(recoverySource) !== RECOVERY
  )
    throw new Error('Exact reviewed Storage template/recovery source required');
  const { provisionerRole, database, targetFingerprint, coreContractSha256 } = bindings;
  const baseline = bindings.baselinePolicies ?? {};
  if (
    typeof baseline !== 'object' ||
    Array.isArray(baseline) ||
    Object.entries(baseline).some(
      ([name, fingerprint]) =>
        !name ||
        name.length > 63 ||
        ['v2_storage_object_read', 'v2_storage_object_insert'].includes(name) ||
        typeof fingerprint !== 'string' ||
        !/^[a-f0-9]{32}$/.test(fingerprint),
    )
  )
    throw new Error('Unsupported Storage policy baseline');
  const baselinePolicies = Object.fromEntries(
    Object.entries(baseline).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
  const baselineJson = `${quote(JSON.stringify(baselinePolicies))}::jsonb`;
  if (
    !/^[a-z][a-z0-9_]{0,62}$/.test(provisionerRole) ||
    /^(?:v2_|pg_)/.test(provisionerRole) ||
    provisionerRole.includes('pending') ||
    database !== 'postgres' ||
    targetFingerprint !== 'bcfd609e681801d3' ||
    !/^[a-f0-9]{64}$/.test(coreContractSha256)
  )
    throw new Error('Unsupported Storage target/core binding');
  const contract = {
    version: 'storage-0001',
    provisionerRole,
    database,
    targetFingerprint,
    coreContractSha256,
    baselinePolicies,
    sources: [
      { path: 'supabase/drafts/v2-storage-policy-template.sql', sha256: TEMPLATE },
      { path: 'supabase/drafts/v2-storage-containment.sql', sha256: RECOVERY },
    ],
  };
  const checksum = hash(JSON.stringify(contract));
  const role = `"${provisionerRole}"`;
  const body = templateSource
    .slice(templateSource.indexOf('BEGIN;') + 6)
    .replace(/ROLLBACK;\s*$/, '');
  const recovery = recoverySource
    .slice(recoverySource.indexOf('BEGIN;') + 6)
    .replace(/COMMIT;\s*$/, '');
  const header = `-- Offline review artifact; final Owner artifact approval required before hosted writes.
BEGIN;
SET LOCAL search_path=pg_catalog;
SET LOCAL standard_conforming_strings=on;
SET LOCAL statement_timeout='30s';
SET LOCAL lock_timeout='2s';
SET LOCAL idle_in_transaction_session_timeout='10s';
`;
  const guard = (recovering = false) => `
    IF current_user<>${quote(provisionerRole)} OR session_user<>${quote(provisionerRole)} OR current_database()<>${quote(database)} THEN
      RAISE EXCEPTION 'Storage authority/database mismatch'; END IF;
    IF current_setting('v2.verified_project_fingerprint',true) IS DISTINCT FROM ${quote(targetFingerprint)} THEN
      RAISE EXCEPTION 'Storage target receipt mismatch'; END IF;
    PERFORM pg_advisory_xact_lock(20261117,20001);
    IF to_regclass('v2.migration_ledger') IS NULL OR obj_description(to_regclass('v2.migration_ledger'),'pg_class') IS DISTINCT FROM 'v2-b2-candidate-ledger-v1' THEN
      RAISE EXCEPTION 'Storage core ledger missing/unknown'; END IF;
    IF (SELECT count(*) FROM v2.migration_ledger)<>1 OR NOT EXISTS(
      SELECT 1 FROM v2.migration_ledger WHERE version='0001' AND predecessor IS NULL
      AND checksum=${quote(coreContractSha256)} AND target_fingerprint=${quote(targetFingerprint)} ${recovering ? '' : 'AND NOT contained'}) THEN
      RAISE EXCEPTION 'Storage core ledger mismatch/contained; recover Storage before core'; END IF;
    SELECT contained INTO core_contained FROM v2.migration_ledger WHERE version='0001';
    LOCK TABLE storage.objects IN SHARE ROW EXCLUSIVE MODE;`;
  // Fingerprints include every policy field, not merely helper dependencies.
  const policies = `SELECT coalesce(jsonb_object_agg(polname,md5(jsonb_build_array(
      polcmd,polpermissive,polroles::text,pg_get_expr(polqual,polrelid),pg_get_expr(polwithcheck,polrelid))::text)),'{}'::jsonb)
    FROM pg_policy WHERE polrelid='storage.objects'::regclass`;
  const predicate = `SELECT md5(pg_get_functiondef('v2.storage_object_allowed(text,text,text,boolean)'::regprocedure))`;
  const ledgerGuard = `
    IF obj_description('v2.storage_migration_ledger'::regclass,'pg_class') IS DISTINCT FROM 'v2-b2-storage-ledger-v1'
      OR (SELECT count(*) FROM v2.storage_migration_ledger)<>1 THEN RAISE EXCEPTION 'Unknown Storage ledger'; END IF;
    SELECT * INTO entry FROM v2.storage_migration_ledger WHERE version='storage-0001';
    IF NOT FOUND OR entry.checksum<>${quote(checksum)} OR entry.source_sha256<>${quote(JSON.stringify(contract.sources))}::jsonb
      OR entry.core_checksum<>${quote(coreContractSha256)} OR entry.target_fingerprint<>${quote(targetFingerprint)}
      OR entry.predicate_fingerprint IS DISTINCT FROM (${predicate}) THEN RAISE EXCEPTION 'Storage ledger/predicate mismatch'; END IF;
    IF NOT (entry.policy_fingerprints ?& ARRAY['v2_storage_object_read','v2_storage_object_insert'])
      OR (entry.policy_fingerprints - 'v2_storage_object_read' - 'v2_storage_object_insert') IS DISTINCT FROM ${baselineJson}
      OR (${policies}) IS DISTINCT FROM (CASE WHEN entry.contained THEN ${baselineJson} ELSE entry.policy_fingerprints END)
      THEN RAISE EXCEPTION 'Storage policy definitions mismatch'; END IF;`;
  // Compare both directions: missing privileges are drift too. Grantors do not change rights.
  const exactAcl = (actual, expected, label) => `
    IF EXISTS(WITH actual AS (${actual}), expected AS (${expected})
      (SELECT * FROM actual EXCEPT SELECT * FROM expected)
      UNION ALL (SELECT * FROM expected EXCEPT SELECT * FROM actual)) THEN
      RAISE EXCEPTION 'Unexpected Storage ${label} ACL'; END IF;`;
  const aclGuard = `
    IF core_contained AND NOT entry.contained THEN RAISE EXCEPTION 'Recover Storage before core containment'; END IF;
    IF (SELECT nspowner FROM pg_namespace WHERE nspname='v2')<>'v2_schema_owner'::regrole
      OR EXISTS(SELECT 1 FROM pg_class WHERE oid IN('v2.storage_reader_binding'::regclass,'v2.storage_migration_ledger'::regclass)
        AND (relowner<>'v2_schema_owner'::regrole OR NOT relrowsecurity OR NOT relforcerowsecurity))
      OR EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid IN('v2.storage_reader_binding'::regclass,'v2.storage_migration_ledger'::regclass) AND attacl IS NOT NULL)
      OR (SELECT proowner FROM pg_proc WHERE oid='v2.storage_object_allowed(text,text,text,boolean)'::regprocedure)<>'v2_operation_owner'::regrole THEN
      RAISE EXCEPTION 'Unexpected Storage ownership/RLS/column ACL'; END IF;
    ${exactAcl(
      `SELECT a.grantee,a.privilege_type,a.is_grantable FROM pg_namespace n,
      LATERAL aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) a WHERE n.nspname='v2'`,
      `SELECT grantee,privilege_type,is_grantable FROM aclexplode(acldefault('n','v2_schema_owner'::regrole))
      UNION SELECT 'v2_operation_owner'::regrole::oid,'USAGE',false
      UNION SELECT r::regrole::oid,'USAGE',false FROM unnest(ARRAY['v2_public_runtime','v2_admin_runtime','v2_session_runtime','authenticated']) r WHERE NOT core_contained`,
      'schema',
    )}
    ${exactAcl(
      `SELECT c.oid,a.grantee,a.privilege_type,a.is_grantable FROM pg_class c,
      LATERAL aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a
      WHERE c.oid IN('v2.storage_reader_binding'::regclass,'v2.storage_migration_ledger'::regclass)`,
      `SELECT 'v2.storage_reader_binding'::regclass::oid,grantee,privilege_type,is_grantable FROM aclexplode(acldefault('r','v2_schema_owner'::regrole))
      UNION SELECT 'v2.storage_reader_binding'::regclass::oid,'v2_operation_owner'::regrole::oid,'SELECT',false
      UNION SELECT 'v2.storage_migration_ledger'::regclass::oid,r::regrole::oid,'SELECT',false FROM unnest(ARRAY['v2_schema_owner',${quote(provisionerRole)}]) r`,
      'table',
    )}
    ${exactAcl(
      `SELECT a.grantee,a.privilege_type,a.is_grantable FROM pg_proc p,
      LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
      WHERE p.oid='v2.storage_object_allowed(text,text,text,boolean)'::regprocedure`,
      `SELECT 'v2_operation_owner'::regrole::oid,'EXECUTE'::text,false
      UNION SELECT 'authenticated'::regrole::oid,'EXECUTE',false WHERE NOT core_contained`,
      'predicate',
    )}`;
  const applySql =
    header +
    `DO $storage_apply$ DECLARE entry record; core_contained boolean; BEGIN
    ${guard()}
    IF to_regclass('v2.storage_migration_ledger') IS NULL THEN
      IF to_regclass('v2.storage_reader_binding') IS NOT NULL
        OR to_regprocedure('v2.storage_object_allowed(text,text,text,boolean)') IS NOT NULL
        THEN RAISE EXCEPTION 'Unknown Storage object collision'; END IF;
      IF (${policies}) IS DISTINCT FROM ${baselineJson} THEN RAISE EXCEPTION 'Storage initial policy baseline mismatch'; END IF;
      EXECUTE ${quote(body)};
      CREATE TABLE v2.storage_migration_ledger(
        version text PRIMARY KEY CHECK(version='storage-0001'),checksum text NOT NULL,
        source_sha256 jsonb NOT NULL,core_checksum text NOT NULL,target_fingerprint text NOT NULL,
        policy_fingerprints jsonb NOT NULL,predicate_fingerprint text NOT NULL,
        contained boolean NOT NULL DEFAULT false,contained_at timestamptz);
      INSERT INTO v2.storage_migration_ledger(version,checksum,source_sha256,core_checksum,target_fingerprint,policy_fingerprints,predicate_fingerprint)
        VALUES('storage-0001',${quote(checksum)},${quote(JSON.stringify(contract.sources))}::jsonb,
          ${quote(coreContractSha256)},${quote(targetFingerprint)},(${policies}),(${predicate}));
      COMMENT ON TABLE v2.storage_migration_ledger IS 'v2-b2-storage-ledger-v1';
      ALTER TABLE v2.storage_migration_ledger OWNER TO v2_schema_owner;
      ALTER TABLE v2.storage_migration_ledger ENABLE ROW LEVEL SECURITY;
      ALTER TABLE v2.storage_migration_ledger FORCE ROW LEVEL SECURITY;
      REVOKE ALL ON v2.storage_migration_ledger FROM PUBLIC,anon,authenticated,service_role,v2_public_runtime,v2_admin_runtime,v2_session_runtime,v2_schema_owner;
      GRANT SELECT ON v2.storage_migration_ledger TO v2_schema_owner,${role};
      CREATE POLICY storage_ledger_owner ON v2.storage_migration_ledger FOR SELECT TO v2_schema_owner USING(true);
      CREATE POLICY storage_ledger_provisioner ON v2.storage_migration_ledger FOR SELECT TO ${role} USING(true);
    END IF;
    ${ledgerGuard}
    ${aclGuard}
  END $storage_apply$;
COMMIT;
`;
  const containmentSql =
    header +
    `DO $storage_containment$ DECLARE entry record; core_contained boolean; BEGIN
    ${guard(true)}
    IF current_setting('v2.runtime_quiesced',true) IS DISTINCT FROM 'on' THEN RAISE EXCEPTION 'Storage runtime must be quiesced'; END IF;
    IF current_setting('v2.approved_contract_sha256',true) IS DISTINCT FROM ${quote(coreContractSha256)} THEN RAISE EXCEPTION 'Storage approved core receipt mismatch'; END IF;
    IF to_regclass('v2.storage_migration_ledger') IS NULL THEN RAISE EXCEPTION 'Storage ledger missing'; END IF;
    ${ledgerGuard}
    IF NOT entry.contained AND EXISTS(SELECT 1 FROM v2.migration_ledger WHERE contained) THEN
      RAISE EXCEPTION 'Recover Storage before core containment'; END IF;
    ${aclGuard}
    -- Execute every original recovery check; the wrapper adds exact ledger/definition checks.
    EXECUTE ${quote(recovery)};
    -- A contained replay validates all receipts/definitions and original checks without writes.
    IF entry.contained THEN RETURN; END IF;
    SET LOCAL ROLE v2_schema_owner;
    GRANT UPDATE ON v2.storage_migration_ledger TO v2_schema_owner;
    CREATE POLICY storage_ledger_containing ON v2.storage_migration_ledger FOR UPDATE TO v2_schema_owner USING(true) WITH CHECK(true);
    UPDATE v2.storage_migration_ledger SET contained=true,contained_at=coalesce(contained_at,clock_timestamp());
    DROP POLICY storage_ledger_containing ON v2.storage_migration_ledger;
    REVOKE UPDATE ON v2.storage_migration_ledger FROM v2_schema_owner;
    RESET ROLE;
    ${ledgerGuard}
    ${aclGuard}
  END $storage_containment$;
COMMIT;
`;
  return {
    applySql,
    containmentSql,
    manifest: {
      ...contract,
      contractSha256: checksum,
      status: 'REQUIRES_FINAL_OWNER_APPROVAL',
      outputSha256: { apply: hash(applySql), containment: hash(containmentSql) },
    },
  };
}
