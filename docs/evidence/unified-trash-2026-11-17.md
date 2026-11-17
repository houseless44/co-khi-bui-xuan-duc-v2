# Thùng rác bài viết — 17/11/2026

Owner báo không thấy bài viết trong `/admin/trash`. Nguyên nhân: giao diện chung chỉ có Dịch vụ/Công trình, trong khi thùng rác bài viết đã tồn tại riêng ở `/admin/articles/trash`. ArticleStore thực hiện xóa mềm, không có thao tác xóa vĩnh viễn.

Đã thêm lựa chọn Bài viết vào thùng rác chung, hỗ trợ `/admin/trash?kind=article` và giữ đường dẫn cũ. Khôi phục đưa bài viết về Nháp, bỏ bản công bố; cần xuất bản lại để công khai. Không thay đổi API, quyền hoặc dữ liệu Supabase.

## Bảo toàn dữ liệu đang chạy

Không dừng/restart production local cổng 3000. Đọc qua API quản trị local thấy 7 bài đang hoạt động và 13 bài trong thùng rác, gồm dữ liệu kiểm thử. Đã lưu snapshot bài viết trong `.artifacts/recovery/articles-before-trash-fix.json` (ignored, không đưa vào Git hoặc public). Chưa xác định chính xác bài Owner muốn khôi phục nên chưa tự khôi phục hàng loạt.

Server mock dùng bộ nhớ: restart làm mất thay đổi chưa được lưu bền vững. Snapshot này chỉ bảo toàn bài viết; không chứng minh persistence hoặc backup toàn hệ thống. Server 3000 giữ phiên bản cũ, vẫn có đường dẫn khôi phục riêng. Bản sửa được kiểm thử trên dev cổng 3001.

## Kiểm chứng

- Regression unit đã RED khi thiếu nút Bài viết, GREEN sau sửa.
- `npm run lint`, `npm run typecheck`: PASS.
- `npm test`: PASS, 127 tests / 19 files.
- Playwright focused trên 3001: tạo/xuất bản/xóa mềm, chọn Bài viết bằng bàn phím, xác nhận khôi phục, kiểm tra Draft/không công khai và các deep link. Kết quả lần đầu sau sửa: 1 PASS. Lần kiểm tra ban đầu truy vấn danh sách trước khi chờ thông báo hoàn tất đã thất bại; bổ sung chờ thành công và dùng bộ lọc `trash=0` rõ ràng, không bỏ assertion nghiệp vụ.
- Review: lựa chọn loại nội dung giới hạn union; backend Auth/CSRF không thay đổi; không mở đường xóa vĩnh viễn; không thêm dependency.
- Chưa chạy production build hoặc toàn bộ E2E cho thay đổi này: tránh ghi đè `.next`/reset server đang giữ dữ liệu Owner. Kết quả build/E2E baseline trước đó không được coi là kết quả mới.

Live Auth/RLS/Storage/database và B2 vẫn chưa được kiểm chứng hoặc cấp quyền ghi.
