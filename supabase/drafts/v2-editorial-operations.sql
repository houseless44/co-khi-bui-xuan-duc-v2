-- Local disposable review artifact; no live execution approved. Requires content operations.
BEGIN;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='5s';
SET LOCAL lock_timeout='2s';
GRANT CREATE ON SCHEMA v2 TO v2_operation_owner;

CREATE TABLE v2.article_items(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 draft jsonb NOT NULL,
 visibility text NOT NULL DEFAULT 'draft' CHECK(visibility IN('draft','published','hidden')),
 deleted_at timestamptz,
 version bigint NOT NULL DEFAULT 1 CHECK(version>0),
 last_revision bigint NOT NULL DEFAULT 0 CHECK(last_revision>=0),
 current_revision bigint,
 first_published_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE v2.article_revisions(
 article_id uuid NOT NULL REFERENCES v2.article_items(id) ON DELETE RESTRICT,
 revision bigint NOT NULL CHECK(revision>0),
 document jsonb NOT NULL,
 PRIMARY KEY(article_id,revision)
);
ALTER TABLE v2.article_items ADD CONSTRAINT article_current_revision_fk FOREIGN KEY(id,current_revision) REFERENCES v2.article_revisions(article_id,revision) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE v2.article_slug_claims(
 slug text PRIMARY KEY CHECK(char_length(slug) BETWEEN 1 AND 120 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 article_id uuid NOT NULL REFERENCES v2.article_items(id) ON DELETE RESTRICT
);
ALTER TABLE v2.article_items OWNER TO v2_schema_owner;
ALTER TABLE v2.article_revisions OWNER TO v2_schema_owner;
ALTER TABLE v2.article_slug_claims OWNER TO v2_schema_owner;
ALTER TABLE v2.article_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.article_items FORCE ROW LEVEL SECURITY;
ALTER TABLE v2.article_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.article_revisions FORCE ROW LEVEL SECURITY;
ALTER TABLE v2.article_slug_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.article_slug_claims FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE v2.article_items,v2.article_revisions,v2.article_slug_claims FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT,UPDATE ON v2.article_items TO v2_operation_owner;
GRANT SELECT,INSERT ON v2.article_revisions TO v2_operation_owner;
GRANT SELECT,INSERT,UPDATE,DELETE ON v2.article_slug_claims TO v2_operation_owner;
CREATE POLICY operation_articles ON v2.article_items TO v2_operation_owner USING(true) WITH CHECK(true);
CREATE POLICY operation_article_revisions ON v2.article_revisions TO v2_operation_owner USING(true) WITH CHECK(true);
CREATE POLICY operation_article_slugs ON v2.article_slug_claims TO v2_operation_owner USING(true) WITH CHECK(true);

CREATE FUNCTION v2.validate_article(p jsonb,p_publish boolean DEFAULT false) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $fn$
DECLARE k text; lim integer; e jsonb; u text; host text;
BEGIN
 IF jsonb_typeof(p) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
 -- The contract has fourteen exact keys; no client revisions, dates or publication are accepted.
 IF (SELECT count(*) FROM jsonb_object_keys(p))<>14 OR NOT p ?& ARRAY['title','slug','summary','topic','image','imageAlt','imageCredit','sections','sources','seoTitle','seoDescription','relatedServiceIds','activityEvidence','activityVerified'] THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
 FOREACH k IN ARRAY ARRAY['title','slug','summary','topic','image','imageAlt','imageCredit','seoTitle','seoDescription','activityEvidence'] LOOP
  lim:=CASE k WHEN 'title' THEN 120 WHEN 'slug' THEN 120 WHEN 'summary' THEN 280 WHEN 'topic' THEN 30 WHEN 'image' THEN 512 WHEN 'imageAlt' THEN 180 WHEN 'imageCredit' THEN 240 WHEN 'seoTitle' THEN 70 WHEN 'seoDescription' THEN 160 ELSE 4000 END;
  IF jsonb_typeof(p->k) IS DISTINCT FROM 'string' OR p->>k<>v2.trim_text(p->>k) OR char_length(p->>k)>lim THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
 END LOOP;
 IF char_length(p->>'title')=0 OR p->>'slug' !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR p->>'topic' NOT IN('welding','roofing','gates','ceilings','preparation','workshop') OR jsonb_typeof(p->'activityVerified') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
 IF p->>'image'<>'' AND p->>'image' !~ '^/images/[A-Za-z0-9_-]+[.](jpe?g|png|webp)$' AND p->>'image' !~ '^/api/media/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
 IF jsonb_typeof(p->'sections') IS DISTINCT FROM 'array' OR jsonb_typeof(p->'sources') IS DISTINCT FROM 'array' OR jsonb_typeof(p->'relatedServiceIds') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(p->'sections')>12 OR jsonb_array_length(p->'sources')>8 OR jsonb_array_length(p->'relatedServiceIds')>5 THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
 FOR e IN SELECT value FROM jsonb_array_elements(p->'sections') LOOP
  IF jsonb_typeof(e) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(e))<>2 OR NOT e ?& ARRAY['heading','body'] OR jsonb_typeof(e->'heading') IS DISTINCT FROM 'string' OR jsonb_typeof(e->'body') IS DISTINCT FROM 'string' OR char_length(e->>'heading')>120 OR char_length(e->>'body')>4000 OR e->>'heading'<>v2.trim_text(e->>'heading') OR e->>'body'<>v2.trim_text(e->>'body') OR (p_publish AND (e->>'heading'='' OR e->>'body'='')) THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
 END LOOP;
 FOR e IN SELECT value FROM jsonb_array_elements(p->'sources') LOOP
  IF jsonb_typeof(e) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(e))<>2 OR NOT e ?& ARRAY['title','url'] OR jsonb_typeof(e->'title') IS DISTINCT FROM 'string' OR jsonb_typeof(e->'url') IS DISTINCT FROM 'string' OR char_length(e->>'title')>160 OR char_length(e->>'url')>1500 OR e->>'title'<>v2.trim_text(e->>'title') OR e->>'url'<>v2.trim_text(e->>'url') THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
  u:=e->>'url';
  IF u NOT IN('','/contact') THEN
   host:=lower(substring(u FROM '^https://([^/?#:]+)'));
   IF host IS NULL OR host !~ '^[a-z0-9][a-z0-9.-]*[.][a-z0-9-]+$' OR host ~ '(^|[.])(localhost|local|internal)$' OR host ~ '^[0-9.]+$' OR u ~ '^https://[^/]*[@:]' OR u ~ '[[:space:]\\]' THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
  END IF;
  IF p_publish AND (u='' OR e->>'title'='') THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
 END LOOP;
 FOR e IN SELECT value FROM jsonb_array_elements(p->'relatedServiceIds') LOOP
  IF jsonb_typeof(e) IS DISTINCT FROM 'string' OR e#>>'{}' !~ '^[A-Za-z0-9_-]{1,160}$' THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
 END LOOP;
 IF p_publish AND (p->>'summary'='' OR p->>'image'='' OR p->>'imageAlt'='' OR p->>'imageCredit'='' OR jsonb_array_length(p->'sections')=0 OR jsonb_array_length(p->'sources')=0 OR (p->>'topic'='workshop' AND (p->'activityVerified'<>'true'::jsonb OR p->>'activityEvidence'=''))) THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
END $fn$;

CREATE FUNCTION v2.article_document(p_id uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT jsonb_build_object('id',i.id,'draft',i.draft,'published',r.document,'visibility',i.visibility,'deletedAt',CASE WHEN i.deleted_at IS NULL THEN NULL ELSE to_char(i.deleted_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') END,'version',i.version,'lastRevision',i.last_revision,'firstPublishedAt',CASE WHEN i.first_published_at IS NULL THEN NULL ELSE to_char(i.first_published_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') END,'updatedAt',to_char(i.updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) FROM v2.article_items i LEFT JOIN v2.article_revisions r ON r.article_id=i.id AND r.revision=i.current_revision WHERE i.id=p_id
$fn$;
CREATE FUNCTION v2.claim_article_slug(p_id uuid,p_slug text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE claimant uuid;
BEGIN
 INSERT INTO v2.article_slug_claims(slug,article_id) VALUES(p_slug,p_id) ON CONFLICT(slug) DO NOTHING;
 SELECT article_id INTO claimant FROM v2.article_slug_claims WHERE slug=p_slug FOR UPDATE;
 IF claimant IS DISTINCT FROM p_id THEN RAISE EXCEPTION 'SLUG_CONFLICT' USING ERRCODE='23505'; END IF;
END $fn$;
CREATE FUNCTION v2.reconcile_article_slugs(p_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE draft_slug text; publication_slug text;
BEGIN
 SELECT i.draft->>'slug',r.document->>'slug' INTO draft_slug,publication_slug FROM v2.article_items i LEFT JOIN v2.article_revisions r ON r.article_id=i.id AND r.revision=i.current_revision WHERE i.id=p_id;
 PERFORM v2.claim_article_slug(p_id,draft_slug);
 DELETE FROM v2.article_slug_claims WHERE article_id=p_id AND slug<>draft_slug AND (publication_slug IS NULL OR slug<>publication_slug);
END $fn$;
CREATE FUNCTION v2.create_article(p_token bytea,p_csrf bytea,p_draft jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE id uuid:=gen_random_uuid();
BEGIN
 IF p_csrf IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE='28000'; END IF;
 PERFORM v2.require_admin(p_token,p_csrf); PERFORM v2.validate_article(p_draft,false);
 INSERT INTO v2.article_items(id,draft) VALUES(id,p_draft);
 PERFORM v2.reconcile_article_slugs(id); PERFORM v2.require_admin(p_token,p_csrf);
 RETURN v2.article_document(id);
END $fn$;
CREATE FUNCTION v2.mutate_article(p_token bytea,p_csrf bytea,p_id uuid,p_version bigint,p_action text,p_draft jsonb DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE item v2.article_items; stamp timestamptz; image_id uuid; asset_state text; public_draft jsonb;
BEGIN
 IF p_csrf IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE='28000'; END IF;
 PERFORM v2.require_admin(p_token,p_csrf);
 IF p_action IS NULL OR p_action NOT IN('save','publish','hide','trash','restore') OR (p_action<>'save' AND p_draft IS NOT NULL) THEN RAISE EXCEPTION 'INVALID_ACTION' USING ERRCODE='55000'; END IF;
 SELECT * INTO item FROM v2.article_items WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'CONTENT_UNAVAILABLE' USING ERRCODE='P0002'; END IF;
 IF item.version IS DISTINCT FROM p_version THEN RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE='40001'; END IF;
 IF (item.deleted_at IS NOT NULL)<>(p_action='restore') THEN RAISE EXCEPTION 'INVALID_ACTION' USING ERRCODE='55000'; END IF;
 stamp:=clock_timestamp();
 IF p_action='save' THEN
  PERFORM v2.validate_article(p_draft,false); PERFORM v2.claim_article_slug(p_id,p_draft->>'slug');
  UPDATE v2.article_items SET draft=p_draft WHERE id=p_id;
 ELSIF p_action='publish' THEN
  PERFORM v2.validate_article(item.draft,true);
  IF item.draft->>'image' LIKE '/api/media/%' THEN
   image_id:=substring(item.draft->>'image' FROM 12)::uuid;
   SELECT state INTO asset_state FROM v2.media_assets WHERE id=image_id FOR SHARE;
   IF asset_state IS DISTINCT FROM 'ready' THEN RAISE EXCEPTION 'MEDIA_UNAVAILABLE' USING ERRCODE='55000'; END IF;
  ELSIF NOT EXISTS(SELECT 1 FROM v2.static_media_allowlist WHERE path=item.draft->>'image' AND enabled) THEN RAISE EXCEPTION 'MEDIA_UNAVAILABLE' USING ERRCODE='55000'; END IF;
  public_draft:=(item.draft-'activityEvidence'-'activityVerified')||jsonb_build_object('id',p_id,'revision',item.last_revision+1,'publishedAt',to_char(coalesce(item.first_published_at,stamp) AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'updatedAt',to_char(stamp AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
  INSERT INTO v2.article_revisions(article_id,revision,document) VALUES(p_id,item.last_revision+1,public_draft);
  UPDATE v2.article_items SET current_revision=item.last_revision+1,last_revision=item.last_revision+1,first_published_at=coalesce(first_published_at,stamp),visibility='published' WHERE id=p_id;
 ELSIF p_action='hide' THEN UPDATE v2.article_items SET visibility='hidden' WHERE id=p_id;
 ELSIF p_action='trash' THEN UPDATE v2.article_items SET deleted_at=stamp WHERE id=p_id;
 ELSE UPDATE v2.article_items SET deleted_at=NULL,visibility='draft',current_revision=NULL WHERE id=p_id;
 END IF;
 UPDATE v2.article_items SET version=version+1,updated_at=stamp WHERE id=p_id;
 PERFORM v2.reconcile_article_slugs(p_id); PERFORM v2.require_admin(p_token,p_csrf);
 RETURN v2.article_document(p_id);
END $fn$;
CREATE FUNCTION v2.admin_article(p_token bytea,p_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE result jsonb;
BEGIN
 PERFORM v2.require_admin(p_token,NULL); result:=v2.article_document(p_id);
 IF result IS NULL THEN RAISE EXCEPTION 'CONTENT_UNAVAILABLE' USING ERRCODE='P0002'; END IF;
 RETURN result;
END $fn$;
CREATE FUNCTION v2.list_articles(p_token bytea,p_trash boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE result jsonb;
BEGIN
 PERFORM v2.require_admin(p_token,NULL);
 IF p_trash IS NULL THEN RAISE EXCEPTION 'INVALID_FILTER' USING ERRCODE='22023'; END IF;
 SELECT coalesce(jsonb_agg(v2.article_document(id) ORDER BY updated_at DESC,id),'[]'::jsonb) INTO result FROM v2.article_items WHERE (deleted_at IS NOT NULL)=p_trash;
 RETURN result;
END $fn$;
CREATE FUNCTION v2.read_articles() RETURNS SETOF jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT r.document FROM v2.article_items i JOIN v2.article_revisions r ON r.article_id=i.id AND r.revision=i.current_revision
 WHERE i.visibility='published' AND i.deleted_at IS NULL AND
 (EXISTS(SELECT 1 FROM v2.static_media_allowlist s WHERE s.path=r.document->>'image' AND s.enabled) OR EXISTS(SELECT 1 FROM v2.media_assets m WHERE m.state='ready' AND '/api/media/'||m.id::text=r.document->>'image'))
 ORDER BY i.first_published_at DESC,i.id
$fn$;
CREATE FUNCTION v2.article_public_media(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT EXISTS(SELECT 1 FROM v2.read_articles() d WHERE d->>'image'='/api/media/'||p_id::text)
$fn$;

ALTER FUNCTION v2.validate_article(jsonb,boolean) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.article_document(uuid) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.claim_article_slug(uuid,text) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.reconcile_article_slugs(uuid) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.create_article(bytea,bytea,jsonb) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.mutate_article(bytea,bytea,uuid,bigint,text,jsonb) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.admin_article(bytea,uuid) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.list_articles(bytea,boolean) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.read_articles() OWNER TO v2_operation_owner;
ALTER FUNCTION v2.article_public_media(uuid) OWNER TO v2_operation_owner;
REVOKE ALL ON FUNCTION v2.validate_article(jsonb,boolean),v2.article_document(uuid),v2.claim_article_slug(uuid,text),v2.reconcile_article_slugs(uuid),v2.create_article(bytea,bytea,jsonb),v2.mutate_article(bytea,bytea,uuid,bigint,text,jsonb),v2.admin_article(bytea,uuid),v2.list_articles(bytea,boolean),v2.read_articles(),v2.article_public_media(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION v2.create_article(bytea,bytea,jsonb),v2.mutate_article(bytea,bytea,uuid,bigint,text,jsonb),v2.admin_article(bytea,uuid),v2.list_articles(bytea,boolean) TO v2_admin_runtime;
GRANT EXECUTE ON FUNCTION v2.read_articles(),v2.article_public_media(uuid) TO v2_public_runtime;
REVOKE CREATE ON SCHEMA v2 FROM v2_operation_owner;
ROLLBACK;
