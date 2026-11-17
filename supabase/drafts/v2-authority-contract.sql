-- Local authority-contract draft only. NOT an approved live migration.
-- Requires a disposable copy of v2-isolated-schema.sql. Never run under A/B1 live.
-- Creates new isolated roles; a collision must fail, never adopt an existing role.
-- Ends ROLLBACK; only test code commits an in-memory copy.
BEGIN;
SET LOCAL search_path = pg_catalog;
SET LOCAL statement_timeout = '5s';
SET LOCAL lock_timeout = '2s';

CREATE ROLE v2_schema_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
CREATE ROLE v2_operation_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
CREATE ROLE v2_public_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
CREATE ROLE v2_admin_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
CREATE ROLE v2_session_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;

-- Provisioning-only membership must precede ownership transfer on non-superuser PostgreSQL.
GRANT v2_schema_owner,v2_operation_owner TO CURRENT_USER WITH INHERIT TRUE, SET TRUE;

-- Ownership is not granted to runtime or operation owner. No runtime membership.
ALTER SCHEMA v2 OWNER TO v2_schema_owner;
ALTER TABLE v2.designated_admin OWNER TO v2_schema_owner;
ALTER TABLE v2.server_sessions OWNER TO v2_schema_owner;
ALTER TABLE v2.auth_rate_counters OWNER TO v2_schema_owner;
ALTER TABLE v2.media_assets OWNER TO v2_schema_owner;
ALTER TABLE v2.content_items OWNER TO v2_schema_owner;
ALTER TABLE v2.content_slug_claims OWNER TO v2_schema_owner;
ALTER TABLE v2.content_drafts OWNER TO v2_schema_owner;
ALTER TABLE v2.publication_revisions OWNER TO v2_schema_owner;
ALTER TABLE v2.contact_requests OWNER TO v2_schema_owner;
ALTER TABLE v2.contact_idempotency OWNER TO v2_schema_owner;
ALTER TABLE v2.ai_price_profiles OWNER TO v2_schema_owner;
ALTER TABLE v2.ai_budget_account OWNER TO v2_schema_owner;
ALTER TABLE v2.ai_budget_attempts OWNER TO v2_schema_owner;
ALTER FUNCTION v2.valid_editorial(jsonb,text,integer,text,integer) OWNER TO v2_schema_owner;

REVOKE ALL ON SCHEMA v2 FROM PUBLIC,anon,authenticated,service_role;
GRANT USAGE ON SCHEMA v2 TO v2_operation_owner,v2_public_runtime,v2_admin_runtime,v2_session_runtime;
-- Temporary owner-transfer capability; revoked before the draft transaction ends.
GRANT CREATE ON SCHEMA v2 TO v2_operation_owner;
GRANT EXECUTE ON FUNCTION v2.valid_editorial(jsonb,text,integer,text,integer) TO v2_operation_owner;

-- Function owner gets only columns used here, and row-lock UPDATE privileges.
GRANT SELECT(singleton,id,active,auth_epoch), UPDATE(id) ON v2.designated_admin TO v2_operation_owner;
GRANT SELECT(token_digest,admin_id,admin_epoch,csrf_digest,revoked_at,idle_expires_at,absolute_expires_at),
  UPDATE(token_digest,revoked_at,version) ON v2.server_sessions TO v2_operation_owner;
GRANT SELECT(version) ON v2.server_sessions TO v2_operation_owner;
CREATE POLICY v2_admin_binding_read ON v2.designated_admin FOR SELECT TO v2_operation_owner USING(true);
CREATE POLICY v2_admin_binding_lock ON v2.designated_admin FOR UPDATE TO v2_operation_owner USING(true) WITH CHECK(true);
CREATE POLICY v2_session_binding_read ON v2.server_sessions FOR SELECT TO v2_operation_owner USING(true);
CREATE POLICY v2_session_binding_write ON v2.server_sessions FOR UPDATE TO v2_operation_owner USING(true) WITH CHECK(true);

CREATE FUNCTION v2.require_admin(p_session_digest bytea,p_csrf_digest bytea DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog
AS $function$
DECLARE account record; app_session record;
BEGIN
  IF p_session_digest IS NULL OR octet_length(p_session_digest)<>32 OR
    (p_csrf_digest IS NOT NULL AND octet_length(p_csrf_digest)<>32) THEN
    RAISE EXCEPTION 'Admin session unavailable' USING ERRCODE='28000';
  END IF;
  -- Global lock order: designated-admin first, then app session; keep until caller COMMIT.
  SELECT id,auth_epoch INTO account FROM v2.designated_admin
    WHERE singleton=1 AND active FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Admin session unavailable' USING ERRCODE='28000'; END IF;
  SELECT admin_id,admin_epoch,csrf_digest,revoked_at,idle_expires_at,absolute_expires_at
    INTO app_session FROM v2.server_sessions WHERE token_digest=p_session_digest FOR SHARE;
  IF NOT FOUND OR app_session.admin_id<>account.id OR app_session.admin_epoch<>account.auth_epoch
    OR app_session.revoked_at IS NOT NULL OR app_session.idle_expires_at<=clock_timestamp()
    OR app_session.absolute_expires_at<=clock_timestamp()
    OR (p_csrf_digest IS NOT NULL AND app_session.csrf_digest<>p_csrf_digest) THEN
    RAISE EXCEPTION 'Admin session unavailable' USING ERRCODE='28000';
  END IF;
  RETURN account.id;
END
$function$;
ALTER FUNCTION v2.require_admin(bytea,bytea) OWNER TO v2_operation_owner;
REVOKE ALL ON FUNCTION v2.require_admin(bytea,bytea) FROM PUBLIC,anon,authenticated,service_role,v2_public_runtime,v2_admin_runtime;
-- Broker may check a session; business runtimes can only reach helper through reviewed operations.
GRANT EXECUTE ON FUNCTION v2.require_admin(bytea,bytea) TO v2_session_runtime;

GRANT SELECT(id,kind,visibility,deleted_at,current_revision) ON v2.content_items TO v2_operation_owner;
GRANT SELECT ON v2.publication_revisions TO v2_operation_owner;
GRANT SELECT(id,state) ON v2.media_assets TO v2_operation_owner;
CREATE POLICY v2_projection_identity ON v2.content_items FOR SELECT TO v2_operation_owner USING(true);
CREATE POLICY v2_projection_revision ON v2.publication_revisions FOR SELECT TO v2_operation_owner USING(true);
CREATE POLICY v2_projection_asset ON v2.media_assets FOR SELECT TO v2_operation_owner USING(true);

CREATE FUNCTION v2.read_public_content(p_kind text)
RETURNS SETOF jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog
AS $function$
BEGIN
  IF p_kind IS NULL OR p_kind NOT IN ('service','project') THEN
    RAISE EXCEPTION 'Invalid content kind' USING ERRCODE='22023';
  END IF;
  RETURN QUERY SELECT jsonb_build_object(
    'id',i.id,'kind',i.kind,'revision',p.revision,'title',p.title,'slug',p.slug,
    'summary',p.summary,'description',p.description,'category',p.category,
    'image',CASE WHEN p.image_asset_id IS NULL THEN p.image_static_path ELSE '/api/media/'||p.image_asset_id::text END,
    'scope',p.scope,'sections',p.sections,'faqs',p.faqs,
    'publishedAt',to_char(p.published_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
  FROM v2.content_items i JOIN v2.publication_revisions p
    ON p.content_id=i.id AND p.revision=i.current_revision AND p.kind=i.kind
  WHERE i.kind=p_kind AND i.visibility='published' AND i.deleted_at IS NULL
    AND (p.image_asset_id IS NULL OR EXISTS(SELECT 1 FROM v2.media_assets m WHERE m.id=p.image_asset_id AND m.state='ready'))
  ORDER BY p.published_at DESC,i.id;
END
$function$;
ALTER FUNCTION v2.read_public_content(text) OWNER TO v2_operation_owner;
REVOKE ALL ON FUNCTION v2.read_public_content(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION v2.read_public_content(text) TO v2_public_runtime;

-- No LOGIN/password, business CRUD grant, provider bootstrap, bucket or V1 change.
-- No ALTER DEFAULT PRIVILEGES: only exact new function signatures are granted/revoked.
REVOKE CREATE ON SCHEMA v2 FROM v2_operation_owner;
ROLLBACK;
