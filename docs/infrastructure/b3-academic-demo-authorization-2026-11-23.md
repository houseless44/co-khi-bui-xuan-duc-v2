# B3 — Owner duyệt demo học thuật, 23/11/2026

Quyết định mới của Owner supersede các gate vận hành doanh nghiệp trong kế hoạch B3 trước đó. Mục tiêu: một URL Internet để giảng viên kiểm tra/chấm đồ án, không phải production kinh doanh.

Được phép tạo và deploy **một Render Free Web Service, một instance, ưu tiên Singapore**, sử dụng Supabase B2 hiện có; chuyển runtime secrets qua kênh an toàn, kiểm tra chức năng qua HTTPS. Không domain/DNS, gói trả phí, payment method, autoscaling, cơ sở dữ liệu/cache/monitoring mới, B4 hoặc B5. Nếu gặp OOM hoặc blocker bảo mật thực sự thì dừng đúng bước, không nâng gói.

Không còn dùng benchmark Linux trước deployment, giám sát nâng cao, review độc lập đang bị usage limit hoặc diễn tập rollback nâng cao làm điều kiện chặn lần deploy demo. Local evidence 351 unit,40 browser, build/lint/typecheck/audit và khoảng209MiB RSS được giữ như bằng chứng chuẩn bị, không giả thành live evidence.

Giữ các điều kiện thiết yếu: exact service/HTTPS origin binding, HttpOnly/Secure/SameSite cookie, server Auth/quyền/CSRF, TLS và ba DB runtime role tối thiểu, reader media riêng/private Storage, body/concurrency/login limits. `global-demo` được giữ làm lựa chọn kỹ thuật bảo thủ cho một admin: không tin IP header, giới hạn đăng nhập chung10/15phút cộng account budget. Có thể tạm ảnh hưởng admin nếu budget bị người ngoài dùng hết; không gọi đây là per-IP limiter. Không mở rộng hạ tầng để giải quyết giới hạn demo này.

## Thực thi tối thiểu

1. Xác thực Render trên máy, xác định workspace và repository nguồn. Git hiện chưa có remote; quy tắc AGENTS cấm push vẫn cần Owner cho phép đúng repository/nhánh nếu phải upload source. Không yêu cầu token trong chat.
2. Tạo service Free với auto-deploy off, Node24.22.1 theo [patch mặc định hiện hành Render](https://render.com/docs/node-version), build bằng lockfile, `start:hosted`. Không gửi runtime secret ở argv/log/file manifest; chỉ allowlist vào request TLS. Không chuyển owner/provisioning/service_role/CLI/admin password/OpenAI key làm runtime.
3. Nếu service ID/hostname chưa có thì giữ activation fail-closed; đọc target provider cấp, bind đúng rồi mới activate/deploy đúng commit. Không giả đã có target trước khi provider tạo.
4. Kiểm tra URL công khai/dịch vụ/bài viết/hình ảnh, negative private API/CSRF, login Secure cookie, CMS create/edit/publish bằng synthetic canary, contact lưu vào Supabase, logout. Dữ liệu test có nhãn, không xóa cứng hoặc đọc liên hệ thật để báo cáo.
5. Báo URL, release/target, kết quả thực tế và giới hạn. Free có thể ngủ/wake và suspend do quota/outbound; không cron/ping để né sleep. Thất bại thì giữ fail-closed hoặc dừng service demo theo quyền, không reset/restore đè Supabase/V1.

## Công cụ và access hiện tại

Render CLI2.38.0 tải portable từ release chính thức vào `.cache/render-cli`, archive SHA-256 `66242b2b97f5188ae6f129cd876ad5ba2dedc8e2353cd90d9c8f99eb200ae3a9`, khớp GitHub asset digest. Credential CLI dùng `.cache/render-cli/cli.yaml`, thư mục bảo vệ Windows ACL. Không đổi global config. Git Credential Manager2.6.1 có sẵn.

Tại checkpoint này chưa có Render login, Git remote hoặc URL Internet. Đã yêu cầu Owner đăng nhập bằng CLI trên máy và cung cấp URL repository/quyền push nhánh deployment riêng. Đây là điều kiện access thực tế, không phải xin lại quyền deploy Free đã cấp.
