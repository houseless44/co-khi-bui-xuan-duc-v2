# B2 live provisioning progress — 18/11/2026

Owner approved manifest SHA-256 `ecdd61e4d09c78796eb831152f85460e3918ec1d1b9ad94f635de80490798f16` for project `dacs2-contact-test` (fingerprint `bcfd609e681801d3`). The exact manifest and all six artifact checksums were reverified before the first write. Fresh read-only [target preflight](../infrastructure/b2-provisioning-preflight-2026-11-18T13-40-35-357Z.json) and [provider readiness](../infrastructure/b2-provider-readiness-2026-11-18T13-40-49-872Z.json) receipts matched the approved target and identity bindings.

## Completed live writes

- Applied core migration ledger `0001`, checksum `c6e464b298a1918efdc154945a11a71f55ea8fa6b2c1bfc7fb7c9f33717433f4`.
- Applied Storage migration ledger `storage-0001`, checksum `d90c48c07bce4360561f9d5f43ea2280ed8d17dc150935858755befecf5fefdf`.
- Created the one manifest-bound infrastructure Auth reader; its generated password remains only in the ignored local provisioning file.
- Created and GET-verified private bucket `v2-media` with 2 MiB object limit and JPEG/PNG/WebP allowlist.
- Applied the guarded bootstrap, binding the designated admin, reader and media bucket. Catalog checks show both ledgers committed and `contained=false`.
- The approved readiness GETs immediately before provisioning passed. A later repeat of the combined readiness script [failed](../infrastructure/b2-provider-readiness-2026-11-18T14-02-04-948Z.json) with sanitized `REVIEW_REQUIRED` and performed no writes; the explicit pre-write receipts and direct bounded catalog checks above are retained.

All SQL connections used hostname-verified TLS. No V1 resource, customer row, media object or Auth password/token field was read or changed.

## Blocking runtime login provisioning

The three runtime roles remain `NOLOGIN`, with no stored password and no elevated attributes. A transaction attempting to set the runtime password verifier returned SQLSTATE `42501` (`permission denied to alter role`); it rolled back. A read-only catalog check confirmed all three roles are still `NOLOGIN` and passwordless. `postgres` has `CREATEROLE` and the role-specific `ADMIN OPTION`, while Supabase still denies the password-setting operation. Rollback probes for `ALTER ROLE ... LOGIN`, `PASSWORD NULL`, and the database's existing effective `CONNECT` permission left no changes.

The project reports `password_encryption=scram-sha-256`, `log_statement=ddl`, `log_min_duration_statement=-1`, and `log_parameter_max_length_on_error=0`. The website `.env.local` remains in mock mode and no runtime credentials were activated. Do not continue live runtime/Auth/content canaries until a provider-supported, scoped way to set passwords for these three exact roles is available. Do not elevate roles to work around this restriction.

B2 remains incomplete: runtime connectivity, CMS/contact/M2 writes, concurrency, Auth/Storage canaries, restart durability, recovery and V1 comparison are pending. Hosting, paid OpenAI and V1 cleanup remain outside scope.
