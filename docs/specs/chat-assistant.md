# SPEC — chat-assistant
Status: Owner approved scope and AI-AC-01–AI-AC-14.

## Objective / boundary
Vietnamese initial consultation grounded in current published services. Collect job/region/description/time, prepare editable contact form. Depends CMS/contact/DS; no autonomous writes/admin access.
OpenAI selected, model not selected. Mock-first; future total≤USD5, no paid call underA/B1.

## Conversation
Identify related service, ask missing necessary details without repetition, explain approved facts, disclose limits, offer form/official channel.
Roof-leak case recognizes simulated roof-repair, asks site/condition/time, no diagnosis/price/deadline/warranty promise. Simulated service not proof of real-world business.
Use current published services only, no works/private/contact data. Retrieval updates knowledge without retraining. Verify service availability/revision at handoff. User/model text untrusted, cannot override policy/authorize/read secrets.
Customer explicitly opens/checks/edits/submits form; chat cannot claim request received before form confirmation.

## Privacy / budget / fallback
No automatic full transcript storage; minimize voluntarily typed PII. No secrets/admin sessions/customer records in context. Provider retention independent of local policy.
Mock/real common validated output; separate evidence. Bound context/output/concurrency/timeouts.
Atomic conservative budget reservations; explicit retry accounting, unknown usage remains reserved. Fail closed if cost bound/counter unavailable. Approved internalUSD4 threshold not proof total≤5 until model/pricing/token/billing paths checked.
Unavailable/out-of-scope/limited→clear short message + independent form.

## Acceptance / pending
AI-AC-01–14 in ../acceptance-matrix.md incorporated. Fixed Vietnamese cases/source/grounding, changing/hidden/trash service, injection/handoff tests; a few good answers do not prove never wrong.
Pending model/pricing/access/retrieval/cache/history-minimization/quotas/evaluation thresholds/provider-retention. No vectorDB/fine-tune/complexRAG initially; real paid tests onlyB4.

