# Website Cơ khí Bùi Xuân Đức V2

## Read first
Read docs/intent.md, docs/capability-map.md, docs/decisions/0001-architecture.md, the relevant docs/specs/ module, tasks/todo.md and actual git state. The acceptance baseline is docs/acceptance-matrix.md: exactly 75 approved criteria. Approval is not implementation/test evidence.

## Current authority — Owner, 09/11/2026
- **A GRANTED:** continuous development/testing in V2, necessary reviewed dependency installation, local loopback server/browser tests, independent sub-agents, scoped local branches/commits and autonomous progression after passing checkpoints.
- **B1 GRANTED:** minimal read-only Supabase metadata inventory at configured target, read-only transactions and timeouts. No customer rows/media contents/password/token values/business functions; never elevate privileges when reads are unavailable.
- **B2/B3/B4/B5 NOT GRANTED:** no Supabase writes/migrations/accounts/policies/uploads, hosting creation/deployment, paid OpenAI calls/credit/payment or cleanup of live data/resources.
- Changes stay inside V2. V1 is read-only. Do not modify installed SKILL.md, .codex, .aws, global config or account settings.
- Never print/log/commit secrets or put them in docs/prompts/source. Environment examples use placeholders. Do not copy V1 credentials to V2 under A.
- No service_role for public-form runtime. Runtime must not use owner/migration credentials.
- No push/force-reset/staging unrelated files. Inspect git state first and stage explicit owned files.

## Workflow
Use applicable installed skills, thin verifiable slices, tests for meaningful behavior changes and review before integration/commit. Read related code/tests before editing.
Accepted intent/map/spec/plan gates are already passed. Do not ask again for task-level permission within A/B1. Checkpoints mean verify/report and continue.
Do not lower quality, disable checks, skip tests or cut scope to fit deadline. Run applicable lint/typecheck/unit/integration/browser/build checks; mocks do not prove live Auth/RLS/database/AI.
Update tasks and evidence with actual outcomes. Unmet live criteria remain pending. Independent sub-agents own separate files; main integrates shared contracts/lockfile.
Stop only dependent work for unapproved actions, destructive operations, missing business decisions or genuine external blockers. Continue independent authorized work.

## Product constraints
Next.js App Router/TypeScript server runtime, shadcn/ui tailored Engineering Corporate, server-only data boundaries. Backend checks identity/permission/validation; frontend guards alone are insufficient.
Seven modules: design-system, admin-auth, content-cms, contact-requests, public-site, chat-assistant, project-evidence.
CMS working drafts independent of publications; create/restore Draft. Hide differs from soft trash; no hard-delete CMS feature.
Only valid published services feed chat. Form: name/phone/service/message required; region/time optional. Customer edits and explicitly submits; snapshot revision, detect changed revision/recheck, prevent duplicate submissions. No automatic full transcript storage.
One pre-provisioned admin; no signup/multi-role. Opaque-cookie server session; preferred SupabaseAuth encrypted server tokens conditional live compatibility.
OpenAI future max USD5, approved starting internal threshold USD4 with atomic cost reservations. Mock first; no paid calls under A/B1.
Licensed hero video preferred, poster/pause/reduced motion; illustrative works are not real construction evidence. Prefer noindex for temporary demo, not as access control.
Target19/11/2026 includes website/report/slides/speech planning; extension not granted. Owner4–6h/day is review capacity, not AI coding cap. Demo10–15min.

## Commands and evidence
Once package setup exists, verify scripts then use npm run dev, npm run build, npm run typecheck, npm run lint, npm test, npm run test:e2e.
Keep package/browser caches, artifacts and build outputs in ignored V2 directories. Record evidence before declaring success.
Live compatibility (schema/grants/RLS/Auth/Storage), hosting limits, dependency patches, media rights/performance, session/budget concurrency are pending gates. Design approval does not prove them.

## Approved M2 extension
Owner approved local/mock article library and basic CMS under A. See docs/specs/editorial-m2.md, docs/acceptance-m2.md and tasks/m2.md. Seven modules and original75 criteria remain unchanged. Core/B2 preparation takes priority; live B2?B5 remain ungranted.
