-- LOCAL DESIGN DRAFT ONLY. No deployment authority, Auth changes or seed.
-- Apply after isolated-schema + authority-contract only in disposable tests. Ends ROLLBACK.
-- Durable session SQL is parameterized in src/lib/durable-session.ts.
BEGIN;
-- Provisioning only: required for ALTER FUNCTION OWNER without superuser.
GRANT CREATE ON SCHEMA v2 TO v2_operation_owner;
SET LOCAL search_path = pg_catalog;
SET LOCAL statement_timeout = '5s';
SET LOCAL lock_timeout = '2s';
ALTER TABLE v2.server_sessions
  ADD COLUMN refresh_lease_id uuid,
  ADD COLUMN refresh_lease_expires_at timestamptz,
  ADD CONSTRAINT server_session_refresh_lease_pair CHECK (
    (refresh_lease_id IS NULL AND refresh_lease_expires_at IS NULL)
    OR (refresh_lease_id IS NOT NULL AND refresh_lease_expires_at IS NOT NULL)
  );
-- Dedicated trusted session broker, separate from public/admin business DAL.
GRANT SELECT(id,provider,provider_subject,active,auth_epoch), UPDATE(updated_at)
  ON v2.designated_admin TO v2_session_runtime;
CREATE POLICY v2_broker_admin_read ON v2.designated_admin FOR SELECT TO v2_session_runtime USING(true);
-- Row locks need UPDATE privilege; only audit timestamp, never identity/epoch/active.
CREATE POLICY v2_broker_admin_lock ON v2.designated_admin FOR UPDATE
  TO v2_session_runtime USING(true) WITH CHECK(true);
GRANT SELECT(token_digest,admin_id,admin_epoch,csrf_digest,secret_envelope,key_version,
  idle_expires_at,absolute_expires_at,revoked_at,version,refresh_generation,
  refresh_lease_id,refresh_lease_expires_at) ON v2.server_sessions TO v2_session_runtime;
GRANT INSERT(token_digest,admin_id,admin_epoch,csrf_digest,secret_envelope,key_version,
  created_at,last_seen_at,idle_expires_at,absolute_expires_at) ON v2.server_sessions TO v2_session_runtime;
GRANT UPDATE(secret_envelope,key_version,last_seen_at,idle_expires_at,revoked_at,version,
  refresh_generation,refresh_lease_id,refresh_lease_expires_at) ON v2.server_sessions TO v2_session_runtime;
CREATE POLICY v2_broker_session_read ON v2.server_sessions FOR SELECT TO v2_session_runtime USING(true);
CREATE POLICY v2_broker_session_insert ON v2.server_sessions FOR INSERT TO v2_session_runtime
  WITH CHECK(EXISTS(SELECT 1 FROM v2.designated_admin a WHERE a.id=admin_id AND a.active AND a.auth_epoch=admin_epoch));
CREATE POLICY v2_broker_session_update ON v2.server_sessions FOR UPDATE TO v2_session_runtime USING(true) WITH CHECK(true);
GRANT SELECT(key_kind,key_digest,key_version,window_started_at,window_expires_at,attempts,blocked_until,version),
  INSERT(key_kind,key_digest,key_version,window_started_at,window_expires_at,attempts),
  UPDATE(window_started_at,window_expires_at,attempts,version)
  ON v2.auth_rate_counters TO v2_session_runtime;
CREATE POLICY v2_broker_rate_read ON v2.auth_rate_counters FOR SELECT TO v2_session_runtime USING(true);
CREATE POLICY v2_broker_rate_insert ON v2.auth_rate_counters FOR INSERT TO v2_session_runtime WITH CHECK(true);
CREATE POLICY v2_broker_rate_update ON v2.auth_rate_counters FOR UPDATE TO v2_session_runtime USING(true) WITH CHECK(true);
-- No DELETE, business/media/AI grant, owner role membership or V1 change.

-- Extend the business helper only after lease columns exist. Base authority draft
-- intentionally cannot reference these columns before this additive slice.
GRANT SELECT(refresh_lease_id,refresh_lease_expires_at) ON v2.server_sessions TO v2_operation_owner;
CREATE OR REPLACE FUNCTION v2.require_admin(p_session_digest bytea,p_csrf_digest bytea DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog
AS $function$
DECLARE account record; app_session record;
BEGIN
  IF p_session_digest IS NULL OR octet_length(p_session_digest)<>32 OR
    (p_csrf_digest IS NOT NULL AND octet_length(p_csrf_digest)<>32) THEN
    RAISE EXCEPTION 'Admin session unavailable' USING ERRCODE='28000';
  END IF;
  SELECT id,auth_epoch INTO account FROM v2.designated_admin
    WHERE singleton=1 AND active FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Admin session unavailable' USING ERRCODE='28000'; END IF;
  SELECT admin_id,admin_epoch,csrf_digest,revoked_at,idle_expires_at,absolute_expires_at,
    refresh_lease_id,refresh_lease_expires_at INTO app_session
    FROM v2.server_sessions WHERE token_digest=p_session_digest FOR SHARE;
  IF NOT FOUND OR app_session.admin_id<>account.id OR app_session.admin_epoch<>account.auth_epoch
    OR app_session.revoked_at IS NOT NULL OR app_session.idle_expires_at<=clock_timestamp()
    OR app_session.absolute_expires_at<=clock_timestamp()
    OR (app_session.refresh_lease_id IS NOT NULL AND
      (app_session.refresh_lease_expires_at IS NULL OR app_session.refresh_lease_expires_at<=clock_timestamp()))
    OR (p_csrf_digest IS NOT NULL AND app_session.csrf_digest<>p_csrf_digest) THEN
    RAISE EXCEPTION 'Admin session unavailable' USING ERRCODE='28000';
  END IF;
  RETURN account.id;
END
$function$;
ALTER FUNCTION v2.require_admin(bytea,bytea) OWNER TO v2_operation_owner;
REVOKE ALL ON FUNCTION v2.require_admin(bytea,bytea) FROM PUBLIC,anon,authenticated,service_role,v2_public_runtime,v2_admin_runtime;
GRANT EXECUTE ON FUNCTION v2.require_admin(bytea,bytea) TO v2_session_runtime;
REVOKE CREATE ON SCHEMA v2 FROM v2_operation_owner;
ROLLBACK;
