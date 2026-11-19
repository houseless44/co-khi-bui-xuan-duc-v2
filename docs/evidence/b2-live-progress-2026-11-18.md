# B2 live provisioning progress — 18/11/2026

**Current status, 19/11/2026:** [B2 completed for the local Supabase-backed website](b2-live-completion-2026-11-19.md). The blocker/pending sections below retain the execution history and are superseded by the final evidence; B3/B4/B5 remain outside scope.

Owner approved manifest SHA-256 `ecdd61e4d09c78796eb831152f85460e3918ec1d1b9ad94f635de80490798f16` for project `dacs2-contact-test` (fingerprint `bcfd609e681801d3`). The exact manifest and all six artifact checksums were reverified before the first write. Fresh read-only [target preflight](../infrastructure/b2-provisioning-preflight-2026-11-18T13-40-35-357Z.json) and [provider readiness](../infrastructure/b2-provider-readiness-2026-11-18T13-40-49-872Z.json) receipts matched the approved target and identity bindings.

## Completed live writes

- Applied core migration ledger `0001`, checksum `c6e464b298a1918efdc154945a11a71f55ea8fa6b2c1bfc7fb7c9f33717433f4`.
- Applied Storage migration ledger `storage-0001`, checksum `d90c48c07bce4360561f9d5f43ea2280ed8d17dc150935858755befecf5fefdf`.
- Created the one manifest-bound infrastructure Auth reader; its generated password remains only in the ignored local provisioning file.
- Created and GET-verified private bucket `v2-media` with 2 MiB object limit and JPEG/PNG/WebP allowlist.
- Applied the guarded bootstrap, binding the designated admin, reader and media bucket. Catalog checks show both ledgers committed and `contained=false`.
- The approved readiness GETs immediately before provisioning passed. A later repeat of the combined readiness script [failed](../infrastructure/b2-provider-readiness-2026-11-18T14-02-04-948Z.json) with sanitized `REVIEW_REQUIRED` and performed no writes; the explicit pre-write receipts and direct bounded catalog checks above are retained.

All SQL connections used hostname-verified TLS. No V1 resource, customer row, media object or Auth password/token field was read or changed.

## Historical runtime login blocker — resolved in the resumed run

The three runtime roles remain `NOLOGIN`, with no stored password and no elevated attributes. A transaction attempting to set the runtime password verifier returned SQLSTATE `42501` (`permission denied to alter role`); it rolled back. A read-only catalog check confirmed all three roles are still `NOLOGIN` and passwordless. `postgres` has `CREATEROLE` and the role-specific `ADMIN OPTION`, while Supabase still denies the password-setting operation. Rollback probes for `ALTER ROLE ... LOGIN`, `PASSWORD NULL`, and the database's existing effective `CONNECT` permission left no changes.

The project reports `password_encryption=scram-sha-256`, `log_statement=ddl`, `log_min_duration_statement=-1`, and `log_parameter_max_length_on_error=0`. The website `.env.local` remains in mock mode and no runtime credentials were activated. Do not continue live runtime/Auth/content canaries until a provider-supported, scoped way to set passwords for these three exact roles is available. Do not elevate roles to work around this restriction.

B2 remains incomplete: runtime connectivity, CMS/contact/M2 writes, concurrency, Auth/Storage canaries, restart durability, recovery and V1 comparison are pending. Hosting, paid OpenAI and V1 cleanup remain outside scope.

## Resumed execution — 18/11/2026

The historical blocker above is superseded by these actual live results. The approved manifest and all source/artifact hashes were revalidated unchanged before runtime provisioning. Supabase permits the `SET LOCAL` utility form for logging controls but rejects the equivalent `set_config()` call with `42501`. A public non-secret password probe succeeded and rolled back; no extra role privileges were granted. The real SCRAM verifier changes ran only after transaction-local statement/error/audit/statistics logging guards were set and checked. Three dedicated runtime roles now have LOGIN, each verified by its own hostname-verified TLS connection. They have no superuser/CREATEROLE/CREATEDB/REPLICATION/BYPASSRLS attributes and no owner-role membership.

The isolated website on `127.0.0.1:3102` uses an ignored local Supabase profile. The Owner's default `.env.local` remains mock. Runtime credentials contain only the three dedicated database identities, the publishable/anon API key and separate infrastructure reader credentials; no provisioning credential or `service_role` is used by the website. Windows ACLs on the three B2 local credential/state files were checked and restricted, removing general Users/Authenticated Users access. Secrets and opaque session state are excluded from evidence and Git.

Actual live evidence so far:

- HTTP login returns `mode=supabase` and an opaque session cookie; session, CMS, article and public APIs return 200; anonymous admin access returns 401.
- Synthetic service/project/article Draft creation and publication succeeded through website routes. Two concurrent identical contact submissions return the same receipt; a different payload with that key returns 409.
- Two independent `v2_admin_runtime` database connections saving the same synthetic version produce exactly one commit and one `40001`. The earlier HTTP race produced 200/503 and remains recorded as a failed HTTP attempt, not a passing race.
- All three runtime roles pass the checked privilege boundaries. Public/admin roles cannot directly select business/session/media tables. The session broker has the explicit column grants approved in `v2-session-operations.sql`, cannot delete sessions or update admin identity/active fields, and cannot read business/media tables. No data rows were read for these ACL checks.
- The private synthetic media object is ready; the dedicated reader's authenticated GET returns the expected WebP, and the website public proxy returned 200 after publication. Earlier transport/Auth failures remain failures in the attempt history.
- After stopping and restarting only the isolated server, the original opaque session still verifies, published service data remains, and the synthetic contact is found by its receipt.
- Eight catalog comparisons (relations, columns, constraints, indexes, policies, functions, provider helpers and event triggers) match the pre-write V1/Auth/Storage baseline after excluding only manifest-owned V2 schema objects and its two Storage policies. No V1 customer rows or media contents were read.

Live testing exposed a route-module provenance bug: a process-global DAL could hold a finalizer from a different Next.js module instance than the upload verifier's module-local WeakMap. A regression test first failed on that boundary. The fix shares the server-process WeakMap while keeping object-identity provenance, byte/hash verification and receipt expiry checks; cloned/forged receipts still fail. Focused verification passed 17/17. Existing initiated uploads were reconciled and finalized through actual verification/runtime operations, without re-upload, policy relaxation or deletion.

Before that fix, full unit tests passed 325/325, typecheck/lint passed, and the isolated production build plus mock browser regression passed 40/40 (23+17). Those browser results do not prove live provider behavior and precede the media fix. Post-fix full checks and fixture import are in progress. B2 is **not complete** and the default runtime must stay mock until the remaining live gates pass.

## Follow-up checkpoint — 19/11/2026

[Sanitized machine-readable checkpoint](../infrastructure/b2-live-checkpoint-2026-11-19.json) preserves the attempt history, fixture/UUID journal, provider checks, catalog comparison and current network diagnosis. It contains no credential, cookie, token or environment-file contents.

Post-fix full unit verification passed **326/326** (50 files), with typecheck and lint passing. The focused 17/17 regression was also rerun after adding assertions for the actual `finalizeMediaOperation` boundary across fresh module instances: genuine object receipts reach SQL, while clones fail before any query. Independent reviewer Ramanujan found no blocking correctness/security issue and accepted the process-local WeakMap design; its suggested operation-path coverage is now included.

Subsequent website uploads finalize correctly. The recorded fixture journal contains all **5 services and 3 illustrative projects**, plus **3 articles**, published with UUID and private-media mappings. A fourth article-create request for slug `cong-hang-rao-hop-khong-gian` was pending when the previous process ended. That is an **unknown result**, not proof of failure or success; list/read and reconcile that exact slug before replaying the create. Do not duplicate it or clear the pending journal blindly.

Direct provider tests passed password login, refresh, refreshed-user verification and local-scope logout using test sessions only. The separate reader received no list rows and could not sign the synthetic published object. The real browser rendered an imported service and its live Storage image. Full browser login/logout has not passed; the harness originally targeted a missing explicit submit attribute and now uses the actual login button by role/name. That corrected live browser flow remains pending.

On 19/11 the current runtime probes fail before SQL: the direct database name has an AAAA record but no A record; OS lookup fails and a TCP attempt to the resolved IPv6 address returns **ENETUNREACH**. Auth/Storage IPv4 DNS still resolves and the CLI confirms the exact target is **ACTIVE_HEALTHY**. This is an observed network blocker, not a rejected database password or an inactive project. The Owner has been asked only for the exact project **Session pooler hostname on port 5432**, with no DSN/password/token in chat. A verified IPv4 session connection can use the existing three dedicated runtime credentials; do not guess a pooler host, disable TLS verification, buy an IPv4 add-on or change account/network settings.

Live writes/import and runtime activation remain blocked on verified connectivity and reconciliation. The default website stays mock. The post-fix isolated production build has succeeded; its browser regression is still running at this checkpoint. No B2 completion, hosting, paid OpenAI, database reset or V1 cleanup is claimed.
