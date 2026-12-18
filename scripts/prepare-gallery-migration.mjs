// Offline only. Produces a reviewable additive migration; never connects to a database.
import { readFile, writeFile } from 'node:fs/promises';
const read = async (name) =>
  (await readFile(`supabase/drafts/${name}.sql`, 'utf8')).replaceAll('\r\n', '\n');
const content = await read('v2-content-operations');
const editorial = await read('v2-editorial-operations');
const authority = await read('v2-authority-contract');
const media = await read('v2-media-operations');
function fn(source, name) {
  const start = source.indexOf(`CREATE FUNCTION v2.${name}(`);
  if (start < 0) throw new Error(`Missing ${name}`);
  const body = source.slice(start);
  const delimiter = body.match(/AS (\$[a-z]+\$)/)?.[1];
  if (!delimiter) throw new Error(`Missing delimiter ${name}`);
  const end = body.indexOf(`${delimiter};`, body.indexOf(delimiter) + delimiter.length);
  return body
    .slice(0, end + delimiter.length + 1)
    .replace('CREATE FUNCTION', 'CREATE OR REPLACE FUNCTION');
}
function replace(source, before, after) {
  if (!source.includes(before)) throw new Error(`Missing replacement: ${before}`);
  return source.replace(before, after);
}
const blocks = [
  `-- CMS gallery candidate: OFFLINE TESTED ONLY, NOT APPROVED/APPLIED LIVE.
-- Existing primary image and legacy revisions remain unchanged. NULL means legacy fallback;
-- [] is an intentional empty gallery. No object deletion, role elevation or V1 changes.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
-- Temporary DDL ownership prerequisite, removed before the transaction ends.
GRANT CREATE ON SCHEMA v2 TO v2_operation_owner;

CREATE FUNCTION v2.valid_gallery(p jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE
SECURITY INVOKER SET search_path=pg_catalog AS $fn$
DECLARE e jsonb;
BEGIN
 IF p IS NULL THEN RETURN true; END IF;
 IF jsonb_typeof(p) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
 IF jsonb_array_length(p)>12 THEN RETURN false; END IF;
 FOR e IN SELECT jsonb_array_elements(p) LOOP
  IF jsonb_typeof(e) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(e))<>3 OR NOT e ?& ARRAY['src','alt','credit'] THEN RETURN false; END IF;
  IF jsonb_typeof(e->'src') IS DISTINCT FROM 'string' OR jsonb_typeof(e->'alt') IS DISTINCT FROM 'string' OR jsonb_typeof(e->'credit') IS DISTINCT FROM 'string' THEN RETURN false; END IF;
  IF char_length(e->>'src')>512 OR (e->>'src') !~ '^/(images/[A-Za-z0-9_-]+[.](jpe?g|png|webp)|api/media/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$'
   OR char_length(e->>'alt') NOT BETWEEN 1 AND 180 OR e->>'alt'<>v2.trim_text(e->>'alt')
   OR char_length(e->>'credit') NOT BETWEEN 1 AND 240 OR e->>'credit'<>v2.trim_text(e->>'credit') THEN RETURN false; END IF;
 END LOOP;
 RETURN (SELECT count(*)=count(DISTINCT entry->>'src') FROM jsonb_array_elements(p) AS entries(entry));
END $fn$;
ALTER FUNCTION v2.valid_gallery(jsonb) OWNER TO v2_operation_owner;
REVOKE ALL ON FUNCTION v2.valid_gallery(jsonb) FROM PUBLIC,anon,authenticated,service_role,v2_public_runtime,v2_admin_runtime,v2_session_runtime;

ALTER TABLE v2.content_drafts ADD COLUMN gallery jsonb CHECK(v2.valid_gallery(gallery));
ALTER TABLE v2.publication_revisions ADD COLUMN gallery jsonb CHECK(v2.valid_gallery(gallery));

CREATE FUNCTION v2.gallery_ready(p jsonb) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT v2.valid_gallery(p) AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(p,'[]'::jsonb)) e
 WHERE NOT EXISTS(SELECT 1 FROM v2.static_media_allowlist s WHERE s.path=e->>'src' AND s.enabled)
 AND NOT EXISTS(SELECT 1 FROM v2.media_assets m WHERE '/api/media/'||m.id::text=e->>'src' AND m.state='ready'))
$fn$;
CREATE FUNCTION v2.require_gallery_ready(p jsonb) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $fn$
BEGIN
 IF NOT v2.valid_gallery(p) THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;
 -- Share locks retain the publication/media invariant throughout the transaction.
 PERFORM m.id FROM v2.media_assets m JOIN jsonb_array_elements(coalesce(p,'[]'::jsonb)) e ON e->>'src'='/api/media/'||m.id::text ORDER BY m.id FOR SHARE OF m;
 IF NOT v2.gallery_ready(p) THEN RAISE EXCEPTION 'MEDIA_UNAVAILABLE' USING ERRCODE='55000'; END IF;
END $fn$;
ALTER FUNCTION v2.gallery_ready(jsonb) OWNER TO v2_operation_owner;
ALTER FUNCTION v2.require_gallery_ready(jsonb) OWNER TO v2_operation_owner;
REVOKE ALL ON FUNCTION v2.gallery_ready(jsonb),v2.require_gallery_ready(jsonb) FROM PUBLIC,anon,authenticated,service_role,v2_public_runtime,v2_admin_runtime,v2_session_runtime;
`,
];
let sql = fn(content, 'content_document');
sql = replace(
  sql,
  "'scope',d.scope,'sections',d.sections,'faqs',d.faqs)",
  "'scope',d.scope,'sections',d.sections,'faqs',d.faqs)||CASE WHEN d.gallery IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('gallery',d.gallery) END",
);
sql = replace(
  sql,
  '\'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"\')) END)',
  "'YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"'))||CASE WHEN p.gallery IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('gallery',p.gallery) END END)",
);
blocks.push(sql);
sql = fn(content, 'validate_draft');
sql = replace(sql, '<>9 OR', "<>(9+CASE WHEN p ? 'gallery' THEN 1 ELSE 0 END) OR");
sql = replace(
  sql,
  ' FOREACH key',
  " IF NOT v2.valid_gallery(p->'gallery') THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;\n FOREACH key",
);
blocks.push(sql);
sql = fn(content, 'create_content');
sql = replace(sql, 'scope,sections,faqs)', 'scope,sections,faqs,gallery)');
sql = replace(
  sql,
  "p_draft->'sections',p_draft->'faqs');",
  "p_draft->'sections',p_draft->'faqs',p_draft->'gallery');",
);
blocks.push(sql);
sql = fn(content, 'save_content');
sql = replace(
  sql,
  "faqs=p_draft->'faqs' WHERE",
  "faqs=p_draft->'faqs',gallery=p_draft->'gallery' WHERE",
);
blocks.push(sql);
sql = fn(content, 'publish_content');
sql = replace(
  sql,
  ' next_revision:=',
  ' PERFORM v2.require_gallery_ready(draft.gallery);\n next_revision:=',
);
sql = replace(sql, 'scope,sections,faqs)', 'scope,sections,faqs,gallery)');
sql = replace(
  sql,
  'draft.scope,draft.sections,draft.faqs);',
  'draft.scope,draft.sections,draft.faqs,draft.gallery);',
);
blocks.push(sql);
sql = fn(authority, 'read_public_content');
sql = replace(
  sql,
  '\'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"\'))\n',
  "'YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"'))||CASE WHEN p.gallery IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('gallery',p.gallery) END\n",
);
sql = replace(
  sql,
  '  ORDER BY p.published_at',
  '    AND v2.gallery_ready(p.gallery)\n  ORDER BY p.published_at',
);
blocks.push(sql);
sql = fn(editorial, 'validate_article');
sql = replace(sql, '<>14 OR', "<>(14+CASE WHEN p ? 'gallery' THEN 1 ELSE 0 END) OR");
sql = replace(
  sql,
  ' FOREACH k',
  " IF NOT v2.valid_gallery(p->'gallery') THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023'; END IF;\n FOREACH k",
);
blocks.push(sql);
sql = fn(editorial, 'mutate_article');
sql = replace(
  sql,
  '  public_draft:=',
  "  PERFORM v2.require_gallery_ready(item.draft->'gallery');\n  public_draft:=",
);
blocks.push(sql);
sql = fn(editorial, 'read_articles');
sql = replace(
  sql,
  ' ORDER BY i.first_published_at',
  " AND v2.gallery_ready(r.document->'gallery')\n ORDER BY i.first_published_at",
);
blocks.push(sql);
sql = fn(editorial, 'article_public_media');
sql = replace(
  sql,
  "d->>'image'='/api/media/'||p_id::text)",
  "d->>'image'='/api/media/'||p_id::text OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(d->'gallery','[]'::jsonb)) e WHERE e->>'src'='/api/media/'||p_id::text))",
);
blocks.push(sql);
sql = fn(media, 'media_is_public');
sql = replace(
  sql,
  'p.image_asset_id=m.id',
  "(p.image_asset_id=m.id OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(p.gallery,'[]'::jsonb)) e WHERE e->>'src'='/api/media/'||m.id::text))",
);
sql = replace(
  sql,
  "AND i.visibility='published' AND i.deleted_at IS NULL",
  "AND i.visibility='published' AND i.deleted_at IS NULL AND v2.gallery_ready(p.gallery)",
);
blocks.push(sql);
blocks.push(`-- CREATE OR REPLACE preserves ownership and grants on existing functions.
-- New helpers have no caller grants. No runtime role gains table access.
REVOKE CREATE ON SCHEMA v2 FROM v2_operation_owner;
ROLLBACK;`);
await writeFile('supabase/drafts/v2-gallery-operations.sql', blocks.join('\n\n') + '\n');
const recovery = [
  "-- Offline recovery candidate. Preserve gallery columns, revisions and assets.\nBEGIN;\nSET LOCAL lock_timeout='5s';\nSET LOCAL statement_timeout='60s';",
];
for (const [source, names] of [
  [
    content,
    ['content_document', 'validate_draft', 'create_content', 'save_content', 'publish_content'],
  ],
  [authority, ['read_public_content']],
  [editorial, ['validate_article', 'mutate_article', 'read_articles', 'article_public_media']],
  [media, ['media_is_public']],
])
  for (const name of names) recovery.push(fn(source, name));
recovery.push('ROLLBACK;');
await writeFile('supabase/drafts/v2-gallery-recovery.sql', recovery.join('\n\n') + '\n');
console.log('Offline gallery migration candidate generated; no database connection.');
