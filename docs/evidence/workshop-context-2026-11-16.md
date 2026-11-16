# Hình ảnh bối cảnh xưởng và PageIntro — 16/11/2026

Phạm vi: yêu cầu Owner bổ sung media minh họa trong Gói A; không mở module, không thay 75 tiêu chí gốc hoặc tiêu chí M2. Không Supabase/live, hosting, API AI hoặc media trả phí. Baseline trước thay đổi: `d1d8ebf`; media được lưu riêng tại `dd28559`.

## Thay đổi đã triển khai

- Bốn ảnh stock có nguồn Pexels: không gian xưởng nhỏ, người làm nghề, trao đổi bản vẽ, xe nâng/khu vật tư thép. Tất cả 1200px, WebP, tổng **269.280 byte**, từng file dưới100KB. Nguồn/tác giả/giấy phép/ngày kiểm tra/hash tại [media-sources](../../public/media-sources.md). Ảnh flycam trung tâm logistics lớn đã xem nhưng không đưa vào public vì sai cảm giác quy mô.
- `PageIntro` nhận media tùy chọn; giữ phiên bản không ảnh. Các trang Liên hệ/Giới thiệu/Dịch vụ/Công trình/Tin tức dùng nền navy, chữ sáng, ảnh phụ trợ và chú thích liền kề. Chữ không nằm trong bitmap; ảnh và caption không thay heading/nội dung.
- Trang Liên hệ có CTA bàn phím đi thẳng tới biểu mẫu, ảnh trao đổi bản vẽ ở intro và góc xưởng ở phần phụ trợ. Không thay validation hoặc luồng gửi dữ liệu.
- Trang chủ/Giới thiệu thêm gallery bối cảnh xưởng–trao đổi–vật tư. Không đặt tên người trong ảnh là nhân viên/khách thật và không dùng làm testimonial hoặc bằng chứng công trình.
- Ảnh đầu trang eager/high priority; ảnh phụ lazy, kích thước/tỷ lệ được giữ chỗ. Media từ cùng origin, không tải Pexels lúc chạy. Không thêm video hoặc tự phát mới; clip có poster và điều khiển cũ giữ nguyên.
- Scroll reveal/stagger dùng hệ motion hiện hữu, vẫn hiển thị nội dung từ SSR và tôn trọng reduced motion. Đã cập nhật selector mô tả sau thay đổi cấu trúc PageIntro.
- Sửa lỗi accessibility phát hiện trong kiểm tra: nút video minh họa có accessible name chứa chữ hiển thị; ảnh dự phòng dùng alt chung phù hợp thay vì giữ mô tả ảnh gốc không còn đúng.

## Kiểm chứng

Unit test PageIntro: RED khi chưa có media, GREEN sau triển khai. Kiểm tra giới hạn ảnh, metadata và provenance bằng sharp/fs. Full unit: **126/126 đạt**; lint, typecheck và production build đạt.

Đã xem screenshot PageIntro Liên hệ desktop1440/mobile390. Script Playwright/Edge đo Liên hệ và Giới thiệu ở320/390/768/1024/1440: không tràn ngang, không pageerror. Artifact `.artifacts/context-*.png` và `.artifacts/context-visual.mjs` giữ local, không commit. DevTools MCP không có trong phiên; dùng Edge thực qua Playwright.

Các bài browser bổ sung kiểm tra label/ảnh tải/caption/h1/axe, keyboard CTA, reduced motion, ảnh hỏng/fallback, không request ảnh stock bên ngoài, không MP4 trên Liên hệ và nội dung không JavaScript. Hồi quy gồm các luồng CMS, chatbot, biểu mẫu, SEO và motion cũ.

| Lệnh / kiểm tra cuối | Kết quả |
| --- | --- |
| `npm run build` | Đạt, production Next.js |
| `npm run lint` | Đạt, không suppress hoặc giảm ngưỡng |
| `npm run typecheck` | Đạt sau build |
| `npm test` | **126/126**, 18 file đạt |
| `npm run test:e2e` | **39/39**, Edge/Chromium loopback, một worker, 2,8 phút |
| Hash media / secret scan | 4/4 hash khớp provenance; 177 file quét không có giá trị secret cấu hình |

E2E chạy tuần tự trên server production mới; không hạ giới hạn đăng nhập. Không chỉnh mã ứng dụng sau lần build/hồi quy này. Lần kiểm tra đầu phát hiện nhãn nút video không khớp chữ hiển thị; đã sửa và chạy lại toàn bộ, không tắt axe.

Review độc lập source/CSS/ảnh/provenance không phát hiện blocker mới; đã xử lý lưu ý alt ảnh dự phòng. Quét secret không tìm thấy giá trị cấu hình trong source/tài liệu. Không giảm ngưỡng, skip test hoặc tự nhận full WCAG/Core Web Vitals đã được chứng minh.

## Điểm còn thiếu

Không có tư liệu thật được xác minh của cơ sở: mặt tiền/flycam, đội ngũ, khách hàng, xe chở vật tư hay bàn giao thực tế. Bộ ảnh hiện tại chỉ bổ sung bối cảnh minh họa; không bổ sung claim năng lực, quyền sở hữu thiết bị hoặc công trình đã làm. Không dùng ảnh xưởng làm hướng dẫn trang bị/an toàn lao động. Đánh giá WCAG toàn diện, Core Web Vitals trên hosting và quyền sử dụng khi phát hành thật vẫn là gate riêng.
