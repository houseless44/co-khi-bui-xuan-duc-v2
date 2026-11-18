# Evidence register

Latest implementation: [18/11 runtime integration, M2 SQL and Storage recovery](b2-runtime-integration-2026-11-18.md). 293unit/40E2E, native candidate with two article races; opt-in Supabase routes wired but not activated. [Remaining bindings](../infrastructure/b2-runtime-handoff.md); no live writes.

Latest: [18/11 B1 after Resume](b1-resume-2026-11-18.md). Read-only connection/catalog inventory succeeded; provisioning and provider gates remain pending. No live writes.

Local implementation baseline: [17/11 operations/session/media + fail-closed fixes](b2-operations-session-media-2026-11-17.md). Native rerun7+5+4 PASS; routes remain mock.

Latest B2 progress: [17/11 adapters, rehearsal and5native concurrency cases](b2-adapters-native-2026-11-17.md). These are local evidence, not live readiness/permission proof.

Latest B2 local preparation: [17/11 transaction lifecycle and permission gates](b2-preparation-2026-11-17.md). No live writes or multi-session proof.

Latest local fix: [17/11 unified article trash](unified-trash-2026-11-17.md). Existing mock server retained to preserve Owner data; article recovery remains available.

B2 proposal: [execution gates](../infrastructure/b2-execution-proposal.md), [Auth/Storage](../infrastructure/b2-auth-storage.md), [unverified criteria](unverified-criteria-2026-11-16.md). These are plans, not live execution evidence.

Latest illustrated introductions/workshop context: [16/11 media refresh](workshop-context-2026-11-16.md). Stock scenes are labelled illustrations; no verified premises/team/customer claim.

Latest M2/core preparation: [16/11 checkpoint](m2-core-2026-11-16.md), [B2 readiness](../infrastructure/b2-readiness.md). M2 local/mock is Owner-approved; original75 criteria remain separate.

Earlier reference-led UI/content work: [10/11 reference refresh](reference-refresh-2026-11-10.md), [reference survey](../research/hoang-nguyen-reference-2026-11-10.md), [editorial proposal history](../proposals/editorial-expansion.md).

Current content/media/motion update: [10/11 refresh](content-motion-refresh-2026-11-10.md), [effect inventory](motion-system.md).
At the documentation baseline, acceptance criteria were **NOT RUN**. Current local results and limitations are recorded in [checkpoint 10/11](checkpoint-local-2026-11-10.md) and the acceptance matrix; approval alone never establishes a pass.
For each actual run record date/time, revision/working tree, environment, exact command/scenario, expected/actual result, artifact and mock/live classification. No secrets/PII. Bulk screenshots/videos go in ignored .artifacts/.
[Acceptance matrix](../acceptance-matrix.md) has 75 approved criteria. Mock-backed browser tests verify actual local UI behavior, while real Auth/RLS/DB/AI require separate evidence. Record limitations and retest impacted changes.
