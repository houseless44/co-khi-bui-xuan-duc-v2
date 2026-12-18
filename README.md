# Website Cơ khí Bùi Xuân Đức

Đồ án Cơ sở 2: website giới thiệu dịch vụ hàn nhôm, hàn sắt, mái tôn và trần la phông. Ứng dụng có các trang dịch vụ, công trình, giới thiệu, tin tức, liên hệ; CMS quản trị nội dung và gallery; chatbot tư vấn và hỗ trợ điền biểu mẫu.

## Công nghệ

Next.js App Router, React, TypeScript, Tailwind CSS; Supabase PostgreSQL, Auth và Storage private; OpenAI Responses API phía server; SQLite lưu sổ ngân sách AI cục bộ; Vitest và Playwright.

## Chạy thử không cần dịch vụ bên ngoài

Yêu cầu Node.js 24.x và npm.

```powershell
npm ci
npm run local:setup
npm run dev -- --port 3102
```

Mở http://127.0.0.1:3102. `local:setup` chỉ tạo `.env.local` khi chưa tồn tại, không ghi đè cấu hình hiện có. Chế độ mock dùng dữ liệu thử nghiệm và chatbot quy tắc; thay đổi dữ liệu trong bộ nhớ mất khi khởi động lại. Thông tin đăng nhập mock nằm trong `.env.local`, không đưa vào Git.

## Chạy với Supabase và OpenAI

Tham khảo `.env.local.example` để cấu hình biến server trong `.env.local`. Giữ nguyên tên biến `V2_*`: đây là hợp đồng cấu hình và tên tài nguyên database hiện có, không phụ thuộc tên thư mục dự án. Không dùng credential provisioning, `postgres` hoặc `service_role` làm runtime.

Trên máy đã cấu hình, giữ `.env.local` và `.local/ai-budget.sqlite` hiện có. Không khởi tạo lại hoặc xóa sổ ngân sách để vượt giới hạn AI. Với cài đặt mới và ngân sách được cấp riêng, `node scripts/setup-ai-budget.mjs` tạo sổ mới; script từ chối ghi đè sổ đã có. Bật AI cần cả `OPENAI_API_KEY` và `V2_OPENAI_ENABLED=1`. Tổng ngân sách được cấp tối đa 5 USD, ngưỡng dừng nội bộ 4 USD; không tự nạp credit. Supabase và OpenAI cần Internet.

```powershell
npm run build
npm start -- --port 3102
```

Hoặc chạy production nền trên Windows PowerShell:

```powershell
.\start-demo.ps1 -LocalOnly
.\stop-demo.ps1
```

Website: http://127.0.0.1:3102; quản trị: `/admin/login`. Script demo yêu cầu bản build, cấu hình Supabase và sổ ngân sách hiện có. Tùy chọn ngrok chỉ dùng khi đã cấu hình trên máy: `.\start-demo.ps1 -Tunnel ngrok -NgrokOrigin https://<hostname-cu-the>.ngrok-free.dev`. Không dùng wildcard hoặc đưa authtoken vào mã nguồn.

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `src/app` | Trang giao diện và API routes |
| `src/components` | Thành phần giao diện |
| `src/lib` | Nghiệp vụ, xác thực, dữ liệu, media và chatbot |
| `public` | Hình ảnh, video, font và nguồn media |
| `supabase` | SQL schema và nghiệp vụ; không tự chạy lên project live |
| `scripts` | Tiện ích phát triển, kiểm thử và demo |
| `tests` | Kiểm thử unit, integration và browser |

## Kiểm tra mã nguồn

```powershell
npm run typecheck
npm run lint
npm test
npm run test:e2e
```

Một số kiểm thử PostgreSQL cần môi trường thử riêng; không dùng database thật cho bộ kiểm thử. Chatbot không cam kết báo giá hoặc lịch thi công. Người dùng kiểm tra, sửa và chủ động gửi biểu mẫu.

Nguồn ảnh/video: [public/media-sources.md](public/media-sources.md). Giấy phép giao diện: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
