# Task checklist

Ownerapproved30tasks. Current authority: A+B1 granted; Owner conditionally authorized direct B2 on `dacs2-contact-test` on18/11/2026, including M2 persistence. [Authority and pre-write gates](../docs/infrastructure/b2-owner-authorization-2026-11-18.md) supersede historical NOTAUTHORIZED statements below. Final artifact/target approval is required before first live write. B3/B4/B5 remain withheld. Documentation done != productacceptance. Main updates coding only after actual verification. See plan.md and docs/acceptance-matrix.md.

- [x] T01 Persist intent/map/AGENTS/plan/checklist.
- [x] T02 Persist DS/Auth/CMS/Contact specs and architecture.
- [x] T03 Persist remaining3specs and75uniqueAC initially NOT RUN.
- [x] T04 Restore3sharedrefs with pinnedprovenance/SHA/license.
- [x] T05 Dependency/TypeScript/lint/test setup.
- [x] T06 Scaffold/layout/safe localmock.
- [x] T07 Tokens/components.
- [ ] T08 Dialog/menu/table/states/reference research.
- [x] T09 Fixture catalog/dynamicservice detail.
- [x] T10 Six-field form/validation/prefill.
- [ ] T11 Snapshot/revision/idempotency/localpersistence/SQLdraft.
- [x] T12 Mockauth/session/logout/CSRF.
- [ ] T13 Adminrequests/list/detail/filter/status.
- [x] T14 Service draft editor/save.
- [x] T15 Publication/revision/publicsource.
- [x] T16 Media adapter/uploadcheck/preview.
- [ ] T17 Works/classification CMS.
- [x] T18 Hide/trash/restoreDraft.
- [x] T19 Completepublicpages/navigation.
- [ ] T20 Licensedvideohero/poster/controls/reducedmotion.
- [ ] T21 Chatsource/mock/eval.
- [x] T22 Widget/formhandoff.
- [ ] T23 DisabledOpenAI/budget/timeout/retry/fallback.
- [ ] T24 Securityregression.
- [ ] T25 Responsive/a11y/media polish.
- [x] T26 SEO/metadata/URL/status/noindex.
- [ ] T27 Integratedregression.
- [ ] T28 Report/traceability/results.
- [ ] T29 Slides/speech/measured10–15minrehearsal.
- [ ] T30 Handover/openissues/fallback.

## B3 planning — 19/11/2026

- [x] Owner xác nhận B2 hoàn tất: [completion](../docs/evidence/b2-live-completion-2026-11-19.md); các trạng thái blocked/mock phía dưới là checkpoint lịch sử đã được kết quả cuối supersede.
- [x] R06 lập [so sánh hosting/secrets/rollback](../docs/infrastructure/b3-hosting-proposal-2026-11-19.md), [kế hoạch B3](b3.md), [báo cáo Owner](../docs/evidence/b2-acceptance-b3-decision-2026-11-19.md).
- [x] Owner chọn Render/Singapore, mục tiêu Free 0 USD; cho chuẩn bị B3-01–04, chưa deployment/mua dịch vụ/hosting secrets/DNS. Starter 7 USD chưa duyệt thanh toán; 25 USD không duyệt.
- [x] Candidate code/config/tests/resource local: [kết quả 23/11](../docs/evidence/b3-preparation-2026-11-23.md); chưa có URL Internet. Các gate Linux/review/target còn mở, không đóng B3-04 hoặc B3-05 bằng local results.
- [ ] B3-01–07 thực thi/live verification sau phê duyệt. B4/B5 ngoài phạm vi; không tự đóng các task sản phẩm còn mở hoặc thay 75 AC/M2.

## Checkpoints (verify/report/continue, not permission stops)

- [x] AfterT03 baselineverification/report.
- [x] AfterT06 scaffoldchecks/report.
- [x] AfterT09 publicslicechecks/report.
- [x] AfterT12 auth/contactchecks/report.
- [x] AfterT15 CMSpublicationchecks/report.
- [x] AfterT18 lifecyclechecks/report.
- [ ] AfterT21 chatcontractchecks/report.
- [ ] AfterT24 securitychecks/report.
- [ ] AfterT27 regressionchecks/report.
- [ ] AfterT30 handoverchecks/report.

## Integration

- [x] R01 B1metadata report, do not infer unreadable state.
- [ ] R02 ExactSQL/rights/recovery/V1impact.
- [ ] R03–R04 B2 live work is partially applied under approved manifest; core/Storage/bootstrap committed. Runtime role passwords were denied (SQLSTATE 42501), so website remains mock and live canaries are blocked. [Live evidence](../docs/evidence/b2-live-progress-2026-11-18.md). Resume only with a provider-supported scoped credential path; do not elevate roles.
- [ ] R05 B4paidAI NOTAUTHORIZED.
- [ ] R06 B3hosting NOTAUTHORIZED.
- [ ] R07 B5purge NOTAUTHORIZED.

## Documentation baseline evidence

T01–T04 persisted and structurally checked.75unique approvedcriteria; references revision/SHA/license. Appcriteria NOT RUN; no liveAuth/DB/AI suitability claim. Later code verification belongs main evidence records, not this documentation result.

## Checkpoint 10/11/2026

Đợt tham khảo Hoàng Nguyên: [nghiên cứu và bằng chứng](../docs/evidence/reference-refresh-2026-11-10.md). Bổ sung nội dung tĩnh/typography/nhóm nhu cầu/tra cứu địa chỉ trong A; CMS bài viết vẫn chỉ là đề xuất. Phần khảo sát tham chiếu của T08 đã có bằng chứng; keyboard/screen reader và các phần chưa kiểm chứng vẫn giữ mở.

Đợt nội dung/media/motion tiếp theo: [bằng chứng cập nhật](../docs/evidence/content-motion-refresh-2026-11-10.md). Không tự đóng các gate live hoặc toàn bộ T20/T25/T27.

Đã kiểm chứng local: lint/typecheck/build; 79 unit tests; 10/10 kịch bản production-loopback. Các mục đã đánh dấu là phần local theo hợp đồng task, không phải live acceptance. Xem ../docs/evidence/checkpoint-local-2026-11-10.md.

T08 còn visual references/keyboard đầy đủ; T11 có snapshot/idempotency và SQL draft nhưng chưa kiểm chứng PostgreSQL; T13/T17 có source và kiểm thử từng phần, chưa đóng toàn bộ UI/error/lifecycle; T20/T21/T23–T25/T27 cần thêm performance/conversation/security cases. T28–T29 đã có bản thảo, chưa tài liệu cuối/diễn tập đo; T30 chưa bàn giao cuối. Không tự coi giai đoạn live hoàn thành. R02 chỉ có draft deny-all, chưa có transactional entry points hoặc grant/runtime đã kiểm chứng.

## M2 continuation ? 16/11/2026
Owner approved local/mock article library and basic CMS after6ce4534. [Separate plan](m2.md); [contract](../docs/specs/editorial-m2.md); [additional criteria](../docs/acceptance-m2.md). Historical statement above that CMS articles were unapproved is superseded. Core/B2 readiness remains priority; no live authority added.

## Illustrated workshop context — 16/11/2026

Owner-authorized visual refinement under A: four optimized licensed stock scenes, shared illustrated PageIntro, Contact form shortcut, contextual galleries and fallback/accessibility fixes. [Evidence](../docs/evidence/workshop-context-2026-11-16.md). No new module or live authority; original75 criteria unchanged.

Checkpoint: build/lint/typecheck, 126 unit và 39 E2E đạt; kiểm tra trực quan desktop/mobile và 320–1440px không tràn ngang. Không coi kết quả local là nghiệm thu WCAG toàn diện hoặc hosting/live.

## B2 preparation — 17/11/2026

Tiếp tục: [adapters/native checkpoint](../docs/evidence/b2-adapters-native-2026-11-17.md). Lease/role guard7tests, migration rehearsal6tests, Auth/Storage boundary14tests; tổng157unit. NativePG17.12 ba backend/lock observer:5ca PASS; sửa C04 snapshot race. C02/C03/C08–C13 và durable sessions/app migration/runtimeACL vẫn mở. Không đóng gate live.

[Checkpoint](../docs/evidence/b2-preparation-2026-11-17.md): local SQL hide/trash/restore, expected version/rollback/revision/slug retention; full unit130 PASS. Hồ sơ execution/Auth/Storage/concurrency/V1/rollback và tài liệu demo đã cập nhật. T11/T13 chưa đóng: create/save/slug reconciliation, quyền/session/runtime adapter, native multi-session và live gates còn thiếu. Không có B2 writes hoặc thay đổi 75 tiêu chí.

## B2 local operations/session/media — 17/11 tiếp theo

- [x] DAL create/save/slug/publication/contact-admin và operation-only permissions local.
- [x] Session AEAD, durable lease/fencing/shared limiter; sửa stale-lease fail-closed và expiry cuối mutation.
- [x] Bounded media stream/finalize và native concurrency local7+5+4.
- [x] Offline composed migration candidate/ledger/replay/drift/containment; non-superuser provisioning test1/1PASS.
- [x] Integration DAL/Auth service/actual SQL bằng các role riêng trong PGlite;3ca đạt. Full18/11:262unit,40E2E đạt, lint/typecheck/build cô lập đạt.
- [x] Fresh B1 attempted đúng configured target; kết nối XX000 trước metadata, không đổi authority.
- [ ] Runtime routes end-to-end với DAL/Auth/Storage; Storage provider policy/reader contract và target compatibility.
- [ ] Final target-specific B2 manifest: candidate còn BLOCKED, không apply.

Chi tiết [evidence](../docs/evidence/b2-operations-session-media-2026-11-17.md). Không đóng live AC, không thay75tiêu chí hoặc M2. Server3000 giữ dữ liệu Owner; E2E dùng port3002 riêng.

## B1 sau Resume — 18/11/2026

- [x] Kết nối lại cùng configured target thành công; kiểm kê metadata, quyền cấp bảng/cột và helper qua transaction chỉ đọc. Lỗi XX000 ở checkpoint trước không còn là blocker hiện tại.
- [x] Safe metadata projection, focused8tests/typecheck/lint đạt; cập nhật candidate offline và tài liệu demo. [Bằng chứng và gate còn mở](../docs/evidence/b1-resume-2026-11-18.md).
- [ ] Authority provisioning, Auth/Storage provider, runtime wiring và manifest B2 cuối vẫn cần hoàn thiện; chưa cấp quyền ghi live.

## Runtime B2 và M2 — 18/11/2026

- [x] Nối routes CMS/contact/public/chat với DAL, Auth durable và Storage qua opt-in profile; mock mặc định giữ nguyên, không fallback.
- [x] Persistence M2 và grants trong nguồn SQL thứ sáu; danh sách/detail/latest/related/admin routes dùng boundary chung.
- [x] Review, sửa ACL guard/timestamp/media preview; Storage recovery gỡ đúng policy V2 trước core, giữ V1 fixture.
- [x] Full293unit,40E2E/build cô lập,lint/typecheck; native candidate gồm hai race bài viết qua connection LOGIN riêng đạt. [Bằng chứng](../docs/evidence/b2-runtime-integration-2026-11-18.md).
- [ ] Binding authority provisioning/reader và manifest B2 cuối; chỉ sau approval mới live canary/Auth/Storage/V1 regression. Không apply candidate placeholder.

## B2 live sau duyệt manifest — 18/11/2026

Các ghi chú chưa cấp quyền/placeholder phía trên là lịch sử. Owner đã duyệt manifest `ecdd61e4d09c78796eb831152f85460e3918ec1d1b9ad94f635de80490798f16` cho `dacs2-contact-test`. [Tiến độ và bằng chứng live](../docs/evidence/b2-live-progress-2026-11-18.md).

- [x] Core/Storage ledger, admin/reader binding và private bucket đúng manifest.
- [x] Ba runtime LOGIN tối thiểu, kết nối TLS riêng; website opt-in chạy Supabase trên loopback.
- [x] Canary ghi/publish service, project, M2; contact idempotency đồng thời; race native hai connection.
- [x] Role boundary, Auth password/refresh/local logout, reader GET và hạn chế list/sign; đối chiếu tám nhóm catalog V1.
- [x] Session/nội dung/liên hệ bền qua restart server riêng; recovery object upload dở qua verifier/finalizer thực.
- [x] Sửa receipt provenance giữa các instance module route; RED/GREEN tập trung17/17, full326/326, typecheck/lint đạt.
- [x] Hoàn tất import5dịch vụ/3công trình/6bài, UUID/media mapping và33kiểm tra readback; browser live7/7, hồi quy40/40, build, review/evidence cuối đạt.
- [x] Chọn runtime mặc định Supabase sau các gate; restart từ .env.local xác minh authenticated=true/mode=supabase và dữ liệu còn bền. B2 hoàn tất trong phạm vi loopback; B3/B4/B5 vẫn ngoài phạm vi.

19/11 checkpoint: đã import/publish5dịch vụ+3công trình+3bài; pending create bài4 phải đối soát slug trước replay. Network hiện không có route IPv6 tới database direct (`ENETUNREACH`), project vẫn ACTIVE_HEALTHY; chờ hostname Session pooler5432 đúng project. Profile mặc định vẫn mock. [Evidence và giới hạn hiện tại](../docs/evidence/b2-live-progress-2026-11-18.md#follow-up-checkpoint--19112026).

19/11 kết quả cuối: checkpoint trên đã được xử lý bằng hostname Session pooler Owner cung cấp, TLS/target/runtimerole kiểm chứng đủ. Bài pending được xác nhận chưa tồn tại trước replay; đủ6bài đã publish. [B2 live completion và handoff](../docs/evidence/b2-live-completion-2026-11-19.md), [receipt cuối](../docs/infrastructure/b2-live-final-2026-11-19.json). Default Supabase đã kiểm thử sau restart; canary CMS vềDraft, liên hệ synthetic cancelled và giữ dữ liệu bằng chứng. Không đổi nguyên75tiêu chí hay tự đóng các phần B3/B4/B5.
