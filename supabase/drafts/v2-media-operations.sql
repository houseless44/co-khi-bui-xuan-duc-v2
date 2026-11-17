-- Local operation-only media contract, NOT an approved migration. No live execution.
-- Requires v2-isolated-schema.sql + v2-authority-contract.sql disposable copies.
-- Also composes with content operations; never grants runtime table CRUD or owner membership.
BEGIN;
-- Provisioning only: required for ALTER FUNCTION OWNER without superuser.
GRANT CREATE ON SCHEMA v2 TO v2_operation_owner;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='5s';
SET LOCAL lock_timeout='2s';

-- Provisioning-only configuration. No row or enabled bucket is created by this draft.
CREATE TABLE v2.media_storage_config (
  singleton smallint PRIMARY KEY DEFAULT 1 CHECK(singleton=1),
  bucket_name text NOT NULL DEFAULT 'v2-media'
    CHECK(bucket_name ~ '^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$'),
  enabled boolean NOT NULL DEFAULT false
);
ALTER TABLE v2.media_storage_config OWNER TO v2_schema_owner;
ALTER TABLE v2.media_storage_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.media_storage_config FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE v2.media_storage_config FROM PUBLIC,anon,authenticated,service_role,
  v2_public_runtime,v2_admin_runtime,v2_session_runtime;
GRANT SELECT ON v2.media_storage_config TO v2_operation_owner;
CREATE POLICY operation_media_config_read ON v2.media_storage_config
  FOR SELECT TO v2_operation_owner USING(true);

GRANT SELECT ON v2.media_assets TO v2_operation_owner;
GRANT INSERT(id,created_by_admin_id,bucket_name,object_key,source_mime,upload_expires_at)
  ON v2.media_assets TO v2_operation_owner;
GRANT UPDATE(state,source_bytes,source_width,source_height,normalized_bytes,normalized_width,
  normalized_height,normalized_sha256,validated_at,version) ON v2.media_assets TO v2_operation_owner;
CREATE POLICY media_operation_insert ON v2.media_assets FOR INSERT TO v2_operation_owner WITH CHECK(true);
CREATE POLICY media_operation_update ON v2.media_assets FOR UPDATE TO v2_operation_owner USING(true) WITH CHECK(true);

CREATE FUNCTION v2.init_media(p_token bytea,p_csrf bytea,p_source_mime text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE admin_id uuid; asset_id uuid:=gen_random_uuid(); config_bucket text; expires_at timestamptz;
BEGIN
  IF p_csrf IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE='28000'; END IF;
  admin_id:=v2.require_admin(p_token,p_csrf);
  IF p_source_mime IS NULL OR p_source_mime NOT IN ('image/jpeg','image/png','image/webp') THEN
    RAISE EXCEPTION 'INVALID_MEDIA' USING ERRCODE='22023';
  END IF;
  SELECT bucket_name INTO config_bucket FROM v2.media_storage_config WHERE singleton=1 AND enabled;
  IF NOT FOUND THEN RAISE EXCEPTION 'MEDIA_DISABLED' USING ERRCODE='55000'; END IF;
  expires_at:=clock_timestamp()+interval '15 minutes';
  INSERT INTO v2.media_assets(id,created_by_admin_id,bucket_name,object_key,source_mime,upload_expires_at)
  VALUES(asset_id,admin_id,config_bucket,'v2/'||asset_id::text||'.webp',p_source_mime,expires_at);
  -- Clock-based authorization again after any insert wait; failure rolls back the reservation.
  IF v2.require_admin(p_token,p_csrf) IS DISTINCT FROM admin_id THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE='28000';
  END IF;
  RETURN jsonb_build_object('id',asset_id,'bucket',config_bucket,'objectKey','v2/'||asset_id::text||'.webp',
    'version',1,'uploadExpiresAt',to_char(expires_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
END $fn$;

-- Facts are supplied only by the trusted server's opaque verified-receipt boundary.
-- PostgreSQL cannot validate remote image bytes. This is not a public JSON upload endpoint.
CREATE FUNCTION v2.finalize_media(p_token bytea,p_csrf bytea,p_facts jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE admin_id uuid; item v2.media_assets; key text; field_value text; config_bucket text;
  asset_id uuid; expected_version bigint; changed bigint;
BEGIN
  IF p_csrf IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE='28000'; END IF;
  admin_id:=v2.require_admin(p_token,p_csrf);
  IF jsonb_typeof(p_facts) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'INVALID_MEDIA_FACTS' USING ERRCODE='22023';
  END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(p_facts))<>12 OR NOT p_facts ?& ARRAY[
    'id','version','bucket','objectKey','sourceMime','sourceBytes','sourceWidth','sourceHeight',
    'normalizedBytes','normalizedWidth','normalizedHeight','sha256'] THEN
    RAISE EXCEPTION 'INVALID_MEDIA_FACTS' USING ERRCODE='22023';
  END IF;
  FOREACH key IN ARRAY ARRAY['id','bucket','objectKey','sourceMime','sha256'] LOOP
    IF jsonb_typeof(p_facts->key) IS DISTINCT FROM 'string' THEN
      RAISE EXCEPTION 'INVALID_MEDIA_FACTS' USING ERRCODE='22023';
    END IF;
  END LOOP;
  IF (p_facts->>'id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    OR (p_facts->>'sha256') !~ '^[0-9a-f]{64}$'
    OR char_length(p_facts->>'bucket') NOT BETWEEN 3 AND 63
    OR char_length(p_facts->>'objectKey')>128
    OR (p_facts->>'sourceMime') NOT IN ('image/jpeg','image/png','image/webp') THEN
    RAISE EXCEPTION 'INVALID_MEDIA_FACTS' USING ERRCODE='22023';
  END IF;
  FOREACH key IN ARRAY ARRAY['version','sourceBytes','sourceWidth','sourceHeight','normalizedBytes','normalizedWidth','normalizedHeight'] LOOP
    field_value:=p_facts->>key;
    IF jsonb_typeof(p_facts->key) IS DISTINCT FROM 'number' OR field_value !~ '^[1-9][0-9]{0,15}$' THEN
      RAISE EXCEPTION 'INVALID_MEDIA_FACTS' USING ERRCODE='22023';
    END IF;
    IF (key='version' AND field_value::bigint>=9007199254740991)
      OR (key IN ('sourceBytes','normalizedBytes') AND field_value::bigint>2097152)
      OR (key IN ('sourceWidth','sourceHeight') AND field_value::bigint>8192)
      OR (key IN ('normalizedWidth','normalizedHeight') AND field_value::bigint>1800) THEN
      RAISE EXCEPTION 'INVALID_MEDIA_FACTS' USING ERRCODE='22023';
    END IF;
  END LOOP;
  IF (p_facts->>'sourceWidth')::bigint*(p_facts->>'sourceHeight')::bigint>20000000 THEN
    RAISE EXCEPTION 'INVALID_MEDIA_FACTS' USING ERRCODE='22023';
  END IF;
  asset_id:=(p_facts->>'id')::uuid; expected_version:=(p_facts->>'version')::bigint;
  SELECT bucket_name INTO config_bucket FROM v2.media_storage_config WHERE singleton=1 AND enabled;
  IF NOT FOUND THEN RAISE EXCEPTION 'MEDIA_DISABLED' USING ERRCODE='55000'; END IF;
  SELECT * INTO item FROM v2.media_assets WHERE id=asset_id FOR UPDATE;
  IF NOT FOUND OR item.created_by_admin_id IS DISTINCT FROM admin_id OR item.state<>'initiated'
    OR item.version IS DISTINCT FROM expected_version OR item.upload_expires_at<=clock_timestamp()
    OR item.bucket_name IS DISTINCT FROM config_bucket OR item.bucket_name IS DISTINCT FROM p_facts->>'bucket'
    OR item.object_key IS DISTINCT FROM p_facts->>'objectKey'
    OR item.source_mime IS DISTINCT FROM p_facts->>'sourceMime' THEN
    RAISE EXCEPTION 'MEDIA_CONFLICT' USING ERRCODE='40001';
  END IF;
  -- Lock wait may cross idle/absolute expiry. require_admin uses clock_timestamp, not transaction start.
  IF v2.require_admin(p_token,p_csrf) IS DISTINCT FROM admin_id THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE='28000';
  END IF;
  UPDATE v2.media_assets SET state='ready',source_bytes=(p_facts->>'sourceBytes')::integer,
    source_width=(p_facts->>'sourceWidth')::integer,source_height=(p_facts->>'sourceHeight')::integer,
    normalized_bytes=(p_facts->>'normalizedBytes')::integer,
    normalized_width=(p_facts->>'normalizedWidth')::integer,normalized_height=(p_facts->>'normalizedHeight')::integer,
    normalized_sha256=decode(p_facts->>'sha256','hex'),validated_at=clock_timestamp(),version=version+1
    WHERE id=asset_id AND state='initiated' AND version=expected_version AND upload_expires_at>clock_timestamp();
  GET DIAGNOSTICS changed=ROW_COUNT;
  IF changed<>1 THEN RAISE EXCEPTION 'MEDIA_CONFLICT' USING ERRCODE='40001'; END IF;
  RETURN jsonb_build_object('id',asset_id,'version',expected_version+1);
END $fn$;

CREATE FUNCTION v2.media_is_public(p_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM v2.media_assets m
    JOIN v2.media_storage_config c ON c.singleton=1 AND c.enabled AND c.bucket_name=m.bucket_name
    JOIN v2.publication_revisions p ON p.image_asset_id=m.id
    JOIN v2.content_items i ON i.id=p.content_id AND i.current_revision=p.revision AND i.kind=p.kind
    WHERE m.id=p_id AND m.state='ready' AND i.kind IN ('service','project')
      AND i.visibility='published' AND i.deleted_at IS NULL
  )
$fn$;

ALTER FUNCTION v2.init_media(bytea,bytea,text) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.finalize_media(bytea,bytea,jsonb) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.media_is_public(uuid) OWNER TO v2_operation_owner;
REVOKE ALL ON FUNCTION v2.init_media(bytea,bytea,text),v2.finalize_media(bytea,bytea,jsonb)
  FROM PUBLIC,anon,authenticated,service_role,v2_public_runtime,v2_session_runtime;
REVOKE ALL ON FUNCTION v2.media_is_public(uuid)
  FROM PUBLIC,anon,authenticated,service_role,v2_admin_runtime,v2_session_runtime;
GRANT EXECUTE ON FUNCTION v2.init_media(bytea,bytea,text),v2.finalize_media(bytea,bytea,jsonb) TO v2_admin_runtime;
GRANT EXECUTE ON FUNCTION v2.media_is_public(uuid) TO v2_public_runtime;
-- No bucket/account/provider mutation, no LOGIN/password, no V1 changes. Config remains disabled/absent.
REVOKE CREATE ON SCHEMA v2 FROM v2_operation_owner;
ROLLBACK;
