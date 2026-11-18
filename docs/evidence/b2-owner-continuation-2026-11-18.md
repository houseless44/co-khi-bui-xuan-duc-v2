# B2 conditional authorization and reader bootstrap — 18/11/2026

Owner selected `dacs2-contact-test` and conditionally authorized B2, including live M2. [Authority record](../infrastructure/b2-owner-authorization-2026-11-18.md) preserves the mandatory final artifact/target approval before the first write. Owner chose Supabase CLI login plus a provisioning database connection. No live writes or runtime profile switch performed in this checkpoint.

## Change and review

Independent sub-agent review identified missing bootstrap authority on `v2.storage_reader_binding`: FORCE RLS denied the NOLOGIN schema owner any matching rows. Added an owner-only policy without runtime grants, consistent with the existing provisioning/containment boundary. Provisioner membership already inherits owner rights; this change does not claim SET ROLE-only access or alter memberships.

Regression first failed: owner UPDATE returned zero rows instead of the expected binding. After the policy change, focused Storage tests passed 7/7. The regression also denies UPDATE for anon/authenticated/service_role and all three V2 runtime roles, and verifies owner NOLOGIN. Independent final review found no actionable blockers in this narrow patch and checked the updated Storage checksum.

## Actual verification this continuation

- Full unit before change: 293/293 PASS, 48 files.
- Focused regression RED: 1 failed, 6 passed; GREEN: 7/7 PASS.
- Full unit after change: 294/294 PASS, 48 files, `npm.cmd test -- --maxWorkers=2`.
- Typecheck and lint after change: PASS.
- Offline core candidate generation: PASS; contract checksum `3940d8b81f4dc5594ac7a7d46915de3f427dd5bfee6915e85a73ad95abf1a4b0`, still BLOCKED.
- Candidate Storage template checksum refreshed after the policy change; core SQL hashes unchanged.

PowerShell execution policy blocks npm.ps1; used npm.cmd without changing system policy. No browser/build/native PostgreSQL/live provider test rerun in this narrow SQL/authorization checkpoint. Historical runtime evidence remains in [runtime integration](b2-runtime-integration-2026-11-18.md); it is not new live evidence.

## Remaining gates

Provisioning credential and provider authority, independent mapping of project name to fingerprint, existing admin Auth binding, reader identity, complete target-bound execution/journal artifacts, real-provider provisioning/recovery, fresh V1 comparison and final approval remain pending. CLI setup is local tooling only. No reset, V1 data access/deletion, hosting, paid OpenAI or resource cleanup is included. Original75 and separate20 M2 criteria unchanged.

## Subsequent native Storage rehearsal and CLI setup

Added `tests/integration/native-storage-candidate.test.ts` and isolated `vitest.storage-candidate.config.mts`. Sub-agent ran `npm.cmd exec -- vitest run --config vitest.storage-candidate.config.mts`: **1/1 PASS**, 2.58s; typecheck PASS. Main reviewed the complete test. Loopback15434 was guarded by database, cluster name, session/current role and exact PostgreSQL17.12 version. Initial target guard expected an address without a CIDR suffix; changed the projection to `host(inet_server_addr())` before successful bootstrap. No suppression or reduced guard.

The non-superuser/non-BYPASSRLS/non-CREATEDB provisioner applied the six-source core and Storage template. Schema owner INSERT/UPDATE worked under FORCE RLS. Six distinct LOGIN connections (browser roles/service_role/all three V2 runtime roles) each received42501 for reader-binding SELECT, INSERT and UPDATE. Storage containment preceded core containment; both replayed. V1 sentinel/object remained readable, policy OID/predicate unchanged; runtime schema access revoked. Local Auth/Storage helpers and ownership are simulated, so no provider compatibility claim. Bootstrap requires a fresh disposable fixture; do not rerun on the same database.

Cluster files: ignored `.artifacts/native-pg-storage-20261118/data`; server log under the same parent. Initdb completed despite Windows restricted-token notices. pg_ctl start required execution outside the sandbox after restricted-token failure; stop completed after passing tests. Cluster stopped, data retained. No Supabase connection was used.

Supabase CLI3.2.0 installed in ignored `.cache/supabase-cli` with lifecycle scripts disabled; version/help verified and isolated tooling npm audit reported zero known vulnerabilities. Network metadata/install/audit required sandbox escalation; approved operations completed. Ignored `supabase/.temp/` because CLI generated a temporary update-check file there. [One-time access instructions](../infrastructure/b2-cli-access.md) were sent to Owner; login/credential provisioning remains pending. No website dependency or runtime profile change.
