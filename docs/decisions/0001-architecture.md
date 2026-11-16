# ADR-0001 — Kiến trúc V1.0
Status: **Accepted baseline**, Owner Codex conversation09/11/2026. Starting parameters approved for design/test, NOT live validation.

## Context / decision
Seven modules/75AC, target19/11 without reduced quality. Next.js AppRouterTS server runtime; shadcn/ui tailored EngineeringCorporate; Tailwind/semanticCSS variables; ReactHookForm/Zod; server-only DAL with separate public/admin DTOs; Vitest/Playwright.
Next16.x stable supported patch/Node24 supported patch pinned after compatibility/security check. No canary; no Express/Redux/ReactRouter/TanStackQuery by default. Vercel candidate, no account yet.
Vite remained viable; Next consolidates server/public/CMS, not because indexing is required. Cache/server-client/runtime complexity remains.

## Data
Prefer isolated V2 resources in same Supabase project conditional B1 inventory. Namespace alone is not security. Preserve V1 tables/roles/grants/policies/startup guard; inspect inherited/default/function privileges.
Stable content identities, mutable working draft, immutable publication revision/active pointer. Hide/trash gates every public read; restore Draft.
Optimistic version check for save/publish; publication transaction. Contact checks availability/revision and snapshot consistently with publication/hide/trash; revision changed requires customer recheck.
Idempotency key+normalized payload fingerprint+minimal receipt; same key/different payload conflicts, replay cannot expose contact detail. Retain until approved request cleanup.
No public read-contact API; runtime least privilege, never owner/migration/BYPASSRLS/service_role public form.

## Auth
SupabaseAuth preferred provider conditional compatibility, V2 active-admin allowlist. Server-held opaque-cookie app session; hash session ID, protect/encrypt provider credentials server-side. Per-session refresh coordination, V2 revoke on logout, no shared Auth setting changes.
Cookie HttpOnly/Secure/explicitSameSite + origin/CSRF defenses, per-endpoint permission, no shared caching private data. DB role≠end-user identity.
Start: idle30min, absolute8h, login10attempts/15min trusted-proxy IP; bounded account backoff, no permanent lockout, unavailable counters fail closed.
Provider/session/recovery/keys still need detailed compatibility proof.

## Contact contract
Required trimmed name1–120, Vietnam mobile/landline phone input≤40, valid service+revision, trimmed message1–2000. Optional region/time≤160each; time text is wish not confirmed schedule. Maintained phone metadata preferred to handmade regex.
Customer edits prefill and explicitly sends; no automatic full transcript storage. Statuses Mới/Đã liên hệ/Đang xử lý/Hoàn thành/Đã hủy; transition rules/reopen/retention still open.

## Media
Private CMS storage, new immutable object keys, authorized draft preview, public delivery checks active published references. Do not let shared cache bypass eligibility.
Start JPEG/PNG/WebP≤2MiB; limit dimensions/pixels/decode resources, reject SVG/HTML. Signed upload is bearer capability, not automatically revoked by logout; upload/finalize protections required. No physical deletion on soft trash.
Licensed hero video separate presentation asset, poster/pause/reduced motion. No videoCMS scope. Already downloaded bytes cannot be revoked.

## AI
Mock/real common contract, bounded server-selected published-service context, validate output IDs/revisions, no autonomous writes/vectorDB/fine-tuning initially.
OpenAI total≤USD5; approved internal thresholdUSD4 + atomic conservative reservations, concurrent/retry/timeout/unknown-usage accounting. Counter unavailable or cost bound unknown→no call. Model/pricing/real eval pendingB4.
No full-transcript storage; provider retention differs from local policy; no private admin/customer records in context.

## Gates / consequences
Conditional live suitability: Supabase metadata/grants/RLS/Auth/Storage/V1 regression, hosting/runtime/limits, exact dependencies/security, transaction/session/media concurrency, AI model/pricing/budget.
A permits code/SQL drafts, B1metadata reads. B2livewrites, B3hosting, B4paidAI, B5purge require separate approval. No inference from design approval.
Revision/session/private media increase complexity but meet approved correctness/security requirements. Reference-led visual research2–3 screens remains needed.

## Sources to reverify during implementation
- https://nextjs.org/support-policy
- https://nextjs.org/docs/app/guides/authentication
- https://nextjs.org/docs/app/guides/testing
- https://supabase.com/docs/guides/auth/sessions
- https://supabase.com/docs/guides/database/connecting-to-postgres
- https://supabase.com/docs/guides/storage/buckets/fundamentals
- https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html

## M2 addendum ? local implementation
Owner-approved article product expansion uses a separate ArticleStore/DTO/schema in local mock; original ContentKind/service chatbot contracts are unchanged. No database schema or live resource decision for articles is implied. Publication eligibility gates public pages/API/media. Additional acceptance IDs M2-01?M2-20 are independent of original75.
