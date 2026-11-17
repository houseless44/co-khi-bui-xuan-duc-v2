# Chuẩn bị B2 — 17/11/2026

## Phạm vi và kết quả

Tiếp tục Gói A; không kết nối hoặc ghi Supabase, không hosting, không API trả phí. Giữ server mock cổng 3000 và snapshot bài viết của Owner; không build đè `.next` đang phục vụ server đó.

Hồ sơ đã có:

- [Gói thực hiện](../infrastructure/b2-execution-proposal.md): preflight, manifest/checksum, migration ledger, quyền theo operation, canary, 13 ca concurrency, bảo toàn V1 và recovery.
- [Auth/Storage](../infrastructure/b2-auth-storage.md): opaque session bền vững, AEAD/refresh fencing/shared limiter, private media, public eligibility, identity reader có điều kiện.
- [Khoảng trống nghiệm thu](unverified-criteria-2026-11-16.md): giữ nguyên 75 tiêu chí; M2 tách riêng. Báo cáo, slide, bài nói và demo đã phân biệt local/live, mốc 19/11 và lịch 12 phút dự kiến; chưa diễn tập đo thời gian.

Lát cắt mới trong `postgres-transactions.ts`: hide/trash/restore dùng một connection độc quyền, row lock và expected version; restore Draft/clear publication pointer nhưng không xóa revisions/slug claims. Không mở API runtime mới, không xác thực hoặc cấp quyền thay caller. Create/save, slug reconciliation và admin-status SQL còn thiếu.

## Kiểm thử và review

Ba ca mới được chạy RED (thiếu lifecycle model), sau đó GREEN. Bộ SQL transaction hiện 11 ca; có rollback sau UPDATE bị lỗi, stale version/state, giữ revision/claim, republish revision tăng và replay/snapshot contact sau hide/trash/restore. Đây là PGlite một connection; chưa phải concurrency nhiều session hoặc kiểm chứng quyền Supabase.

`npm run lint`: PASS. Full `npm test`: **130/130, 19 files PASS**. Typecheck phát hiện generic của wrapper fault-injection trong test; đã sửa để chuyển tiếp đúng `query<T>`. Chạy lại `npm run typecheck`: PASS và focused SQL transaction **11/11 PASS** sau sửa. Không đổi assertion hoặc giảm kiểm tra.

Reviewer độc lập `b2_core_package` chỉ đọc code/tests/hai tài liệu: không thấy blocker mới của lifecycle model; yêu cầu cập nhật inventory/test count và đưa conditional media-reader identity vào bảng quyền tổng hợp. Hai điểm đã sửa. Reviewer không chạy test hoặc xác minh live.

Không chạy lại production build/toàn bộ browser regression trong lát cắt SQL này; không có route/UI runtime mới. Baseline build/E2E trước đó không được tính là kết quả của thay đổi mới.

## Những gate chưa đóng

1. Migration apply/recovery/ledger được kiểm thử và freeze thành manifest; draft hiện vẫn ROLLBACK, không phải bản được apply.
2. Runtime DAL/operations đầy đủ, quyền thực và binding session đáng tin cậy; không thể đổi env để dùng live.
3. PostgreSQL native nhiều connection độc lập, 13 ca concurrency và crash/COMMIT-ACK; chưa có engine được chạy cho phần này.
4. Provider Auth, encrypted durable session/refresh/limiter và Storage authority cô lập; reader identity chỉ là phương án có điều kiện.
5. Fresh B1 metadata/grants/RLS/Auth/Storage/migration visibility, target attestation và baseline V1. Lần inventory 09/11 chưa thay bằng quan sát mới.

Rollback dự kiến là disable entry points/revoke authority V2 đã biết, bảo toàn rows/objects; không DROP/CASCADE/purge hoặc restore đè shared project. Chưa có script rollback live được nghiệm chứng.

## Đầu vào thực sự cần Owner khi chuẩn bị apply

- Xác nhận target qua kênh quản trị và cấp B2 cho exact manifest sau khi local gates đạt; không xin quyền ghi rộng trên artifact chưa hoàn tất.
- Owner tự apply hoặc cung cấp provisioning access tạm thời cùng runtime credentials riêng qua cấu hình kín; không gửi secrets trong chat.
- Chỉ định tạo mới hay liên kết account admin V2 và kênh recovery.
- Cho phép bucket/policy V2 và synthetic canary; nếu reader identity qua gate cô lập, approval phải bao gồm identity hạ tầng đó. Không đổi Auth settings hoặc policy V1 để né giới hạn.

Chưa cần hỏi lại stack, scope, deadline hoặc ngân sách. M2 live chỉ trình nếu muốn mở rộng từ local/mock; B3/B4/B5 tiếp tục tách riêng. Còn hai ngày tới 19/11: local/tài liệu có thể tiếp tục, nhưng không đủ căn cứ hứa nghiệm thu live chỉ nhờ được cấp credential; còn công việc adapter và kiểm chứng thực.
