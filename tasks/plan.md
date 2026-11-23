# Kế hoạch triển khai V2 — Owner-approved T01–T30

Baseline: 09/11/2026. Bảy module và 75 tiêu chí đã duyệt; kiến trúc V1.0 tại docs/decisions/0001-architecture.md. Owner cấp A+B1; B2–B5 chưa cấp tại baseline.

Tiếp nối 19–23/11/2026: Owner xác nhận [B2 hoàn tất loopback/Supabase](../docs/evidence/b2-live-completion-2026-11-19.md), chọn Render/Singapore mục tiêu Free 0 USD và cấp chuẩn bị B3-01–04. Chưa triển khai/mua dịch vụ/hosting secrets/DNS; B4/B5 chưa cấp. Xem [kế hoạch R06/B3](b3.md), [kết quả chuẩn bị](../docs/evidence/b3-preparation-2026-11-23.md), [so sánh hosting](../docs/infrastructure/b3-hosting-proposal-2026-11-19.md). Giữ nguyên các task chưa hoàn tất/75 AC; các gate B2 bên dưới là lịch sử baseline.

## Quy tắc thực hiện

Input mỗi task: đặc tả module, architecture, dependencies đã kiểm chứng và code/test thực tế. Output trong bảng là tiêu chí hoàn thành task; không thay 75 AC sản phẩm.
Chia nhiệm vụ lớn thành lát cắt 3–5 file, suffix dưới ID gốc; không cần xin lại quyền cho cùng scope. Main quản lý contract/lockfile/tích hợp, agent chỉ sửa file sở hữu độc lập.
Sau mỗi lát cắt chạy focused tests; tại checkpoint chạy kiểm tra áp dụng và ghi evidence. Commands sau khi xác minh scripts: npm run lint; npm run typecheck; npm test; npm run build; npm run test:e2e.
Checkpoint là verify/review/report rồi tiếp tục, không dừng chờ Owner. Không skip checks/hạ tiêu chuẩn. Mock không chứng minh liveDB/Auth/AI. SQL dự thảo không phải quyền thực thi.
Các đường dẫn dưới đây là dự kiến, điều chỉnh theo source convention thực tế, không đổi nghiệp vụ.

## Task contracts

| ID | Output / điều kiện hoàn thành | Input / depends | Files dự kiến | Kiểm chứng |
|---|---|---|---|---|
| T01 | Lưu intent/map/AGENTS/plan/checklist | Quyết định Owner | AGENTS.md; docs/intent.md; docs/capability-map.md; tasks/ | Đúng quyết định, quyền A+B1, links |
| T02 | Specs DS/Auth/CMS/Contact và kiến trúc | T01 | docs/specs/; docs/decisions/ | Scope/AC khớp bản duyệt |
| T03 | Ba specs còn lại và đúng75AC | T02 | docs/specs/; docs/acceptance-matrix.md | 75ID duy nhất, nhóm9/9/11/12/10/14/10, NOT RUN ban đầu |
| T04 | Ba sharedrefs/provenance | T01 | .agents/references/ | URL/revision/hash/license, không nhận match installed |
| T05 | Dependency tương thích, TS/lint/test | T02,T03 | package.json; lockfile; config | Review versions/scripts/security trước chạy |
| T06 | Scaffold/layout/mock local an toàn | T05 | src/app/; config | typecheck/build/loopback, không gọi live |
| T07 | Tokens/component nền Engineering Corporate | T06 | components/ui; styles | Component/contrast/consistency |
| T08 | Dialog/menu/table/states, visual references | T07 | components/; evidence | Browser keyboard/focus,2–3screens tham chiếu thực |
| T09 | Catalog/service detail động từ fixture | T08 | routes dịch vụ; fixtures | URL/reload/loading/error/empty |
| T10 | Form6fields/validation/editable prefill | T09 | contact UI/domain/tests | Unit/component/browser,4required2optional |
| T11 | Local snapshot/revision/idempotency + SQLdraft | T10 | server/contact; tests; SQLdraft | Contract/race/replay mocks, không chạy SQLlive |
| T12 | Auth/session/expiry/logout/CSRF mock | T08 | server/auth; login/tests | Allow/deny/backend/expired/CSRF |
| T13 | Admin list/detail/filter5statuses | T11,T12 | admin request UI/domain/tests | Quyền/lỗi/xung đột, không tự chọn transitiongraph |
| T14 | Service draft editor/save | T12 | CMS editor/domain/tests | Draftsave không sửa public |
| T15 | Publish/revision/public source | T14 | content adapters/transactions/tests | Concurrent publish/hide/versionchecks |
| T16 | Media upload/check/preview adapter | T14,T15 | media UI/domain/tests | Invalidfiles/limits/rights; không uploadSupabase |
| T17 | Works/classification CMS | T15,T16 | works UI/domain/tests | CRUD/classification/visibility/illustrative |
| T18 | Hide/trash/restoreDraft service+work | T15,T17 | CMS lifecycle/tests | Confirm/directURL/old snapshots |
| T19 | Home/Works/About/Contact/navigation | T09,T10,T18 | public routes/components | Đủ6 loại trang kể cảservice/detail/CTA |
| T20 | Licensed hero video/poster/controls/reducedmotion | T19 | media/component/provenance | Rights/mobile/error/performance |
| T21 | Chat source retrieval/mock/evalcases | T15 | chatdomain/fixtures/tests | Outside scope/changed/hidden/injection |
| T22 | Widget/formhandoff | T10,T21 | chat UI/prefill/tests | Không autosubmit/transcript, keyboard/mobile |
| T23 | OpenAI adapter disabled/budget/timeout/retry/fallback | T21 | server/AI; budget tests | Atomic reserves/concurrency/unknownusage; no paidAPI |
| T24 | Security regression auth/mutation/private/limits | T12,T13,T15,T18,T22,T23 | security/integration tests | Abusepaths, applicabletests/build |
| T25 | Responsive/keyboard/focus/media polish | T19,T20,T22,T24 | UI; browser evidence | DS-01–09 approved widths/browser thực |
| T26 | Metadata/headings/URLs/status/noindex | T19 | metadata/routes/tests | InitialHTML vs DOM/directURL/status |
| T27 | Revision/snapshot/idempotency/cache/failure regression | T11,T15,T18,T23,T24,T25,T26 | integration/E2E/evidence | test/test:e2e/build, mock/live tách |
| T28 | Report/traceability/results/limits | ContinuousT03, finalT27 | docs/report/; evidence | Currentrevision, không bịa live/studies |
| T29 | Slides/speech/demo10–15min | T28 | docs/presentation/ | Measuredrehearsal, matching facts/labelledbackup |
| T30 | Handover/open defects/fallback | T25,T26,T27,T28,T29 | docs/handover/; tasks | Applicablefullchecks, pendinggates trung thực |

## Checkpoints và song song

Sau T03,T06,T09,T12,T15,T18,T21,T24,T27,T30: kiểm tra/evidence/review/báo cáo, tiếp tục trong quyền. Ưu tiên verticalslice publishservice→publicdetail→validform→adminstatus. Docs/test song hành.
Song song: docs, visual riêngfile, B1inventory và tests contract ổn định. Không chạy song song migration hoặc sửa cùng file. Mock unblock coding, không chứng minh môi trường live.

## Lịch mục tiêu, chưa cam kết

| Khoảng | Kết quả |
|---|---|
|09–10/11|Baseline/scaffold/B1inventory sớm|
|10–13/11|Service/contact/admin slice, liveintegration chỉ sauB2|
|13–16/11|CMS/pages/media/chatmock|
|16–17/11|RealAI chỉB4, integration/security/cost|
|18–19/11|Regression/sửa lỗi/evidence/rehearsal|

Mốc19/11/2026 là target hoàn thành, chưa xác nhận formal submission mọiartifact ngày đó; chưa được gia hạn. Owner4–6h/day review không phải AIcodingcap. Nếu access trễ cần cập nhật forecast, không cắtquality/scope.

## External gates

| ID | Work | Authority |
|---|---|---|
|R01|Minimalmetadata, read-onlytransactions/timeouts|B1 granted|
|R02|ExactSQL/grants/preflight/recovery/V1impact artifacts|Aprepare, dependsR01|
|R03|Migration/storage/adminwrites|B2 NOTgranted|
|R04|SyntheticliveAuth/DB/media/V1regression|B2 NOTgranted, integrate mỗi slice|
|R05|PaidOpenAI eval|B4 NOTgranted|
|R06|Hosting/deploy/smoke|B3 NOTgranted|
|R07|Stop/purge/revoke|B5 NOTgranted|

B2 proposal phải có target/objects/SQL/testdata/recovery. B1 thiếu quyền thì báo, không tự nâng/đọccustomerrows/function. B3 chưa có account, Vercelcandidate. B4 model/pricing/callpaths/reservations verified, dashboardbudget không đủ. B5 retention riêng.

## Rủi ro / xử lý

- Supabase live/V1 chưa biết: inventory sớm, isolateV2, kiểm tra inherited/default/functionrights, khôngghi trướcB2.
- Revision/snapshot/idempotency races: contract/version/transaction/racetests sớm.
- Session/refresh/CSRF: serverchecks/leastprivilege/failclosed, realproof pending.
- Media rights/decoder/leak/performance: license/privateobjects/immutablekeys/validation/authorizeddelivery.
- AIcost/concurrency: mockfirst/atomicreserve/unknownusageheld/noB4calls.
- Hosting/browser unknown: ghi pending, verify trướcB3, actualbrowser evidence.
- Deadline/review bottleneck: verticalslice/independentwork/docscontinuous, không hạquality.

Còn mở: actualschema/grants/Auth/Storage; exactdeps/driver/pool; transitiongraph/retention; AI model/pricing/eval; officialVKUformat/identity; hostinglimits; visualreferences/media rights. Startingvalues approved for design, không phải verifiedfit.
