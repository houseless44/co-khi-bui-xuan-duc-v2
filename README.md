# Website Cơ khí Bùi Xuân Đức V2

Website dịch vụ tiếng Việt theo Engineering Corporate, CMS và chatbot hỗ trợ tiếp nhận yêu cầu. Phục vụ trình diễn/kiểm thử/nghiệm thu Đồ án Cơ sở 2 với dữ liệu thử nghiệm; hình minh họa không chứng minh thi công thực tế.

## Tài liệu
- [Quyền và quy tắc](AGENTS.md), [intent](docs/intent.md), [capability map](docs/capability-map.md).
- [Kiến trúc đã duyệt](docs/decisions/0001-architecture.md), [specs](docs/specs/README.md), [75 tiêu chí](docs/acceptance-matrix.md).
- [Kế hoạch](tasks/plan.md), [checklist](tasks/todo.md), [bằng chứng](docs/evidence/README.md).

## Local
Mock-first; không cần credential live để phát triển local. Sau setup, kiểm tra scripts thực tế rồi chạy:
- `npm run dev`: loopback.
- `npm run build`, `npm run typecheck`, `npm run lint`, `npm test`.
- `npm run test:e2e`: trình duyệt.

Danh sách lệnh không chứng minh đã chạy. Xem evidence/checklist để biết kết quả.
A (coding local) và B1 (metadata Supabase chỉ đọc) đã cấp. B2 ghi Supabase, B3 hosting, B4 AI có phí, B5 cleanup chưa cấp. Không sửa V1 hoặc đưa secrets vào git/log/tài liệu.
Mục tiêu19/11/2026 cho website/báo cáo/slide/bài nói; demo10–15phút. Chưa xác nhận hạn nộp chính thức riêng từng sản phẩm hoặc gia hạn.

