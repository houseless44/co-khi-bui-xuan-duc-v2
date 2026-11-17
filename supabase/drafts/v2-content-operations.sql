-- Local review artifact. Requires isolated schema + authority contract, not live approved.
-- No connection, auto-run hook, V1 mutation or runtime table grants. Tests use disposable copies.
BEGIN;
-- Provisioning only: required for ALTER FUNCTION OWNER without superuser.
GRANT CREATE ON SCHEMA v2 TO v2_operation_owner;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='5s';
SET LOCAL lock_timeout='2s';

CREATE TABLE v2.static_media_allowlist(
 path text PRIMARY KEY CHECK(path ~ '^/images/[A-Za-z0-9_-]+[.](jpe?g|png|webp)$'),
 source_reference text NOT NULL CHECK(char_length(btrim(source_reference)) BETWEEN 1 AND 2048),
 enabled boolean NOT NULL DEFAULT true
);
ALTER TABLE v2.static_media_allowlist OWNER TO v2_schema_owner;
ALTER TABLE v2.static_media_allowlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.static_media_allowlist FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE v2.static_media_allowlist FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON v2.static_media_allowlist TO v2_operation_owner;
CREATE POLICY operation_static_media ON v2.static_media_allowlist FOR SELECT TO v2_operation_owner USING(true);

GRANT SELECT,INSERT,UPDATE ON v2.content_items,v2.content_drafts TO v2_operation_owner;
GRANT SELECT,INSERT,UPDATE,DELETE ON v2.content_slug_claims TO v2_operation_owner;
GRANT SELECT,INSERT ON v2.publication_revisions TO v2_operation_owner;
GRANT SELECT ON v2.media_assets,v2.contact_requests TO v2_operation_owner;
GRANT UPDATE(status,version) ON v2.contact_requests TO v2_operation_owner;
GRANT INSERT ON v2.contact_requests TO v2_operation_owner;
GRANT SELECT,INSERT,UPDATE ON v2.contact_idempotency TO v2_operation_owner;
CREATE POLICY operation_contact_keys ON v2.contact_idempotency TO v2_operation_owner USING(true) WITH CHECK(true);
-- FOR SHARE requires UPDATE privilege on at least one column, never exposed to runtime.
GRANT UPDATE(state) ON v2.media_assets TO v2_operation_owner;
CREATE POLICY operation_content_items ON v2.content_items TO v2_operation_owner USING(true) WITH CHECK(true);
CREATE POLICY operation_content_drafts ON v2.content_drafts TO v2_operation_owner USING(true) WITH CHECK(true);
CREATE POLICY operation_content_claims ON v2.content_slug_claims TO v2_operation_owner USING(true) WITH CHECK(true);
CREATE POLICY operation_publications ON v2.publication_revisions TO v2_operation_owner USING(true) WITH CHECK(true);
CREATE POLICY operation_media ON v2.media_assets TO v2_operation_owner USING(true) WITH CHECK(true);
CREATE POLICY operation_contacts ON v2.contact_requests TO v2_operation_owner USING(true) WITH CHECK(true);

CREATE FUNCTION v2.trim_text(value text) RETURNS text LANGUAGE sql IMMUTABLE STRICT SECURITY INVOKER SET search_path=pg_catalog AS $fn$
 SELECT btrim(value,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF')
$fn$;

CREATE FUNCTION v2.content_document(p_id uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT jsonb_build_object('id',i.id,'kind',i.kind,'version',i.version,'visibility',i.visibility,
   'deletedAt',CASE WHEN i.deleted_at IS NULL THEN NULL ELSE to_char(i.deleted_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') END,
   'updatedAt',to_char(i.updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
   'draft',jsonb_build_object('title',d.title,'slug',d.slug,'summary',d.summary,'description',d.description,
     'category',d.category,'image',coalesce('/api/media/'||d.image_asset_id::text,d.image_static_path),
     'scope',d.scope,'sections',d.sections,'faqs',d.faqs),
   'published',CASE WHEN p.content_id IS NULL THEN NULL ELSE jsonb_build_object('id',i.id,'kind',i.kind,
     'revision',p.revision,'title',p.title,'slug',p.slug,'summary',p.summary,'description',p.description,
     'category',p.category,'image',coalesce('/api/media/'||p.image_asset_id::text,p.image_static_path),
     'scope',p.scope,'sections',p.sections,'faqs',p.faqs,
     'publishedAt',to_char(p.published_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) END)
 FROM v2.content_items i JOIN v2.content_drafts d ON d.content_id=i.id
 LEFT JOIN v2.publication_revisions p ON p.content_id=i.id AND p.revision=i.current_revision WHERE i.id=p_id
$fn$;

CREATE FUNCTION v2.validate_draft(p jsonb) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $fn$
DECLARE key text; max_length integer; value text;
BEGIN
 IF jsonb_typeof(p) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(p))<>9 OR NOT p ?& ARRAY['title','slug','summary','description','category','image','scope','sections','faqs']
 THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
 FOREACH key IN ARRAY ARRAY['title','slug','summary','description','category','image'] LOOP
   max_length:=CASE key WHEN 'title' THEN 120 WHEN 'slug' THEN 120 WHEN 'summary' THEN 280 WHEN 'description' THEN 6000 WHEN 'category' THEN 80 ELSE 512 END;
   value:=p->>key;
   IF jsonb_typeof(p->key) IS DISTINCT FROM 'string' OR value<>v2.trim_text(value) OR char_length(value) NOT BETWEEN 1 AND max_length
   THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
 END LOOP;
 IF (p->>'slug') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR
    ((p->>'image') !~ '^/images/[A-Za-z0-9_-]+[.](jpe?g|png|webp)$' AND
     (p->>'image') !~ '^/api/media/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
 THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
 IF jsonb_typeof(p->'scope') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(p->'scope')>12 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p->'scope') e WHERE jsonb_typeof(e)<>'string' OR char_length(v2.trim_text(e#>>'{}')) NOT BETWEEN 1 AND 280 OR (e#>>'{}')<>v2.trim_text(e#>>'{}'))
 OR NOT v2.valid_editorial(p->'sections','heading',120,'body',1200) OR NOT v2.valid_editorial(p->'faqs','question',200,'answer',900)
 THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
END $fn$;

CREATE FUNCTION v2.claim_content_slug(p_id uuid,p_slug text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE claimant uuid;
BEGIN
 INSERT INTO v2.content_slug_claims(slug,content_id) VALUES(p_slug,p_id) ON CONFLICT(slug) DO NOTHING;
 SELECT content_id INTO claimant FROM v2.content_slug_claims WHERE slug=p_slug FOR UPDATE;
 IF claimant IS DISTINCT FROM p_id THEN RAISE EXCEPTION 'SLUG_CONFLICT' USING ERRCODE='23505'; END IF;
END $fn$;
CREATE FUNCTION v2.reconcile_slugs(p_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE draft_slug text; publication_slug text;
BEGIN
 SELECT d.slug,p.slug INTO draft_slug,publication_slug FROM v2.content_items i JOIN v2.content_drafts d ON d.content_id=i.id
 LEFT JOIN v2.publication_revisions p ON p.content_id=i.id AND p.revision=i.current_revision WHERE i.id=p_id;
 PERFORM v2.claim_content_slug(p_id,draft_slug);
 DELETE FROM v2.content_slug_claims WHERE content_id=p_id AND slug<>draft_slug AND (publication_slug IS NULL OR slug<>publication_slug);
END $fn$;

CREATE FUNCTION v2.create_content(p_token bytea,p_csrf bytea,p_kind text,p_draft jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE admin_id uuid; content_id uuid:=gen_random_uuid(); image_id uuid;
BEGIN
 IF p_csrf IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE='28000'; END IF;
 admin_id:=v2.require_admin(p_token,p_csrf); PERFORM v2.validate_draft(p_draft);
 IF p_kind NOT IN('service','project') OR p_kind IS NULL THEN RAISE EXCEPTION 'INVALID_KIND' USING ERRCODE='22023'; END IF;
 IF p_draft->>'image' LIKE '/api/media/%' THEN image_id:=substring(p_draft->>'image' FROM 12)::uuid; END IF;
 INSERT INTO v2.content_items(id,kind) VALUES(content_id,p_kind);
 PERFORM v2.claim_content_slug(content_id,p_draft->>'slug');
 INSERT INTO v2.content_drafts(content_id,title,slug,summary,description,category,image_asset_id,image_static_path,scope,sections,faqs)
 VALUES(content_id,p_draft->>'title',p_draft->>'slug',p_draft->>'summary',p_draft->>'description',p_draft->>'category',image_id,
   CASE WHEN image_id IS NULL THEN p_draft->>'image' ELSE NULL END,ARRAY(SELECT jsonb_array_elements_text(p_draft->'scope')),p_draft->'sections',p_draft->'faqs');
 PERFORM v2.reconcile_slugs(content_id);
 -- Permission can expire while any write waits; rejecting here rolls back this entire statement.
 PERFORM v2.require_admin(p_token,p_csrf);
 RETURN v2.content_document(content_id);
END $fn$;

CREATE FUNCTION v2.save_content(p_token bytea,p_csrf bytea,p_id uuid,p_version bigint,p_draft jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE row v2.content_items; image_id uuid;
BEGIN
 IF p_csrf IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE='28000'; END IF;
 PERFORM v2.require_admin(p_token,p_csrf); PERFORM v2.validate_draft(p_draft);
 SELECT * INTO row FROM v2.content_items WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR row.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'CONTENT_UNAVAILABLE' USING ERRCODE='P0002'; END IF;
 IF row.version IS DISTINCT FROM p_version THEN RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE='40001'; END IF;
 PERFORM v2.claim_content_slug(p_id,p_draft->>'slug');
 IF p_draft->>'image' LIKE '/api/media/%' THEN image_id:=substring(p_draft->>'image' FROM 12)::uuid; END IF;
 UPDATE v2.content_drafts SET title=p_draft->>'title',slug=p_draft->>'slug',summary=p_draft->>'summary',description=p_draft->>'description',category=p_draft->>'category',
   image_asset_id=image_id,image_static_path=CASE WHEN image_id IS NULL THEN p_draft->>'image' ELSE NULL END,
   scope=ARRAY(SELECT jsonb_array_elements_text(p_draft->'scope')),sections=p_draft->'sections',faqs=p_draft->'faqs' WHERE content_id=p_id;
 PERFORM v2.reconcile_slugs(p_id);
 UPDATE v2.content_items SET version=version+1,updated_at=clock_timestamp() WHERE id=p_id;
 PERFORM v2.require_admin(p_token,p_csrf);
 RETURN v2.content_document(p_id);
END $fn$;

CREATE FUNCTION v2.admin_content(p_token bytea,p_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE document jsonb;
BEGIN
 PERFORM v2.require_admin(p_token,NULL); document:=v2.content_document(p_id);
 IF document IS NULL THEN RAISE EXCEPTION 'CONTENT_UNAVAILABLE' USING ERRCODE='P0002'; END IF;
 RETURN document;
END $fn$;

CREATE FUNCTION v2.list_contents(p_token bytea,p_kind text,p_trash boolean,p_limit integer DEFAULT 50,p_offset integer DEFAULT 0) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE result jsonb; total bigint;
BEGIN
 PERFORM v2.require_admin(p_token,NULL);
 IF p_kind IS NULL OR p_kind NOT IN('service','project') OR p_trash IS NULL OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 OR p_offset IS NULL OR p_offset<0 THEN RAISE EXCEPTION 'INVALID_FILTER' USING ERRCODE='22023'; END IF;
 SELECT count(*) INTO total FROM v2.content_items WHERE kind=p_kind AND (deleted_at IS NOT NULL)=p_trash;
 SELECT coalesce(jsonb_agg(document),'[]'::jsonb) INTO result FROM(SELECT v2.content_document(id) AS document FROM v2.content_items
 WHERE kind=p_kind AND (deleted_at IS NOT NULL)=p_trash ORDER BY updated_at DESC,id LIMIT p_limit OFFSET p_offset) q;
 RETURN jsonb_build_object('items',result,'total',total);
END $fn$;

CREATE FUNCTION v2.publish_content(p_token bytea,p_csrf bytea,p_id uuid,p_version bigint) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE item v2.content_items; draft v2.content_drafts; asset_state text; next_revision bigint;
BEGIN
 IF p_csrf IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE='28000'; END IF;
 PERFORM v2.require_admin(p_token,p_csrf);
 SELECT * INTO item FROM v2.content_items WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR item.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'CONTENT_UNAVAILABLE' USING ERRCODE='P0002'; END IF;
 IF item.version IS DISTINCT FROM p_version THEN RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE='40001'; END IF;
 SELECT * INTO STRICT draft FROM v2.content_drafts WHERE content_id=p_id;
 PERFORM v2.reconcile_slugs(p_id);
 IF draft.image_asset_id IS NOT NULL THEN
   SELECT state INTO asset_state FROM v2.media_assets WHERE id=draft.image_asset_id FOR SHARE;
   IF asset_state IS DISTINCT FROM 'ready' THEN RAISE EXCEPTION 'MEDIA_UNAVAILABLE' USING ERRCODE='55000'; END IF;
 ELSIF NOT EXISTS(SELECT 1 FROM v2.static_media_allowlist WHERE path=draft.image_static_path AND enabled) THEN
   RAISE EXCEPTION 'MEDIA_UNAVAILABLE' USING ERRCODE='55000';
 END IF;
 next_revision:=item.last_revision+1;
 INSERT INTO v2.publication_revisions(content_id,revision,kind,title,slug,summary,description,category,image_asset_id,image_static_path,scope,sections,faqs)
 VALUES(p_id,next_revision,item.kind,draft.title,draft.slug,draft.summary,draft.description,draft.category,draft.image_asset_id,draft.image_static_path,draft.scope,draft.sections,draft.faqs);
 UPDATE v2.content_items SET visibility='published',current_revision=next_revision,last_revision=next_revision,version=version+1,updated_at=clock_timestamp() WHERE id=p_id;
 PERFORM v2.reconcile_slugs(p_id);
 PERFORM v2.require_admin(p_token,p_csrf);
 RETURN v2.content_document(p_id);
END $fn$;

CREATE FUNCTION v2.transition_content(p_token bytea,p_csrf bytea,p_id uuid,p_version bigint,p_action text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE item v2.content_items;
BEGIN
 IF p_csrf IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE='28000'; END IF;
 PERFORM v2.require_admin(p_token,p_csrf);
 IF p_action IS NULL OR p_action NOT IN('hide','trash','restore') THEN RAISE EXCEPTION 'INVALID_ACTION' USING ERRCODE='22023'; END IF;
 SELECT * INTO item FROM v2.content_items WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'CONTENT_UNAVAILABLE' USING ERRCODE='P0002'; END IF;
 IF item.version IS DISTINCT FROM p_version THEN RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE='40001'; END IF;
 IF (item.deleted_at IS NOT NULL)<>(p_action='restore') THEN RAISE EXCEPTION 'INVALID_ACTION' USING ERRCODE='55000'; END IF;
 UPDATE v2.content_items SET visibility=CASE WHEN p_action='hide' THEN 'hidden' WHEN p_action='restore' THEN 'draft' ELSE visibility END,
   deleted_at=CASE WHEN p_action='trash' THEN clock_timestamp() WHEN p_action='restore' THEN NULL ELSE deleted_at END,
   current_revision=CASE WHEN p_action='restore' THEN NULL ELSE current_revision END,version=version+1,updated_at=clock_timestamp() WHERE id=p_id;
 PERFORM v2.reconcile_slugs(p_id);
 PERFORM v2.require_admin(p_token,p_csrf);
 RETURN v2.content_document(p_id);
END $fn$;

CREATE FUNCTION v2.contact_document(p_id uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT jsonb_build_object('id',id,'receipt',receipt,'name',name,'phone',phone_e164,'description',description,'location',location,'timeframe',timeframe,
  'serviceId',service_id,'serviceRevision',service_revision,'status',status,'version',version,
  'createdAt',to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  'serviceSnapshot',jsonb_build_object('id',service_id,'title',service_title,'slug',service_slug,'revision',service_revision,'summary',service_summary))
 FROM v2.contact_requests WHERE id=p_id
$fn$;
CREATE FUNCTION v2.contact_detail(p_token bytea,p_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE document jsonb;
BEGIN
 PERFORM v2.require_admin(p_token,NULL); document:=v2.contact_document(p_id);
 IF document IS NULL THEN RAISE EXCEPTION 'CONTACT_UNAVAILABLE' USING ERRCODE='P0002'; END IF;
 RETURN document;
END $fn$;
CREATE FUNCTION v2.list_contacts(p_token bytea,p_status text,p_limit integer DEFAULT 50,p_offset integer DEFAULT 0) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE result jsonb; total bigint;
BEGIN
 PERFORM v2.require_admin(p_token,NULL);
 IF p_limit NOT BETWEEN 1 AND 100 OR p_limit IS NULL OR p_offset<0 OR p_offset IS NULL OR (p_status IS NOT NULL AND p_status NOT IN('new','contacted','in_progress','completed','cancelled')) THEN RAISE EXCEPTION 'INVALID_FILTER' USING ERRCODE='22023'; END IF;
 SELECT count(*) INTO total FROM v2.contact_requests WHERE p_status IS NULL OR status=p_status;
 SELECT coalesce(jsonb_agg(document),'[]'::jsonb) INTO result FROM(SELECT v2.contact_document(id) AS document FROM v2.contact_requests
 WHERE p_status IS NULL OR status=p_status ORDER BY created_at DESC,id LIMIT p_limit OFFSET p_offset) q;
 RETURN jsonb_build_object('items',result,'total',total);
END $fn$;
CREATE FUNCTION v2.update_contact_status(p_token bytea,p_csrf bytea,p_id uuid,p_version bigint,p_status text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE row v2.contact_requests;
BEGIN
 IF p_csrf IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE='28000'; END IF;
 PERFORM v2.require_admin(p_token,p_csrf);
 IF p_status IS NULL OR p_status NOT IN('new','contacted','in_progress','completed','cancelled') THEN RAISE EXCEPTION 'INVALID_STATUS' USING ERRCODE='22023'; END IF;
 SELECT * INTO row FROM v2.contact_requests WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'CONTACT_UNAVAILABLE' USING ERRCODE='P0002'; END IF;
 IF row.version IS DISTINCT FROM p_version THEN RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE='40001'; END IF;
 UPDATE v2.contact_requests SET status=p_status,version=version+1 WHERE id=p_id;
 PERFORM v2.require_admin(p_token,p_csrf);
 RETURN v2.contact_document(p_id);
END $fn$;

CREATE FUNCTION v2.submit_contact(p_input jsonb,p_key_digest bytea,p_fingerprint bytea,p_key_version text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE entry v2.contact_idempotency; service v2.publication_revisions; identity_revision bigint; inserted_count bigint; request_id uuid:=gen_random_uuid(); public_service jsonb; receipt v2.contact_requests; key text;
BEGIN
 IF p_key_digest IS NULL OR octet_length(p_key_digest)<>32 OR p_fingerprint IS NULL OR octet_length(p_fingerprint)<>32 OR p_key_version IS NULL OR p_key_version !~ '^[A-Za-z0-9_-]{1,80}$'
 THEN RAISE EXCEPTION 'INVALID_SUBMISSION' USING ERRCODE='22023'; END IF;
 IF jsonb_typeof(p_input) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_SUBMISSION' USING ERRCODE='22023'; END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>7 OR NOT p_input ?& ARRAY['name','phone','serviceId','serviceRevision','description','location','timeframe'] THEN RAISE EXCEPTION 'INVALID_SUBMISSION' USING ERRCODE='22023'; END IF;
 FOREACH key IN ARRAY ARRAY['name','phone','serviceId','description','location','timeframe'] LOOP
   IF jsonb_typeof(p_input->key) IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'INVALID_SUBMISSION' USING ERRCODE='22023'; END IF;
   IF (p_input->>key)<>v2.trim_text(p_input->>key) THEN RAISE EXCEPTION 'INVALID_SUBMISSION' USING ERRCODE='22023'; END IF;
 END LOOP;
 IF char_length(p_input->>'name') NOT BETWEEN 1 AND 120 OR char_length(p_input->>'description') NOT BETWEEN 1 AND 2000 OR char_length(p_input->>'location')>160 OR char_length(p_input->>'timeframe')>160 THEN RAISE EXCEPTION 'INVALID_SUBMISSION' USING ERRCODE='22023'; END IF;
 IF jsonb_typeof(p_input->'serviceRevision') IS DISTINCT FROM 'number' OR (p_input->>'serviceRevision') !~ '^[1-9][0-9]*$' THEN RAISE EXCEPTION 'INVALID_SUBMISSION' USING ERRCODE='22023'; END IF;
 INSERT INTO v2.contact_idempotency(key_digest,payload_fingerprint,canonical_version,fingerprint_key_version,request_id)
 VALUES(p_key_digest,p_fingerprint,'v1',p_key_version,request_id) ON CONFLICT(key_digest) DO NOTHING;
 GET DIAGNOSTICS inserted_count=ROW_COUNT;
 SELECT * INTO STRICT entry FROM v2.contact_idempotency WHERE key_digest=p_key_digest FOR UPDATE;
 IF entry.fingerprint_key_version<>p_key_version OR entry.canonical_version<>'v1' THEN RAISE EXCEPTION 'REPLAY_UNAVAILABLE' USING ERRCODE='55000'; END IF;
 IF entry.payload_fingerprint<>p_fingerprint THEN RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT' USING ERRCODE='23505'; END IF;
 IF inserted_count=1 THEN
   SELECT current_revision INTO identity_revision FROM v2.content_items WHERE id=(p_input->>'serviceId')::uuid AND kind='service' AND visibility='published' AND deleted_at IS NULL FOR SHARE;
   IF NOT FOUND THEN RAISE EXCEPTION 'SERVICE_UNAVAILABLE' USING ERRCODE='55000'; END IF;
   SELECT * INTO STRICT service FROM v2.publication_revisions WHERE content_id=(p_input->>'serviceId')::uuid AND revision=identity_revision;
   SELECT document INTO public_service FROM v2.read_public_content('service') document WHERE document->>'id'=p_input->>'serviceId';
   IF public_service IS NULL THEN RAISE EXCEPTION 'SERVICE_UNAVAILABLE' USING ERRCODE='55000'; END IF;
   IF service.revision<>(p_input->>'serviceRevision')::bigint THEN RAISE EXCEPTION 'SERVICE_CHANGED' USING ERRCODE='55000',DETAIL=public_service::text; END IF;
   INSERT INTO v2.contact_requests(id,receipt,name,phone_e164,description,location,timeframe,service_id,service_revision,service_title,service_slug,service_summary)
   VALUES(request_id,gen_random_uuid(),p_input->>'name',p_input->>'phone',p_input->>'description',p_input->>'location',p_input->>'timeframe',service.content_id,service.revision,service.title,service.slug,service.summary);
 END IF;
 SELECT * INTO STRICT receipt FROM v2.contact_requests WHERE id=entry.request_id;
 RETURN jsonb_build_object('receipt',receipt.receipt,'createdAt',to_char(receipt.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
END $fn$;

-- Exact signatures only, revoke default PUBLIC EXECUTE in this same transaction.
ALTER FUNCTION v2.content_document(uuid) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.trim_text(text) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.validate_draft(jsonb) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.reconcile_slugs(uuid) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.claim_content_slug(uuid,text) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.create_content(bytea,bytea,text,jsonb) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.save_content(bytea,bytea,uuid,bigint,jsonb) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.admin_content(bytea,uuid) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.list_contents(bytea,text,boolean,integer,integer) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.publish_content(bytea,bytea,uuid,bigint) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.transition_content(bytea,bytea,uuid,bigint,text) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.contact_document(uuid) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.contact_detail(bytea,uuid) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.list_contacts(bytea,text,integer,integer) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.update_contact_status(bytea,bytea,uuid,bigint,text) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.submit_contact(jsonb,bytea,bytea,text) OWNER TO v2_operation_owner;
REVOKE ALL ON FUNCTION v2.content_document(uuid),v2.validate_draft(jsonb),v2.reconcile_slugs(uuid),v2.create_content(bytea,bytea,text,jsonb),v2.save_content(bytea,bytea,uuid,bigint,jsonb),v2.admin_content(bytea,uuid),v2.contact_document(uuid),v2.contact_detail(bytea,uuid),v2.list_contacts(bytea,text,integer,integer),v2.update_contact_status(bytea,bytea,uuid,bigint,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION v2.claim_content_slug(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION v2.trim_text(text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION v2.list_contents(bytea,text,boolean,integer,integer),v2.publish_content(bytea,bytea,uuid,bigint),v2.transition_content(bytea,bytea,uuid,bigint,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION v2.list_contents(bytea,text,boolean,integer,integer),v2.publish_content(bytea,bytea,uuid,bigint),v2.transition_content(bytea,bytea,uuid,bigint,text) TO v2_admin_runtime;
REVOKE ALL ON FUNCTION v2.submit_contact(jsonb,bytea,bytea,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION v2.submit_contact(jsonb,bytea,bytea,text) TO v2_public_runtime;
GRANT EXECUTE ON FUNCTION v2.create_content(bytea,bytea,text,jsonb),v2.save_content(bytea,bytea,uuid,bigint,jsonb),v2.admin_content(bytea,uuid),v2.contact_detail(bytea,uuid),v2.list_contacts(bytea,text,integer,integer),v2.update_contact_status(bytea,bytea,uuid,bigint,text) TO v2_admin_runtime;
REVOKE CREATE ON SCHEMA v2 FROM v2_operation_owner;
ROLLBACK;
