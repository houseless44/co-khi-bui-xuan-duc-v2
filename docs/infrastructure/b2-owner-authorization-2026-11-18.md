# B2 — Owner authorization, 18/11/2026

Source: explicit Owner instruction in this Codex session. Supersedes historical statements that B2 is entirely ungranted; does not approve an execution artifact or certify live acceptance.

Owner selected existing Supabase project `dacs2-contact-test`. V1 is no longer used, but its data/resources must remain intact. B2 includes isolated schema/ledger/roles/operations/RLS, linking the existing designated admin, a separate infrastructure media-reader identity, private `v2-media` bucket/policies, secure runtime configuration, services/works/M2/contact persistence, canary, Auth/Storage/concurrency/regression, restart/recovery and V1 comparison.

Before the first live write, complete local migration/recovery tests, independently verify target/provisioning authority, inventory resources/V1 effects, resolve security blockers, replace manifest placeholders and verify checksums. Present final artifact/hash/target to Owner for one explicit approval. After approval, execute operations in that manifest continuously without per-statement confirmation.

Use officially supported automation or an explicitly supplied valid provisioning connection. Owner may need to authenticate/provide credentials locally through a secure channel; never request secrets in chat. Do not search for unrelated credentials or elevate privileges. Provisioning authority is separate from runtime authority. No `postgres`, migration credential or `service_role` in website runtime.

No database reset, V1 deletion, B3 hosting, B4 paid OpenAI or B5 cleanup is authorized. SQL transactions do not roll back Auth/Storage HTTP operations; retain a journal and use reviewed containment on partial failure.

`V2_ADMIN_EMAIL` is present in ignored `.env.local`. Email presence alone proves neither Auth subject binding nor successful login. Keep mock settings selected until activation gates pass.

Access prerequisite: no provisioning/provider management credential was present among configured variable names in `.env.local` at inspection. No live writes performed in this continuation. Existing candidate still has `v2_provisioner_pending`; it is not the final approvable manifest. Independently map the historical fingerprint to the Owner-selected project before approval.
