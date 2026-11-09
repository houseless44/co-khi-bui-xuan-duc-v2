# SPEC — contact-requests
Status: Owner approved scope, six fields and CONTACT-01–CONTACT-12.

## Objective / boundary
Explicit customer consultation submit; admin list/detail/filter/status. Form independent of AI. Own validation/persistence/snapshot/idempotency/status, depends CMS/auth/DS.
Required trimmed name/phone/published service/trimmed message; optional region/desired time. Bounds ADR: name1–120, phoneinput≤40, message1–2000, region/time≤160. Vietnam mobile/landline metadata validation. Desired time is wish not confirmed schedule.
Chat prefill editable; missing blank, no inference. No automatic full chat persistence or default customer data transfer to AI.

## Submit
Backend confirms service/revision. Changed revision→recheck/preserve input. Hidden/trash→choose again, never silently replace.
Atomic eligibility+snapshot consistency with publication/hide/delete. Confirm success only after actual save. Unknown outcome replay same key. Same key/payload→minimal receipt; changed payload→conflict. No public list/detail requests.
Initial Mới; snapshots immutable after CMS change.

## Admin / security
List/detail/filter/status: Mới/Đã liên hệ/Đang xử lý/Hoàn thành/Đã hủy. Complete means request handled. Transition graph/reopen not yet decided; do not invent one-way rules.
No customer-payload editing/deleting/bulk export approved. Server permission each admin entry, bounded input/rates, no PII URLs/unnecessary logs, errors/expiry no false success.
CONTACT-01–12 in ../acceptance-matrix.md incorporated. DB/live replay tests only when B2 granted. API/storage/counters/retention/transitions need detailed decisions; CMS trash is not contact-deletion authorization.

