-- R02 / T11 DESIGN DRAFT, 2026-11-10. NOT AN APPROVED MIGRATION.
-- Executed only in disposable PGlite tests; not verified on live Supabase.
-- Never run against V1 under A/B1.
-- Read docs/infrastructure/v2-data-draft.md before reviewing this file.
-- Deliberately outside supabase/migrations; deliberately ends in ROLLBACK.
-- No roles, policies, runtime grants, operation functions, triggers, seed rows, or Storage/Auth changes.
-- CREATE SCHEMA must fail if v2 already exists; never merge into unknown objects.
BEGIN;
SET LOCAL search_path = pg_catalog;
SET LOCAL statement_timeout = '5s';
SET LOCAL lock_timeout = '2s';
CREATE SCHEMA v2;
REVOKE ALL ON SCHEMA v2 FROM PUBLIC, anon, authenticated, service_role;

-- One designated account, not a product role/multi-admin system. No FK to auth.users.
CREATE TABLE v2.designated_admin (
  singleton smallint PRIMARY KEY DEFAULT 1 CHECK (singleton = 1),
  id uuid NOT NULL UNIQUE,
  provider text NOT NULL CHECK (char_length(provider) BETWEEN 1 AND 80),
  provider_subject text NOT NULL CHECK (char_length(provider_subject) BETWEEN 1 AND 200),
  active boolean NOT NULL DEFAULT false,
  auth_epoch bigint NOT NULL DEFAULT 1 CHECK (auth_epoch > 0),
  updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (provider, provider_subject)
);

CREATE TABLE v2.server_sessions (
  token_digest bytea PRIMARY KEY CHECK (octet_length(token_digest) = 32),
  admin_id uuid NOT NULL REFERENCES v2.designated_admin (id) ON DELETE RESTRICT,
  admin_epoch bigint NOT NULL CHECK (admin_epoch > 0),
  csrf_digest bytea NOT NULL CHECK (octet_length(csrf_digest) = 32),
  -- Vetted AEAD envelope: provider credentials and recoverable CSRF material only.
  secret_envelope bytea NOT NULL CHECK (octet_length(secret_envelope) BETWEEN 1 AND 32768),
  key_version text NOT NULL CHECK (char_length(key_version) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at timestamptz NOT NULL,
  idle_expires_at timestamptz NOT NULL,
  absolute_expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  refresh_generation bigint NOT NULL DEFAULT 0 CHECK (refresh_generation >= 0),
  CHECK (last_seen_at >= created_at AND last_seen_at < absolute_expires_at),
  CHECK (absolute_expires_at > created_at AND absolute_expires_at <= created_at + interval '8 hours'),
  CHECK (idle_expires_at > last_seen_at AND idle_expires_at <= last_seen_at + interval '30 minutes'),
  CHECK (idle_expires_at <= absolute_expires_at),
  CHECK (revoked_at IS NULL OR revoked_at >= created_at)
);
CREATE INDEX server_sessions_expiry_idx ON v2.server_sessions (absolute_expires_at);

CREATE TABLE v2.auth_rate_counters (
  key_kind text NOT NULL CHECK (key_kind IN ('trusted_client', 'account')),
  key_digest bytea NOT NULL CHECK (octet_length(key_digest) = 32),
  key_version text NOT NULL CHECK (char_length(key_version) BETWEEN 1 AND 80),
  window_started_at timestamptz NOT NULL,
  window_expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 10),
  blocked_until timestamptz,
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  PRIMARY KEY (key_kind, key_digest, key_version),
  CHECK (window_expires_at > window_started_at),
  CHECK (window_expires_at <= window_started_at + interval '15 minutes')
);

-- Storage namespace metadata only. This does not create a bucket or an upload policy.
CREATE TABLE v2.media_assets (
  id uuid PRIMARY KEY,
  created_by_admin_id uuid NOT NULL REFERENCES v2.designated_admin (id) ON DELETE RESTRICT,
  bucket_name text NOT NULL CHECK (char_length(bucket_name) BETWEEN 1 AND 100),
  object_key text NOT NULL UNIQUE,
  state text NOT NULL DEFAULT 'initiated' CHECK (state IN ('initiated', 'ready', 'failed')),
  source_mime text NOT NULL CHECK (source_mime IN ('image/jpeg', 'image/png', 'image/webp')),
  source_bytes integer CHECK (source_bytes BETWEEN 1 AND 2097152),
  source_width integer CHECK (source_width BETWEEN 1 AND 8192),
  source_height integer CHECK (source_height BETWEEN 1 AND 8192),
  normalized_mime text NOT NULL DEFAULT 'image/webp' CHECK (normalized_mime = 'image/webp'),
  normalized_bytes integer CHECK (normalized_bytes > 0),
  normalized_width integer CHECK (normalized_width BETWEEN 1 AND 1800),
  normalized_height integer CHECK (normalized_height BETWEEN 1 AND 1800),
  normalized_sha256 bytea CHECK (normalized_sha256 IS NULL OR octet_length(normalized_sha256) = 32),
  created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  upload_expires_at timestamptz NOT NULL,
  validated_at timestamptz,
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  CHECK (object_key = 'v2/' || id::text || '.webp'),
  CHECK (source_width::bigint * source_height::bigint <= 20000000),
  CHECK (upload_expires_at > created_at AND upload_expires_at <= created_at + interval '2 hours'),
  CHECK (state <> 'ready' OR (
    source_bytes IS NOT NULL AND source_width IS NOT NULL AND source_height IS NOT NULL
    AND normalized_bytes IS NOT NULL AND normalized_width IS NOT NULL AND normalized_height IS NOT NULL
    AND normalized_sha256 IS NOT NULL AND validated_at IS NOT NULL
  ))
);

CREATE TABLE v2.content_items (
  id uuid PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('service', 'project')),
  visibility text NOT NULL DEFAULT 'draft' CHECK (visibility IN ('draft', 'published', 'hidden')),
  deleted_at timestamptz,
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  last_revision bigint NOT NULL DEFAULT 0 CHECK (last_revision >= 0),
  current_revision bigint,
  created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (id, kind),
  CHECK (current_revision IS NULL OR current_revision BETWEEN 1 AND last_revision),
  CHECK (visibility <> 'published' OR current_revision IS NOT NULL)
);

-- Pure shape validation only: no data access or elevated authority.
CREATE FUNCTION v2.valid_editorial(value jsonb, first_key text, first_limit integer,
  second_key text, second_limit integer)
RETURNS boolean LANGUAGE sql IMMUTABLE STRICT SECURITY INVOKER
SET search_path = pg_catalog
AS $validator$
  SELECT CASE WHEN jsonb_typeof(value) <> 'array' THEN false ELSE
    jsonb_array_length(value) <= 6 AND NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(value) AS element(entry)
      WHERE jsonb_typeof(entry) <> 'object'
        OR (SELECT count(*) FROM jsonb_object_keys(
          CASE WHEN jsonb_typeof(entry) = 'object' THEN entry ELSE '{}'::jsonb END)) <> 2
        OR jsonb_typeof(entry -> first_key) IS DISTINCT FROM 'string'
        OR jsonb_typeof(entry -> second_key) IS DISTINCT FROM 'string'
        OR char_length(btrim(entry ->> first_key)) NOT BETWEEN 1 AND first_limit
        OR char_length(btrim(entry ->> second_key)) NOT BETWEEN 1 AND second_limit
    ) END;
$validator$;
REVOKE ALL ON FUNCTION v2.valid_editorial(jsonb,text,integer,text,integer)
  FROM PUBLIC, anon, authenticated, service_role;

-- One owner per slug across drafts/current publications, including hidden/trash items.
-- Historical revisions do not FK to claims; operations may release inactive old slugs.
CREATE TABLE v2.content_slug_claims (
  slug text PRIMARY KEY CHECK (char_length(slug) BETWEEN 1 AND 120 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  content_id uuid NOT NULL REFERENCES v2.content_items (id) ON DELETE RESTRICT,
  UNIQUE (slug, content_id)
);

CREATE TABLE v2.content_drafts (
  content_id uuid PRIMARY KEY REFERENCES v2.content_items (id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  slug text NOT NULL,
  summary text NOT NULL CHECK (char_length(btrim(summary)) BETWEEN 1 AND 280),
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 6000),
  category text NOT NULL CHECK (char_length(btrim(category)) BETWEEN 1 AND 80),
  image_asset_id uuid REFERENCES v2.media_assets (id) ON DELETE RESTRICT,
  image_static_path text CHECK (image_static_path ~ '^/images/[A-Za-z0-9_-]+[.](jpe?g|png|webp)$'),
  scope text[] NOT NULL DEFAULT '{}',
  sections jsonb NOT NULL DEFAULT '[]',
  faqs jsonb NOT NULL DEFAULT '[]',
  FOREIGN KEY (slug, content_id) REFERENCES v2.content_slug_claims (slug, content_id),
  CHECK (num_nonnulls(image_asset_id, image_static_path) = 1),
  CHECK (cardinality(scope) <= 12 AND (cardinality(scope) = 0 OR array_ndims(scope) = 1)),
  CHECK (array_position(scope, NULL) IS NULL),
  -- The trusted boundary still canonicalizes Unicode whitespace with Zod.
  CHECK (v2.valid_editorial(sections, 'heading', 120, 'body', 1200)),
  CHECK (v2.valid_editorial(faqs, 'question', 200, 'answer', 900))
  -- Per-scope-item 1..280 trimmed characters still require the reviewed write operation.
);

CREATE TABLE v2.publication_revisions (
  content_id uuid NOT NULL,
  revision bigint NOT NULL CHECK (revision > 0),
  kind text NOT NULL CHECK (kind IN ('service', 'project')),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  slug text NOT NULL CHECK (char_length(slug) BETWEEN 1 AND 120 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  summary text NOT NULL CHECK (char_length(btrim(summary)) BETWEEN 1 AND 280),
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 6000),
  category text NOT NULL CHECK (char_length(btrim(category)) BETWEEN 1 AND 80),
  image_asset_id uuid REFERENCES v2.media_assets (id) ON DELETE RESTRICT,
  image_static_path text CHECK (image_static_path ~ '^/images/[A-Za-z0-9_-]+[.](jpe?g|png|webp)$'),
  scope text[] NOT NULL DEFAULT '{}',
  sections jsonb NOT NULL DEFAULT '[]',
  faqs jsonb NOT NULL DEFAULT '[]',
  published_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (content_id, revision),
  UNIQUE (content_id, revision, kind),
  FOREIGN KEY (content_id, kind) REFERENCES v2.content_items (id, kind) ON DELETE RESTRICT,
  CHECK (num_nonnulls(image_asset_id, image_static_path) = 1),
  CHECK (cardinality(scope) <= 12 AND (cardinality(scope) = 0 OR array_ndims(scope) = 1)),
  CHECK (array_position(scope, NULL) IS NULL),
  CHECK (v2.valid_editorial(sections, 'heading', 120, 'body', 1200)),
  CHECK (v2.valid_editorial(faqs, 'question', 200, 'answer', 900))
);
ALTER TABLE v2.content_items ADD CONSTRAINT content_current_revision_fk
  FOREIGN KEY (id, current_revision) REFERENCES v2.publication_revisions (content_id, revision)
  DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE v2.contact_requests (
  id uuid PRIMARY KEY,
  receipt uuid NOT NULL UNIQUE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  -- Canonical E.164 shape only. Maintained VN mobile/landline validation is not implemented by this regex.
  phone_e164 text NOT NULL CHECK (phone_e164 ~ '^[+][1-9][0-9]{1,14}$' AND phone_e164 LIKE '+84%'),
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 2000),
  location text NOT NULL DEFAULT '' CHECK (char_length(location) <= 160),
  timeframe text NOT NULL DEFAULT '' CHECK (char_length(timeframe) <= 160),
  service_id uuid NOT NULL,
  service_revision bigint NOT NULL,
  service_kind text NOT NULL DEFAULT 'service' CHECK (service_kind = 'service'),
  service_title text NOT NULL CHECK (char_length(service_title) BETWEEN 1 AND 120),
  service_slug text NOT NULL CHECK (char_length(service_slug) BETWEEN 1 AND 120 AND service_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  service_summary text NOT NULL CHECK (char_length(service_summary) BETWEEN 1 AND 280),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'in_progress', 'completed', 'cancelled')),
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (service_id, service_revision, service_kind)
    REFERENCES v2.publication_revisions (content_id, revision, kind) ON DELETE RESTRICT
);
CREATE INDEX contact_requests_status_created_idx ON v2.contact_requests (status, created_at DESC);

-- A deferred FK permits claiming the key before eligibility checks in the same transaction.
-- It prevents a key-only pending row from committing without its actual contact request.
CREATE TABLE v2.contact_idempotency (
  key_digest bytea PRIMARY KEY CHECK (octet_length(key_digest) = 32),
  payload_fingerprint bytea NOT NULL CHECK (octet_length(payload_fingerprint) = 32),
  canonical_version text NOT NULL CHECK (char_length(canonical_version) BETWEEN 1 AND 80),
  fingerprint_key_version text NOT NULL CHECK (char_length(fingerprint_key_version) BETWEEN 1 AND 80),
  request_id uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (request_id) REFERENCES v2.contact_requests (id) DEFERRABLE INITIALLY DEFERRED
);

-- No model/price is selected or seeded. These are immutable future provenance records.
CREATE TABLE v2.ai_price_profiles (
  id uuid PRIMARY KEY,
  model_id text NOT NULL CHECK (char_length(model_id) BETWEEN 1 AND 160),
  pricing_revision text NOT NULL CHECK (char_length(pricing_revision) BETWEEN 1 AND 160),
  pricing_reference text NOT NULL CHECK (char_length(pricing_reference) BETWEEN 1 AND 2048),
  input_usd_per_million numeric(18,9) NOT NULL CHECK (input_usd_per_million >= 0),
  output_usd_per_million numeric(18,9) NOT NULL CHECK (output_usd_per_million >= 0),
  max_input_tokens bigint NOT NULL CHECK (max_input_tokens > 0),
  max_output_tokens bigint NOT NULL CHECK (max_output_tokens > 0),
  reasoning_in_output_cap boolean NOT NULL CHECK (reasoning_in_output_cap),
  paid_tools_enabled boolean NOT NULL DEFAULT false CHECK (NOT paid_tools_enabled),
  verified_at timestamptz NOT NULL,
  CHECK (input_usd_per_million + output_usd_per_million > 0)
);

CREATE TABLE v2.ai_budget_account (
  singleton smallint PRIMARY KEY DEFAULT 1 CHECK (singleton = 1),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency = 'USD'),
  enabled boolean NOT NULL DEFAULT false,
  reconciliation_required boolean NOT NULL DEFAULT false,
  internal_ceiling_micro_usd bigint NOT NULL DEFAULT 4000000 CHECK (internal_ceiling_micro_usd BETWEEN 0 AND 4000000),
  spent_micro_usd bigint NOT NULL DEFAULT 0 CHECK (spent_micro_usd >= 0),
  reserved_micro_usd bigint NOT NULL DEFAULT 0 CHECK (reserved_micro_usd >= 0),
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  CHECK (spent_micro_usd + reserved_micro_usd <= internal_ceiling_micro_usd)
);

CREATE TABLE v2.ai_budget_attempts (
  id uuid PRIMARY KEY,
  account_id smallint NOT NULL DEFAULT 1 REFERENCES v2.ai_budget_account (singleton) ON DELETE RESTRICT,
  operation_id uuid NOT NULL,
  attempt_number integer NOT NULL CHECK (attempt_number > 0),
  price_profile_id uuid NOT NULL REFERENCES v2.ai_price_profiles (id) ON DELETE RESTRICT,
  reservation_micro_usd bigint NOT NULL CHECK (reservation_micro_usd > 0),
  actual_micro_usd bigint CHECK (actual_micro_usd >= 0),
  observed_charge_micro_usd bigint CHECK (observed_charge_micro_usd >= 0),
  state text NOT NULL DEFAULT 'reserved' CHECK (state IN ('reserved', 'dispatched', 'uncertain', 'settled')),
  provider_request_id text CHECK (char_length(provider_request_id) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  dispatched_at timestamptz,
  settled_at timestamptz,
  settlement_evidence text CHECK (char_length(settlement_evidence) BETWEEN 1 AND 1000),
  UNIQUE (operation_id, attempt_number),
  UNIQUE (provider_request_id),
  CHECK (state NOT IN ('dispatched', 'uncertain') OR dispatched_at IS NOT NULL),
  CHECK ((state = 'settled') = (settled_at IS NOT NULL)),
  CHECK (state <> 'settled' OR (actual_micro_usd IS NOT NULL AND actual_micro_usd <= reservation_micro_usd AND settlement_evidence IS NOT NULL))
);

-- Initial deny-all: no policies and no runtime privileges. FORCE RLS is defense in depth;
-- it cannot restrain a superuser/BYPASSRLS role or an owner able to change the DDL.
ALTER TABLE v2.designated_admin ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.designated_admin FORCE ROW LEVEL SECURITY;
ALTER TABLE v2.server_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.server_sessions FORCE ROW LEVEL SECURITY;
ALTER TABLE v2.auth_rate_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.auth_rate_counters FORCE ROW LEVEL SECURITY;
ALTER TABLE v2.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.media_assets FORCE ROW LEVEL SECURITY;
ALTER TABLE v2.content_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.content_items FORCE ROW LEVEL SECURITY;
ALTER TABLE v2.content_slug_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.content_slug_claims FORCE ROW LEVEL SECURITY;
ALTER TABLE v2.content_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.content_drafts FORCE ROW LEVEL SECURITY;
ALTER TABLE v2.publication_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.publication_revisions FORCE ROW LEVEL SECURITY;
ALTER TABLE v2.contact_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.contact_requests FORCE ROW LEVEL SECURITY;
ALTER TABLE v2.contact_idempotency ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.contact_idempotency FORCE ROW LEVEL SECURITY;
ALTER TABLE v2.ai_price_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.ai_price_profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE v2.ai_budget_account ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.ai_budget_account FORCE ROW LEVEL SECURITY;
ALTER TABLE v2.ai_budget_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2.ai_budget_attempts FORCE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA v2 FROM PUBLIC, anon, authenticated, service_role;

-- REVIEW ARTIFACT ONLY. A separately reviewed migration would need a different entry point.
ROLLBACK;
