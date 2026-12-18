-- Offline recovery candidate. Preserve gallery columns, revisions and assets.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';

CREATE OR REPLACE FUNCTION v2.content_document(p_id uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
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

CREATE OR REPLACE FUNCTION v2.validate_draft(p jsonb) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $fn$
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

CREATE OR REPLACE FUNCTION v2.create_content(p_token bytea,p_csrf bytea,p_kind text,p_draft jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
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

CREATE OR REPLACE FUNCTION v2.save_content(p_token bytea,p_csrf bytea,p_id uuid,p_version bigint,p_draft jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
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

CREATE OR REPLACE FUNCTION v2.publish_content(p_token bytea,p_csrf bytea,p_id uuid,p_version bigint) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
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

CREATE OR REPLACE FUNCTION v2.read_public_content(p_kind text)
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

CREATE OR REPLACE FUNCTION v2.validate_article(p jsonb,p_publish boolean DEFAULT false) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $fn$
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

CREATE OR REPLACE FUNCTION v2.mutate_article(p_token bytea,p_csrf bytea,p_id uuid,p_version bigint,p_action text,p_draft jsonb DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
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

CREATE OR REPLACE FUNCTION v2.read_articles() RETURNS SETOF jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT r.document FROM v2.article_items i JOIN v2.article_revisions r ON r.article_id=i.id AND r.revision=i.current_revision
 WHERE i.visibility='published' AND i.deleted_at IS NULL AND
 (EXISTS(SELECT 1 FROM v2.static_media_allowlist s WHERE s.path=r.document->>'image' AND s.enabled) OR EXISTS(SELECT 1 FROM v2.media_assets m WHERE m.state='ready' AND '/api/media/'||m.id::text=r.document->>'image'))
 ORDER BY i.first_published_at DESC,i.id
$fn$;

CREATE OR REPLACE FUNCTION v2.article_public_media(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT EXISTS(SELECT 1 FROM v2.read_articles() d WHERE d->>'image'='/api/media/'||p_id::text)
$fn$;

CREATE OR REPLACE FUNCTION v2.media_is_public(p_id uuid) RETURNS boolean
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

ROLLBACK;
