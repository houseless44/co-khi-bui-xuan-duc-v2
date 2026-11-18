// Pure offline builder: no environment, filesystem, provider or execution access.
import { createHash } from 'node:crypto';

/** @param {import('./build-b2-bootstrap.mjs').BootstrapBindings} bindings */
export function buildBootstrapArtifact(bindings) {
  const applySql = buildBootstrapSql(bindings);
  const {
    provisionerRole,
    targetFingerprint,
    coreContractSha256,
    adminSubjectSha256,
    adminEmailSha256,
    readerSubject,
    readerEmailSha256,
    staticMediaPaths = [],
  } = bindings;
  return {
    applySql,
    manifest: {
      version: 'bootstrap-0001',
      provisionerRole,
      database: 'postgres',
      targetFingerprint,
      coreContractSha256,
      adminSubjectSha256,
      adminEmailSha256,
      readerSubject,
      readerEmailSha256,
      staticMediaPaths: [...staticMediaPaths],
      applySha256: createHash('sha256').update(applySql).digest('hex'),
    },
  };
}

/** @param {import('./build-b2-bootstrap.mjs').BootstrapBindings} bindings */
export function buildBootstrapSql(bindings) {
  const invalid = () => {
    throw new Error('Invalid bootstrap configuration');
  };
  if (!bindings || typeof bindings !== 'object') invalid();
  const {
    provisionerRole,
    targetFingerprint,
    coreContractSha256,
    adminSubjectSha256,
    adminEmailSha256,
    readerSubject,
    readerEmailSha256,
    staticMediaPaths = [],
  } = bindings;
  if (
    typeof provisionerRole !== 'string' ||
    !/^[a-z][a-z0-9_]{0,62}$/.test(provisionerRole) ||
    /^(?:v2_|pg_)/.test(provisionerRole) ||
    provisionerRole.includes('pending') ||
    targetFingerprint !== 'bcfd609e681801d3' ||
    ![coreContractSha256, adminSubjectSha256, adminEmailSha256, readerEmailSha256].every(
      (value) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value),
    ) ||
    typeof readerSubject !== 'string' ||
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(readerSubject) ||
    !Array.isArray(staticMediaPaths) ||
    staticMediaPaths.some(
      (path) =>
        typeof path !== 'string' || !/^\/images\/[A-Za-z0-9_-]+\.(?:jpe?g|png|webp)$/.test(path),
    ) ||
    new Set(staticMediaPaths).size !== staticMediaPaths.length
  )
    invalid();
  // All interpolated values are restricted ASCII above. No caller-supplied SQL.
  const staticSql = staticMediaPaths.length
    ? `
    CREATE POLICY bootstrap_static_owner ON v2.static_media_allowlist TO v2_schema_owner USING(true) WITH CHECK(true);
    LOCK TABLE v2.static_media_allowlist IN EXCLUSIVE MODE;
    ${staticMediaPaths
      .map(
        (path) => `
    INSERT INTO v2.static_media_allowlist(path,source_reference,enabled)
      SELECT '${path}','${path}',true WHERE NOT EXISTS(SELECT 1 FROM v2.static_media_allowlist WHERE path='${path}');
    IF NOT EXISTS(SELECT 1 FROM v2.static_media_allowlist WHERE path='${path}' AND source_reference='${path}' AND enabled IS TRUE)
      THEN RAISE EXCEPTION 'Bootstrap binding mismatch'; END IF;`,
      )
      .join('')}
    DROP POLICY bootstrap_static_owner ON v2.static_media_allowlist;`
    : '';
  return `-- Offline review artifact. Execution requires separate final artifact approval.
BEGIN;
SET LOCAL search_path=pg_catalog;
SET LOCAL standard_conforming_strings=on;
SET LOCAL statement_timeout='30s';
SET LOCAL lock_timeout='2s';
SET LOCAL idle_in_transaction_session_timeout='10s';
DO $bootstrap_provider$ DECLARE admin_id uuid; reader_id uuid; BEGIN
  IF current_user<>'${provisionerRole}' OR session_user<>'${provisionerRole}' OR current_database()<>'postgres'
    OR current_setting('v2.verified_project_fingerprint',true) IS DISTINCT FROM '${targetFingerprint}'
    OR current_setting('v2.provider_resources_verified',true) IS DISTINCT FROM 'on'
    THEN RAISE EXCEPTION 'Bootstrap authority mismatch'; END IF;
  PERFORM pg_advisory_xact_lock(20261117,20001);
  IF to_regclass('v2.migration_ledger') IS NULL OR
    obj_description(to_regclass('v2.migration_ledger'),'pg_class') IS DISTINCT FROM 'v2-b2-candidate-ledger-v1'
    THEN RAISE EXCEPTION 'Bootstrap core mismatch'; END IF;
  IF (SELECT count(*) FROM v2.migration_ledger)<>1 OR NOT EXISTS(
    SELECT 1 FROM v2.migration_ledger WHERE version='0001' AND predecessor IS NULL
    AND checksum='${coreContractSha256}' AND target_fingerprint='${targetFingerprint}' AND contained IS FALSE)
    THEN RAISE EXCEPTION 'Bootstrap core mismatch'; END IF;
  SELECT id INTO STRICT admin_id FROM auth.users
    WHERE encode(sha256(convert_to(to_json(id::text)::text,'UTF8')),'hex')='${adminSubjectSha256}'
      AND encode(sha256(convert_to(email,'UTF8')),'hex')='${adminEmailSha256}'
      AND email_confirmed_at IS NOT NULL AND deleted_at IS NULL
      AND (banned_until IS NULL OR banned_until<=statement_timestamp()) FOR SHARE;
  SELECT id INTO STRICT reader_id FROM auth.users WHERE id='${readerSubject}'::uuid
      AND encode(sha256(convert_to(email,'UTF8')),'hex')='${readerEmailSha256}'
      AND email_confirmed_at IS NOT NULL AND deleted_at IS NULL
      AND (banned_until IS NULL OR banned_until<=statement_timestamp()) FOR SHARE;
  IF reader_id=admin_id THEN RAISE EXCEPTION 'Bootstrap provider mismatch'; END IF;
  PERFORM 1 FROM storage.buckets WHERE id='v2-media' AND name='v2-media' AND public IS FALSE
    AND file_size_limit=2097152 AND cardinality(allowed_mime_types)=3
    AND allowed_mime_types @> ARRAY['image/jpeg','image/png','image/webp']::text[] FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bootstrap provider mismatch'; END IF;
  PERFORM set_config('v2.bootstrap_admin_subject',admin_id::text,true);
EXCEPTION WHEN OTHERS THEN RAISE EXCEPTION 'Bootstrap verification failed';
END $bootstrap_provider$;
SET LOCAL ROLE v2_schema_owner;
DO $bootstrap_bindings$ DECLARE admin_id uuid:=current_setting('v2.bootstrap_admin_subject')::uuid; BEGIN
  LOCK TABLE v2.designated_admin,v2.media_storage_config,v2.storage_reader_binding IN EXCLUSIVE MODE;
  INSERT INTO v2.designated_admin(singleton,id,provider,provider_subject,active)
    SELECT 1,admin_id,'supabase',admin_id::text,true WHERE NOT EXISTS(SELECT 1 FROM v2.designated_admin);
  IF (SELECT count(*) FROM v2.designated_admin)<>1 OR NOT EXISTS(SELECT 1 FROM v2.designated_admin
    WHERE singleton=1 AND id=admin_id AND provider='supabase' AND provider_subject=admin_id::text AND active IS TRUE)
    THEN RAISE EXCEPTION 'Bootstrap binding mismatch'; END IF;
  INSERT INTO v2.media_storage_config(singleton,bucket_name,enabled)
    SELECT 1,'v2-media',true WHERE NOT EXISTS(SELECT 1 FROM v2.media_storage_config);
  IF (SELECT count(*) FROM v2.media_storage_config)<>1 OR NOT EXISTS(SELECT 1 FROM v2.media_storage_config
    WHERE singleton=1 AND bucket_name='v2-media' AND enabled IS TRUE)
    THEN RAISE EXCEPTION 'Bootstrap binding mismatch'; END IF;
  INSERT INTO v2.storage_reader_binding(singleton,provider_subject,enabled)
    SELECT 1,'${readerSubject}'::uuid,true WHERE NOT EXISTS(SELECT 1 FROM v2.storage_reader_binding);
  IF (SELECT count(*) FROM v2.storage_reader_binding)<>1 OR NOT EXISTS(SELECT 1 FROM v2.storage_reader_binding
    WHERE singleton=1 AND provider_subject='${readerSubject}'::uuid AND enabled IS TRUE)
    THEN RAISE EXCEPTION 'Bootstrap binding mismatch'; END IF;
  ${staticSql}
EXCEPTION WHEN OTHERS THEN RAISE EXCEPTION 'Bootstrap binding mismatch';
END $bootstrap_bindings$;
RESET ROLE;
COMMIT;
`;
}
