# V2 data draft — R02 / reviewable T11 portion

Status: **proposed, executed only in disposable local PostgreSQL WASM, not an approved migration**. Prepared 2026-11-10 under A; local verification updated 2026-11-16. B2 database/Storage/Auth writes and B4 paid AI remain unapproved. No live database connection was made for this work. This document does not select a live database adapter or mark live T11 complete.

Artifact: [v2-isolated-schema.sql](../../supabase/drafts/v2-isolated-schema.sql). It is outside `supabase/migrations`, has no automatic runner, and ends with `ROLLBACK`. That ending is an additional review guard, not permission to execute DDL in the shared project. No native PostgreSQL executable was found in PATH. `tests/unit/sql-schema.test.ts` now executes this DDL with `@electric-sql/pglite@0.5.16` in disposable in-memory PostgreSQL WASM: the exact artifact rolls back, while a test-only committed copy exercises constraints, editorial round-trip, declared forced RLS, explicit privilege denials and failed-commit rollback. This is not live Supabase verification, multi-session concurrency, process-crash recovery or application operation testing. Local TypeScript/domain tests alone remain insufficient SQL evidence.

The draft preserves ADR-0001's conditional preference for separate V2 resources in the existing project. [R01](supabase-inventory.md) observed `contact_writer`, seven-column V1 contacts, status `new`, and no `public.admin_profiles`. That credential has no observed schema CREATE permission and is unsuitable for provisioning V2. Its column grants were not inventoried. This draft never changes `public.contact_requests`, V1 roles/grants/policies, Auth settings, or existing Storage resources, and does not rerun V1 migrations 001/002.

## Data model

| Draft table | Purpose | Important limit |
|---|---|---|
| `v2.designated_admin` | At most one configured provider identity, active flag, authorization epoch | No account is created or activated; provider identity must be verified server-side |
| `v2.server_sessions` | Hashed opaque IDs, CSRF digest, encrypted secret envelope, bounded expiries and refresh generation | Encryption/key custody and serialized refresh are not implemented by columns |
| `v2.auth_rate_counters` | Shared trusted-client/account counters with keyed digests | Trustworthy client identification, atomic increments and account backoff are not implemented |
| `v2.media_assets` | Private bucket/key metadata, validated source bounds, normalized WebP checksum and readiness | No bucket, files, signed capabilities or Storage policies are created |
| `v2.content_items` | Stable service/project identity, visibility/trash flag, optimistic version, active and highest revision | Monotonic revision allocation and lifecycle transitions need controlled transactions |
| `v2.content_slug_claims` | Unique slug ownership across entities/kinds | Operations must retain claims for drafts/current pointers, including hidden/trash |
| `v2.content_drafts` | Mutable working copy independent of publication | At most one draft row per identity; creation must ensure one actually exists |
| `v2.publication_revisions` | Full publication snapshots keyed by identity/revision | No runtime update/delete authority may be granted; table declaration alone is not immutability enforcement |
| `v2.contact_requests` | Explicitly submitted contact fields, five-status/version state, limited immutable service snapshot | No transcript, raw phone, private AI context, customer edit/delete or public detail interface |
| `v2.contact_idempotency` | Unique key digest, canonical payload fingerprint/version, request reference | Deferred FK prevents committed key-only rows; replay semantics still need an operation |
| `v2.ai_price_profiles` | Frozen model, pricing provenance, token caps and text-only conditions | No model/pricing profile is selected or populated |
| `v2.ai_budget_account` | Singleton internal USD ledger with spent/reserved counters and disabled default | Row CHECK covers counters, not their agreement with attempt rows or actual provider bills |
| `v2.ai_budget_attempts` | Separate reservation/state/evidence for every upstream attempt | No calls, automatic retries, reconciliation worker or release operation is provided |

UUIDs are supplied by trusted server code; no sequence or extension installation is required by the draft. All FKs stay within V2. The admin subject is an opaque verified provider identity, with no dependency on `auth.users` rows or direct `auth.uid()` assumptions. Dates are `timestamptz`; authoritative expiry checks must use current database wall-clock time rather than a transaction-start timestamp during long operations.

Publication/contact FKs retain referenced revisions after edits, hide, trash, and restore. Media FKs retain files' metadata while drafts or historical revisions refer to them. Retaining these records is not a customer-facing version-history or permanent-delete feature.

## Structural guarantees versus missing enforcement

DDL expresses primary/unique keys, foreign keys, status/kind vocabularies, field-size bounds, one designated admin, positive versions, media dimension/pixel metadata bounds, and the internal budget counter ceiling. The active revision FK belongs to the same content identity; contact revision FKs additionally require service kind. Deferred FKs permit transactional construction while requiring valid references at commit. These mechanisms follow PostgreSQL's [CREATE TABLE contract](https://www.postgresql.org/docs/17/sql-createtable.html).

It does **not** prove that snapshots equal server-selected revisions, that revisions/media are immutable, that only ready media can publish, that highest revisions never reset, that slug claims match every active pointer, or that budget counters equal outstanding attempts. No trigger or operation function currently implements those rules. No runtime has any granted entry point.

The draft now stores bounded `sections` and `faqs` JSONB in both drafts and publication revisions. The immutable, security-invoker shape validator `v2.valid_editorial` requires at most six objects with exactly the two permitted string fields; section lengths are 120/1200 and FAQ lengths 200/900. Its EXECUTE privilege is revoked from browser/service roles and PUBLIC; it has a fixed `pg_catalog` search path and no table access. Publication operations are still absent.

Boundary validation must still reject unknown fields, trim Unicode whitespace, enforce each scope item's 1–280 characters and at most 12 items, validate Vietnam mobile/landline numbers with maintained metadata, and enforce raw phone length ≤40 before canonicalization. SQL phone regex is a storage-shape check, not a replacement phone validator. Text CHECKs use coarse SQL trimming; they do not reproduce every Zod rule. Static image paths require the trusted bundled-asset allowlist/existence check, not arbitrary local fetches.

## Required transaction contracts

These are implementation requirements for a later separately reviewed adapter, not SQL functions supplied in this draft. Use bounded transaction-local statement/lock/idle timeouts and verify actual settings; R01 showed pooler startup overrides did not take effect. Never hold a database transaction open during provider HTTP, image decoding, Storage HTTP, or other unbounded I/O.

### Common lock order

Within operations needing them, acquire: designated admin → app session → contact idempotency entry → content identities in UUID order → media rows in UUID order → slug claims in slug order → budget account → budget attempt. Independent operations skip irrelevant classes. Authorization revocation uses the same admin/session order. Do not lock a different entity simply to report that its slug is already owned. Multi-item work, if later introduced, must follow the same order.

Retry deadlocks/serialization failures only as a whole bounded transaction, preserving the original intent/version/idempotency key. Never catch an SQL failure and continue using an aborted transaction. An ambiguous commit is not an authorization to repeat a write under a new key/version.

### CMS create, save, publish, hide, trash, restore

1. Check the verified server session against the active designated admin/epoch. Lock identity before reading/comparing its optimistic `version`; stale versions return conflict without changing either working copy or publication.
2. Create identity, slug claim and draft atomically, with `visibility=draft`, no active revision, version 1. For saves, validate canonical draft and acquire its new slug claim before replacing the working copy. Preserve the old active publication and its slug claim.
3. Publish revalidates the stored draft, locks/checks referenced media is ready and immutable, and verifies bundled illustrations through the trusted adapter. Under the identity lock allocate exactly `last_revision+1`, insert an immutable full revision, update active pointer/visibility/highest counter/version together, and commit. Insert/pointer failure leaves the previous publication active. Runtime cannot accept a client-supplied revision number or publication payload.
4. Hide or trash locks the same identity and advances the optimistic version. Public queries require `visibility='published' AND deleted_at IS NULL`, joined to `current_revision`; a non-null old pointer alone never permits access. Chat receives service revisions only.
5. Restore requires a trashed item, clears `deleted_at` and `current_revision`, sets Draft, and advances version. Retain `last_revision` and all historical/contact-referenced revisions. A subsequent publish allocates a larger revision.
6. Keep claims for current working slug and retained current pointer even when hidden/trashed. Release an old claim only when neither draft nor retained current pointer uses it. Historical snapshots preserve the old slug as data without requiring it remain an active route or reserved forever. The current pointer's claim is an operation invariant, not an FK provided here.

No CMS hard-delete operation is supplied. Unknown save/publish outcome requires reloading the identity/version/current publication and reconciling intent; do not silently repeat publication after a conflict. Cache invalidation or response headers must preserve eligibility after a committed mutation; schema design does not implement Next.js cache behavior.

### Contact submission and idempotency

Use one short READ COMMITTED transaction and a stable random key (16–100 allowed characters, generated once per submission intent). Validate/canonicalize the exact allowed form fields first. Use an explicit versioned canonical field order including normalized phone, service ID/revision, description and optional blanks. Store a keyed payload fingerprint; store the key as a digest. Key material stays outside the database. Canonicalization/fingerprint key rotation must retain replay compatibility for all retained entries, or fail closed rather than treating old keys as new.

1. Generate a tentative request UUID. Try inserting the key/fingerprint/tentative-request entry using `ON CONFLICT (key_digest) DO NOTHING`. The request FK is deferred until commit. A competing insert waits for the prior transaction; follow it with a separate `SELECT ... FOR UPDATE` statement so READ COMMITTED observes the committed winner.
2. For an existing entry, compare the version-correct canonical fingerprint **before checking present service visibility/revision**. Equal payload returns only the stored request's receipt and creation time. Different payload returns conflict. The narrow replay operation must never return contact fields. A completed request remains replayable after hide/trash/publication changes.
3. For a newly claimed entry, lock the service identity using the same lock mode/protocol that serializes publish/hide/trash. Recheck kind, visibility, trash flag and active revision after acquiring the lock. Changed revision returns `SERVICE_CHANGED` with the current public service for explicit customer review; hidden/trash returns unavailable. Roll back the tentative key on failure.
4. Copy only ID/title/slug/revision/summary from the locked server-selected publication into the request, set status New/version 1 and receipt, and insert the contact. No transcript or arbitrary JSON field is accepted. Commit the request and key together. Deferred FK prevents a key-only row committing; the unique key prevents two committed contacts for one intent.
5. Return success only after commit. On uncertain response, replay the original key and payload. No scheduled idempotency expiry is proposed: keep entries with their requests until separately approved cleanup. Do not make replay contingent on the service remaining public.

Only authenticated admin operations may list/detail/filter contacts. Status writes compare version and alter status/version only; the five-value CHECK does not decide a transition graph or reopen policy. Preserve historical snapshots and customer fields. A rollback must leave every component unchanged.

### Sessions, authorization and recovery

Validate a provider result server-side, then match the configured active subject; no signup/auto-provisioning. Issue a new cryptographically random app token, persist only its digest, and encrypt provider credentials/recoverable CSRF material with a vetted authenticated-encryption implementation and externally held versioned keys. The 32 KiB envelope bound is a proposed deployment parameter requiring provider-size validation, not observed compatibility. No plaintext tokens belong in logs, SQL parameters captured by telemetry, backups exports or reports.

Every protected operation rechecks session digest, revocation, `clock_timestamp()` against both idle/absolute expiries, and active admin plus matching epoch. Starting limits are 30-minute idle and 8-hour absolute; touching a session must not extend the absolute limit. Subject replacement/deactivation increments epoch and revokes existing sessions under the shared lock order. Do not infer admin identity merely from the SQL operation role or a caller-supplied GUC.

Serialize refresh per session with generation/fencing; do not hold a row transaction open around provider HTTP. A later result must not overwrite a newer credential generation or revive a revoked session. The exact vetted refresh coordinator/provider rotation-recovery behavior is still unselected. Unknown refresh state denies access until safely resolved. Restoring a database backup must not resurrect sessions: revoke/epoch-bump before reopening service. Key loss denies access; it does not justify plaintext fallback.

Reserve login attempts atomically before password/provider work; limit trusted-client attempts to 10/15 minutes with bounded account-aware backoff and no permanent account lock. Store keyed client/account digests, not raw IP/email. Failed shared-store availability denies login. Trust proxy metadata only after hosting's actual trusted-proxy chain is established. Cleanup must be bounded and cannot reset a live limiter window simply because a worker restarts.

Logout invalidates the app session and clears the cookie/private UI; provider/global V1 session settings are not changed. Lost revocation response must not claim verified logout while the server session may remain valid. CSRF byte-length/constant-time checks, Origin checks, HttpOnly/Secure/SameSite cookies, server-only tokens and no-store private responses remain BFF responsibilities.

### Media readiness and delivery

This draft describes private V2 Storage metadata, not the currently implemented local `.artifacts` filesystem adapter. A separately authorized adapter must create isolated private resources and prove scoped Storage authority without V1 object access. Use a fresh UUID-derived object key, no upsert/overwrite, for every replacement. Signed upload capabilities are temporary bearer credentials with an acknowledged two-hour residual; logout cannot be assumed to revoke an already issued capability.

Before marking ready, reauthorize completion, verify draft ownership (the single designated admin), uploaded byte count ≤2 MiB, MIME/content agreement, JPEG/PNG/WebP decoding, dimensions ≤8192 each and total ≤20 MP. Normalize to bounded metadata-free WebP, verify checksum and Storage overwrite behavior. Metadata columns merely record these results. If any check or external write is uncertain, leave the asset ineligible. Never publish an initiated/failed asset.

Public media delivery checks a current public revision referencing the asset on each new request; draft preview checks the app session. Do not expose private read credentials/signed download URLs, shared CDN caching or optimizer routes bypassing this gate. Previously downloaded bytes and already-started responses cannot be revoked. Keep files referenced by historical revisions; soft trash never physically deletes them. Failed/unreferenced upload cleanup remains a separately authorized retention operation, not an automatic consequence of this DDL.

### Budget reservation, dispatch and settlement

No account/profile row is seeded; default is disabled and the app remains mock-only. Before any future real call, B4 must authorize it and a verified immutable model/pricing profile must bound the entire permitted text request, including maximum input, output/reasoning and provider billing conditions. No paid tools; implicit SDK retries disabled. A profile that cannot provide an enforceable conservative cost bound is unusable.

1. Lock the singleton account and reject missing/disabled/frozen/reconciliation-required state. Calculate worst-case micro-USD using exact numeric arithmetic and upward rounding. With USD-per-million prices, `ceil(input_cap*input_price + output_cap*output_price)` gives micro-USD before any additional applicable charge allowance. Treat cached input conservatively at the uncached rate unless an equally safe bound is proven.
2. Under the account lock, ensure `spent + reserved + worst_case <= internal_ceiling`, insert a new attempt and increment reserved in one transaction. Record a separate attempt/reservation for every actual retry. Account-row CHECK alone does not maintain attempt aggregates.
3. Commit reservation before outbound HTTP. Fence/mark dispatch before issuing exactly one attempt; on crash between dispatch marking and known provider outcome, retain the entire reservation. Do not claim exactly-once provider execution from a database transaction.
4. Settle once under account→attempt locks using verified usage and frozen pricing, transfer actual charge to spent, release only proven excess, record evidence and settle state atomically. Unknown usage/timeouts/restarts keep the reservation. Never release because an HTTP timeout, lease or reservation age elapsed. A never-dispatched cancellation needs fencing proving no stale worker can still dispatch; otherwise keep it uncertain.
5. If observed charges exceed the reserved bound, retain evidence in `observed_charge_micro_usd`, set reconciliation-required/disable the account and stop dispatch. Do not force a settlement past its bound or silently discard the discrepancy. Reconciliation needs external billing evidence and must not lower counters merely to fit the ceiling.

The internal CHECK caps tracked amounts at USD 4.00; Owner's future ceiling is USD 5.00. The margin does not establish coverage of taxes, unrelated account spend, price changes or platform billing behavior. Separate application attribution and a fresh billing/access assessment are still required. Never use this schema or the local reference ledger as a live billing guarantee. Store token/cost/request-ID evidence only; no prompts, responses or contact PII are required for the ledger.

## ACL and execution boundary

Every proposed table enables and forces RLS. There are no policies or runtime grants. Explicit revokes apply only to the new V2 schema/tables and `PUBLIC`, `anon`, `authenticated`, `service_role`; no global/default privileges are edited. PostgreSQL documents [default-deny without policies and privileged-role exceptions](https://www.postgresql.org/docs/17/ddl-rowsecurity.html), and [scoped REVOKE semantics](https://www.postgresql.org/docs/17/sql-revoke.html). FORCE RLS cannot restrain a superuser/BYPASSRLS role or an owner able to change DDL, and RLS does not cover operations such as TRUNCATE. Schema naming alone provides no security boundary.

The result intentionally provides **no live functionality** until separate review selects non-owner/no-BYPASSRLS authorities and narrow policies/operations. No role is created here. Required authority separation is between public publication reads, submit/replay-only contact operations, designated-admin CMS/contact actions, and session/budget maintenance; this is infrastructure isolation for one admin, not a multi-role product. Browser roles need no direct table access by default. Never grant a public form authority SELECT on customer tables, publication mutation, session secrets or ledger spending controls.

Before any B2 execution, inventory the chosen creator's default and inherited privileges, column/function EXECUTE grants, existing event triggers, search paths, ownership and exposed schemas. The draft's known-role revokes are not proof that no other inherited/custom role receives access. Later functions, if chosen, need explicit EXECUTE revocation, fixed trusted search path, identity binding and least-privilege ownership; no SECURITY DEFINER shortcut is approved by this draft. Direct PostgreSQL connections do not automatically populate Supabase JWT context or `auth.uid()`.

## Recovery, retention and verification gates

- Keep the draft separate from any approved migration. Select a dedicated reviewed migration authority and prove target/schema ownership before generating a deployment entry point. Do not run as V1 `contact_writer`, create fallback roles, edit V1 guards or disable RLS to get to green.
- Before writes are authorized, review locks, deferred FKs, shared-project event/default privileges and resource limits against live metadata. Record a V1 schema/ACL/Auth invariant baseline without customer rows. No schema takeover or automatic `DROP ... CASCADE` rollback is permitted.
- Once separately authorized, test the SQL on a disposable compatible PostgreSQL target first, then perform cross-role/row-policy tests with synthetic data: publication/save rollback, stale versions, hide/trash versus submit, restored monotonic revisions, slug conflicts, duplicate concurrent keys, replay after service removal and lost commit responses.
- Verify denied public private-data access, scoped media reads, provider/session expiry and refresh/revocation races, login counter concurrency, aggregate budget consistency, duplicate settlement, unknown usage and restart reconciliation. New grants must be tested using actual runtime SQL roles and JWT/identity context, never owner connections.
- Recovery must preserve key/request correspondence, historical revision/media FKs and unsettled budget reservations. A stale restored budget can undercount calls made after backup: keep AI disabled until externally reconciled. Do not reset a ledger, expire unknown reservations or regenerate contact keys to regain availability.
- The earlier 14-day trial retention after confirmed acceptance remains a proposal requiring explicit approval. It is not implemented here. Session eligibility expires on time even if cleanup has not run. Bound eventual session/counter retention independently; approve operator purge and backup/cache treatment before retaining real contact data. B5 is not granted; no deletion job is supplied.
- Do not enable publication reads or mutation functions while only part of a future migration is installed. A reviewed rollback plan should disable V2 entry points and preserve evidence/data, leaving V1 unchanged. Physical destruction or live resource cleanup is a separate decision.

Reviewable draft portion is complete when the model and transaction/ACL/recovery requirements have been reviewed. It does not satisfy live database/Auth/Storage/AI acceptance criteria, and no acceptance status is changed by these files.
