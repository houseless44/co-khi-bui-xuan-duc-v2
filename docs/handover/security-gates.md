# Handover và cổng bảo mật — bản thảo

Tài liệu phục vụ chuẩn bị bàn giao, **không phải chứng nhận hoàn thành**. Chưa có quyền B2/B3/B4/B5. Main agent giữ trạng thái task/acceptance/evidence chính thức; tài liệu này không tự đánh dấu tiêu chí đạt.

## 1. Artifact hiện có

- [Intent](../intent.md), [7-module map](../capability-map.md), [specs](../specs/README.md), [ADR](../decisions/0001-architecture.md), [75 AC](../acceptance-matrix.md).
- [Kế hoạch30tasks](../../tasks/plan.md) và [checklist](../../tasks/todo.md).
- [B1 inventory](../infrastructure/supabase-inventory.md), có coverage/timeout/ACL limitations.
- [Report draft](../report/report.md), [slide Markdown](../presentation/slides.md), [speech](../presentation/speech.md), [demo script](../presentation/demo-script.md).
- Source Next.js local, mock process-local. File PPTX/DOCX cuối, mẫu chính thức và danh tính học thuật chưa được chốt trong tài liệu này.

## 2. Giới hạn runtime hiện tại

`src/lib/store.ts` giữ DomainStore/SessionManager trong bộ nhớ. Không bền vững, không chia sẻ giữa process hoặc instance. Restart mất state. Auth là local test account, không phải Supabase Auth đã tạo.
Chat là deterministic mock; `LocalBudgetLedger` là reference một tiến trình, không bảo đảm giới hạn API phân tán. Không có paid provider enabled.
Media CMS dùng đường dẫn local; private upload/storage/delivery live chưa kích hoạt. Existing source guards từ chối nhiều môi trường host; không gỡ guard chỉ để deploy mock như production.

## 3. Quyền hiện hành

| Gói | Trạng thái | Ranh giới |
|---|---|---|
|A|GRANTED|Code/deps/build/test/browser/local commits trong V2, không tác động V1|
|B1|GRANTED|Metadata Supabase chỉ đọc, không dữ liệu khách/ảnh/Authusers hoặc tự nâng quyền|
|B2|NOT GRANTED|Không migration/table/policy/account/bucket/upload/testdata live|
|B3|NOT GRANTED|Không tạo account/project hosting, deploy, domain/environmentsecrets|
|B4|NOT GRANTED|Không credit/payment/OpenAI requests có phí|
|B5|NOT GRANTED|Không purge/revoke/dọn live resources|

Các gói bổ sung phải được Owner phê duyệt dựa trên artifact cụ thể, không suy diễn từ approval kiến trúc. Checkpoint local không phải chờ xin lại quyền A.

## 4. Cổng trước B2 — Supabase có ghi

Chuẩn bị để Owner xem:

- Target xác minh qua cấu hình/TLS, schema/object/role/bucket dự kiến; không xuất project secrets.
- Inventory B1 còn thiếu: effective column grants, function-mediated privileges, actual Auth/Storage policies và migration state trong phạm vi cho phép. Không suy ra quyền INSERT từ relation ACL đơn lẻ.
- B1 server timeout không đạt cấu hình yêu cầu; khảo sát bổ sung phải dùng và xác minh transaction-local timeouts.
- SQL chính xác/idempotence/preconditions/backward compatibility và rollback/recovery; không chạy lại migration chỉ vì file tồn tại.
- Bảo toàn V1 tables/constraints/startup guard, default/inherited grants và shared Auth settings. Namespace riêng không tự cách ly mọi tác động.
- Runtime least privilege; không owner/BYPASSRLS/service_role cho public form, không coi PostgreSQL role là end-user identity.
- Bootstrap đúng một admin, session store/mã hóa credential, key lifecycle; không để secrets trong code/log/prompt.
- Transaction publish/hide/trash/contact snapshot và race tests đa connection; idempotency durable/minimal receipt.
- Media immutable object keys, staging/validation trước công bố, signed upload capabilities, authorized private/public delivery và cache.
- Synthetic live testdata/tác động V1/phạm vi cleanup trong gói được duyệt; không đọc khách thật để kiểm thử.

Trước khi các bước trên có bằng chứng, không gọi CMS/Auth/Storage live là hoàn tất.

## 5. Cổng trước B3 — hosting

Owner chưa có tài khoản hosting trong baseline; Vercel là ứng viên. Cần:

- Account/plan/điều khoản/hạn mức runtime, database connections, function duration/payload, media transfer; không mặc định free là không có giới hạn.
- Exact build/runtime/env, secrets provisioning không lộ credential; strict HTTPS/cookie/CSRF/trustedproxy config.
- Durable shared store/session/rate-limit/idempotency/budget; mock store không thích hợp multi-instance.
- Noindex/metadata/HTTPstatus và direct routes; không dùng noindex như authentication.
- Browser/smoke/security/media/a11y/performance evidence trên đúng môi trường; rollback và thời gian ngừng triển khai.
- Không bỏ local guards để công khai bản mock khi chưa có thiết kế/Owner approval tương ứng.

## 6. Cổng trước B4 — OpenAI thật

- Model/giá/tài khoản/quyền truy cập hiện hành; ngân sách tổng≤USD5, khoản nạp không bắt buộc.
- Mọi đường gọi đi qua limiter/budget gate; atomic reservations bền vững, no hidden retries, concurrent/timeout/unknown usage accounting.
- Internal thresholdUSD4 là startingvalue, cần chứng minh upperbound từngrequest và khoảng dự phòng; dashboard budget không thay hardstop.
- Bound context/output/toolusage; không paidtools/vectorDB tự phát. Published source only, sanitize/minimize PII, retention provider được đánh giá.
- Bộ eval tiếng Việt/groundedness/out-of-scope/injection/handoff và tiêu chí đo; mock quality không suy ra model quality.
- Kill switch và form fallback; staged smoke/eval trong số tiền đã cấp. Không mở traffic thật trước kiểm tra.

## 7. Cổng trước B5 — kết thúc nghiệm thu

Chưa được phép thực hiện. Owner cần quyết định dữ liệu nào giữ/xóa, thời hạn, phương án archive/export, tắt deployment, revoke/rotate credentials và dọn tài nguyên V2. Không xóa tài nguyên V1 hoặc coi softdelete CMS là quyền purge.

## 8. Kiểm tra bàn giao cuối — đang chờ bằng chứng

- [ ] Revision/working tree và exact dependency lock được ghi.
- [ ] Lint/typecheck/unit/build mới nhất áp dụng cho đúng revision.
- [ ] Browser E2E và manual keyboard/screen reader/responsive, media reducedmotion/fallback.
- [ ] Snapshot/revision/idempotency/session conflict/rate errors được kiểm tra.
- [ ] LiveDB/Auth/Storage/provider/hosting được phân biệt rõ với mock, không đánh dấu thay.
- [ ] Video/ảnh có quyền, nguồn và dung lượng/performance đo thật.
- [ ] 75 AC có trạng thái và artifact trung thực; còn mở ghi rõ.
- [ ] Report/slides/speech đồng bộ, thông tin học thuật Owner cung cấp.
- [ ] Demo được đo10–15min, có backup thực được ghi nhãn.
- [ ] Không secrets/PII không cần thiết trong repo/screens/log/slide.
- [ ] Lỗi còn lại/knownlimits và quyền chưa cấp được bàn giao.

Snapshot main báo75unitPASS/typecheckPASS/initialbuildPASS/frontendownedlintPASS không điền tự động những ô này. Runtime hiện tiếp tục chỉnh và browser chưa được xác minh trong tài liệu này. Không có kết quả performance/người dùng/AI thật để báo cáo.
