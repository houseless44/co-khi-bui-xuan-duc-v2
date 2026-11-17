# Website Cơ khí Bùi Xuân Đức V2

Website dịch vụ tiếng Việt theo Engineering Corporate, CMS và chatbot hỗ trợ tiếp nhận yêu cầu. Phục vụ trình diễn/kiểm thử/nghiệm thu Đồ án Cơ sở 2 với dữ liệu thử nghiệm; hình minh họa không chứng minh thi công thực tế.

## Tài liệu
- [Nâng cấp theo tham khảo Hoàng Nguyên](docs/evidence/reference-refresh-2026-11-10.md), [đặc tả M2 đã duyệt local/mock](docs/specs/editorial-m2.md), [đề xuất bài viết lịch sử](docs/proposals/editorial-expansion.md).
- [Quyền và quy tắc](AGENTS.md), [intent](docs/intent.md), [capability map](docs/capability-map.md).
- [Kiến trúc đã duyệt](docs/decisions/0001-architecture.md), [specs](docs/specs/README.md), [75 tiêu chí](docs/acceptance-matrix.md).
- [Kế hoạch](tasks/plan.md), [checklist](tasks/todo.md), [bằng chứng](docs/evidence/README.md).

## Local
Mock-first; không cần credential live để phát triển local. Cài bằng `npm ci --ignore-scripts --cache .cache/npm`, rồi chạy `node scripts/setup-local.mjs` để tạo `.env.local` riêng nếu chưa tồn tại. Script không in mật khẩu và không ghi đè cấu hình có sẵn. Xem thông tin đăng nhập trong file local này, không đưa vào báo cáo hoặc Git.

Các lệnh:
- `npm run dev`: loopback.
- `npm run build`, `npm run typecheck`, `npm run lint`, `npm test`.
- `npm run test:e2e`: build bản sao trong `.artifacts`, chạy đủ browser test thành hai nhóm trên server riêng với credential thử nghiệm chỉ giữ trong bộ nhớ; không dùng server Owner cổng 3000.
- `npm run test:e2e:direct`: Playwright trực tiếp, chỉ dành cho server thử nghiệm riêng đã chuẩn bị; `V2_E2E_PORT` chọn cổng loopback, mặc định 3002.
- `npm run local:setup`: tạo cấu hình local nếu chưa tồn tại.
- `npm run local:reset`: chủ động tạo lại mật khẩu mock; cần dừng rồi khởi động lại server.

Đăng nhập tại `/admin/login` bằng `LOCAL_ADMIN_EMAIL` và `LOCAL_ADMIN_PASSWORD` trong `.env.local`, mở trực tiếp bằng editor trên máy của bạn. Không in hoặc gửi các giá trị này. Xem [hướng dẫn đăng nhập/reset an toàn](docs/handover/local-admin.md).

Sau build, chạy `npm start` để mở bản production tại `http://127.0.0.1:3000`. E2E mặc định tự quản lý bản build/server riêng, không cần dừng hay khởi động lại server này. Mỗi nhóm có trạng thái mới để không dùng chung counter đăng nhập; giới hạn sản phẩm vẫn là 10 lần/15 phút. Playwright dùng Edge đã cài nếu có; nếu không, tải Chromium vào cache V2 với `PLAYWRIGHT_BROWSERS_PATH=.cache/ms-playwright` theo cú pháp shell rồi `npx playwright install chromium`.

Dữ liệu, phiên quản trị và thay đổi CMS local nằm trong một tiến trình, mất khi restart. Ảnh upload local nằm trong `.artifacts/local-media`; chưa dùng Supabase Storage. Chatbot hiện là phản hồi giả lập, chưa gọi OpenAI.

[Checkpoint thực tế 10/11](docs/evidence/checkpoint-local-2026-11-10.md) ghi kết quả và giới hạn; xem [bản thảo báo cáo](docs/report/report.md), [slide](docs/presentation/slides.md) và [kịch bản demo](docs/presentation/demo-script.md).

Danh sách lệnh không chứng minh đã chạy. Xem evidence/checklist để biết kết quả.
A (coding local) và B1 (metadata Supabase chỉ đọc) đã cấp. B2 ghi Supabase, B3 hosting, B4 AI có phí, B5 cleanup chưa cấp. Không sửa V1 hoặc đưa secrets vào git/log/tài liệu.
Mục tiêu19/11/2026 cho website/báo cáo/slide/bài nói; demo10–15phút. Chưa xác nhận hạn nộp chính thức riêng từng sản phẩm hoặc gia hạn.
