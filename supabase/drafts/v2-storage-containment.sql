-- BLOCKED recovery template. Separate authority/target/hash approval is required.
-- Run after runtime quiescence and BEFORE core containment revokes helper EXECUTE.
-- Removing only V2 policies prevents dangling helper grants from breaking V1 reads.
BEGIN;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='5s';
SET LOCAL lock_timeout='2s';
DO $recovery$
DECLARE policy_name text; predicate oid; policy_record record;
BEGIN
 IF current_setting('v2.verified_project_fingerprint',true) IS DISTINCT FROM 'bcfd609e681801d3'
    OR current_setting('v2.runtime_quiesced',true) IS DISTINCT FROM 'on'
 THEN RAISE EXCEPTION 'Storage containment target/quiescence receipt missing'; END IF;
 IF NOT EXISTS(SELECT 1 FROM v2.migration_ledger WHERE checksum=current_setting('v2.approved_contract_sha256',true))
 THEN RAISE EXCEPTION 'Storage containment ledger mismatch'; END IF;
 predicate:=to_regprocedure('v2.storage_object_allowed(text,text,text,boolean)');
 IF predicate IS NULL OR NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=predicate AND proowner='v2_operation_owner'::regrole)
 THEN RAISE EXCEPTION 'Storage containment predicate mismatch'; END IF;
 FOREACH policy_name IN ARRAY ARRAY['v2_storage_object_read','v2_storage_object_insert'] LOOP
  SELECT * INTO policy_record FROM pg_policy WHERE polrelid='storage.objects'::regclass AND polname=policy_name;
  IF FOUND THEN
   IF NOT EXISTS(SELECT 1 FROM pg_depend WHERE classid='pg_policy'::regclass AND objid=policy_record.oid AND refclassid='pg_proc'::regclass AND refobjid=predicate)
   THEN RAISE EXCEPTION 'Unknown Storage policy collision'; END IF;
   EXECUTE format('DROP POLICY %I ON storage.objects',policy_name);
  END IF;
 END LOOP;
 -- No table/object/account deletion; remaining V1 policies are untouched.
END $recovery$;
COMMIT;
