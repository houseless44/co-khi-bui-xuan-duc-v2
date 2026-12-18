-- BLOCKED, separate Storage template, NOT part of the six-source migration candidate.
-- Local disposable simulation only. B2 not granted; never apply to configured target.
-- Requires the isolated schema, authority and media drafts; actual Storage helper,
-- object owner column, role grants and ALL existing permissive policies require target gates.
BEGIN;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='5s';
SET LOCAL lock_timeout='2s';
GRANT CREATE ON SCHEMA v2 TO v2_operation_owner;

-- Provisioning only; no identity, bucket, enabled state or account is seeded.
-- A machine reader is not another product administrator. JWT remains server-held.
CREATE TABLE v2.storage_reader_binding (
  singleton smallint PRIMARY KEY DEFAULT 1 CHECK(singleton=1),
  provider_subject uuid NOT NULL UNIQUE,
  enabled boolean NOT NULL DEFAULT false
);
ALTER TABLE v2.storage_reader_binding OWNER TO v2_schema_owner;
ALTER TABLE v2.storage_reader_binding ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.storage_reader_binding FORCE ROW LEVEL SECURITY;
REVOKE ALL ON v2.storage_reader_binding FROM PUBLIC,anon,authenticated,service_role,
  v2_public_runtime,v2_admin_runtime,v2_session_runtime;
GRANT SELECT ON v2.storage_reader_binding TO v2_operation_owner;
CREATE POLICY storage_reader_operation_read ON v2.storage_reader_binding
  FOR SELECT TO v2_operation_owner USING(true);
-- Bootstrap/recovery authority only. Runtime roles must never inherit schema ownership.
-- FORCE RLS applies to the NOLOGIN owner too; this policy permits scoped provisioning.
CREATE POLICY storage_reader_provisioning_owner ON v2.storage_reader_binding
  FOR ALL TO v2_schema_owner USING(true) WITH CHECK(true);
GRANT SELECT(provider,provider_subject) ON v2.designated_admin TO v2_operation_owner;
-- Use the verified auth.uid() extraction contract without requiring grant authority
-- over the managed auth schema/function. Only the Storage server supplies this context.

CREATE FUNCTION v2.storage_object_allowed(p_bucket text,p_key text,p_owner text,p_insert boolean)
RETURNS boolean LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM v2.media_assets m
    JOIN v2.media_storage_config c ON c.singleton=1 AND c.enabled AND c.bucket_name=m.bucket_name
    CROSS JOIN (SELECT coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),
      nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid AS subject) jwt
    WHERE m.bucket_name=p_bucket AND m.object_key=p_key AND jwt.subject IS NOT NULL
    AND (
      EXISTS(SELECT 1 FROM v2.designated_admin a
        WHERE a.singleton=1 AND a.active AND a.provider='supabase'
        AND a.provider_subject=jwt.subject::text
        AND (NOT p_insert OR (m.created_by_admin_id=a.id AND p_owner=jwt.subject::text
          AND m.state='initiated' AND m.upload_expires_at>clock_timestamp())))
      OR (NOT p_insert AND m.state='ready'
        AND EXISTS(SELECT 1 FROM v2.storage_reader_binding r
          WHERE r.singleton=1 AND r.enabled AND r.provider_subject=jwt.subject)
        AND (v2.media_is_public(m.id) OR v2.article_public_media(m.id)))
    )
  )
$fn$;
ALTER FUNCTION v2.storage_object_allowed(text,text,text,boolean) OWNER TO v2_operation_owner;
REVOKE ALL ON FUNCTION v2.storage_object_allowed(text,text,text,boolean)
  FROM PUBLIC,anon,authenticated,service_role,v2_public_runtime,v2_admin_runtime,v2_session_runtime;
GRANT USAGE ON SCHEMA v2 TO authenticated;
GRANT EXECUTE ON FUNCTION v2.storage_object_allowed(text,text,text,boolean) TO authenticated;

-- Official operation allowlist excludes list/sign/copy; no guessed operation identifiers.
-- https://supabase.com/docs/guides/storage/security/access-control
CREATE POLICY v2_storage_object_read ON storage.objects FOR SELECT TO authenticated USING (
  storage.allow_any_operation(ARRAY['object.get_authenticated_info','object.get_authenticated'])
  AND v2.storage_object_allowed(bucket_id,name,owner_id,false)
);
CREATE POLICY v2_storage_object_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  v2.storage_object_allowed(bucket_id,name,owner_id,true)
);
-- Deliberately no UPDATE/DELETE policy, upsert or signed URL capability.
-- Existing V1 permissive OR policies can override these restrictions: BLOCKED until inventoried.
REVOKE CREATE ON SCHEMA v2 FROM v2_operation_owner;
ROLLBACK;
