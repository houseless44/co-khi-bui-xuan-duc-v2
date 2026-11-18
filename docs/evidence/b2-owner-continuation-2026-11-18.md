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

Provisioning credential and provider authority, independent mapping of project name to fingerprint, existing admin Auth binding, reader identity, complete target-bound execution/journal artifacts, native complete Storage provisioning/recovery rehearsal, fresh V1 comparison and final approval remain pending. CLI setup is local tooling only. No reset, V1 data access/deletion, hosting, paid OpenAI or resource cleanup is included. Original75 and separate20 M2 criteria unchanged.
