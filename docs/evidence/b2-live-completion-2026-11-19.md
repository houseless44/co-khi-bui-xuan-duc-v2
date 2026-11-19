# B2 live completion — 19/11/2026

B2 is complete for the **local loopback website backed by the approved Supabase project** `dacs2-contact-test`, fingerprint `bcfd609e681801d3`. This is not completion of the entire 75-criterion project, hosting B3, paid AI B4 or cleanup B5.

The unchanged Owner-approved manifest SHA-256 is `ecdd61e4d09c78796eb831152f85460e3918ec1d1b9ad94f635de80490798f16`. The [final sanitized receipt](../infrastructure/b2-live-final-2026-11-19.json), SHA-256 `5d5a10fd748ccd89523cea740fb244a3e1519f379ba1893a91789ac94d47459e`, contains the actual result records, source-artifact hashes and failed-attempt history. The earlier [incomplete checkpoint](../infrastructure/b2-live-checkpoint-2026-11-19.json) remains historical evidence, superseded by the final receipt.

## Live result

| Gate | Actual result |
| --- | --- |
| Core/Storage migrations and bootstrap | Approved ledger checksums, designated admin and separate infrastructure reader, private `v2-media` bucket |
| Provisioning/runtime separation | Three dedicated runtime identities; no owner/provisioning/`service_role` credential in website runtime |
| Session pooler | Owner supplied the exact hostname; four TLS identity checks and the target ledger passed on TCP5432 with the pinned Supabase CA |
| Runtime permissions | 18 checks passed, including business-table denial and the approved session broker column boundary |
| Fixture import/readback | 5 services, 3 illustrative projects, 6 articles; 33 checks passed for exact validated drafts, UUID/media mappings, publications, public counts and internal-evidence exclusion |
| Contact correctness | Concurrent identical submissions share one receipt and one listed request; changed payload with the same key conflicts; stale service revision is rejected; old/new snapshots retain their respective revisions |
| CMS concurrency | Native independent connections: one commit and one `40001`; website HTTP race: one 200 and one 409 `VERSION_CONFLICT` |
| CMS lifecycle | Working Draft leaves the old publication intact; hide differs from trash; synthetic service/project/article restore as Draft; no hard delete |
| Auth/Storage | Real password login, refresh, refreshed identity and local logout passed; dedicated reader GET passed, list returned no rows and signing was denied |
| Real browser | 7 checks passed: imported service/image, UI login, opaque HttpOnly cookie, session, UI logout and denied private API after logout |
| Restart/recovery | Original opaque session authenticates after restart; imported service and contact remain; initiated upload recovery verified actual stored bytes/hash before runtime finalization |
| V1 comparison | Eight catalog groups match the pre-write baseline after excluding only approved V2 objects/policies; no customer rows/media contents read for that comparison |

The direct database endpoint became unreachable because the current machine had no IPv6 route. The project remained ACTIVE_HEALTHY. The Owner supplied `aws-0-ap-northeast-1.pooler.supabase.com`; its Session connection passed target, identity and TLS checks. Credentials and privileges were not changed to work around the network issue. TLS verification, application timeouts and security checks remain enabled.

## Fix, regression and review

Live upload testing exposed a receipt-provenance failure across separately loaded Next.js route modules sharing the process-global DAL. Commit `18aa232` shares the server-process verification WeakMap while preserving object-identity provenance and receipt expiry. A regression first failed, then passed; it also exercises `finalizeMediaOperation` across fresh module instances and rejects clones before SQL.

- Full unit run: **326/326 passed**, no pending/failed tests; machine-readable report hash is in the final receipt.
- Focused receipt/media run: **17/17 passed**; typecheck and lint passed.
- [Production dependency audit](../infrastructure/b2-production-audit-2026-11-19.json): **0 advisories**, including0high/critical; no dependency or lockfile changes.
- Post-fix isolated production build and browser regression: **40/40 passed**, shards23+17, no skips/flaky/unexpected results. Artifacts: `.artifacts/e2e-isolated-1795048839687-6c9f7d8b/`.
- Independent reviewer Ramanujan found no blocking issue in the code fix. Reviewer Jason initially blocked default activation on fixture readback, then confirmed all33 readback checks passed after the verifier included the schema's existing empty-array defaults. No fixture data or validation rule was weakened.

Historical 503/Auth/transport failures remain in the progress/checkpoint history. A fourth article-create had an unknown result after interruption: its exact slug was read back and found absent before creation resumed. Upload recovery reconciled existing objects and used real verification/finalization; it did not overwrite or delete objects. An initial browser harness targeted an explicit submit attribute that the button does not have; the corrected role/name selector passed the actual UI flow.

## Active configuration and handoff

`.env.local` now selects **Supabase** using only the verified runtime profile. Its Windows ACL is protected and excludes broad Users/Authenticated Users access. Existing unrelated local configuration was retained. Secrets, DSNs, cookies, provider tokens and environment-file contents are absent from Git and reports. Provisioning remains in the separate ignored local file.

Temporary Auth diagnostic imports were disabled. Only the owned loopback3102 server was restarted from the default `.env.local`, without the isolated-profile override. The original session returned `authenticated=true` and `mode=supabase`; imported data and the synthetic contact survived. The final real-browser flow also passed against this default configuration. The website is available at `http://127.0.0.1:3102`; a normal future local start can use `npm.cmd run dev`.

Synthetic CMS canaries were restored as Draft; labelled synthetic contact requests were set to cancelled. Their rows, snapshots, revisions and private media remain for evidence. No resource/data purge, database reset, V1 write, hosting deployment or paid OpenAI call was executed.

V1 comparison establishes catalog preservation, not a hash comparison of customer row contents. Restart evidence covers application-server restarts; provider disaster recovery/failover was not exercised. Original75 and M2 acceptance tracking must continue to distinguish this B2 evidence from unrelated unfinished product criteria.
