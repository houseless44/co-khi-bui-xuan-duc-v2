# Nội dung, media và chuyển động — 10/11/2026

Phạm vi Gói A local/mock; giữ 7 module/75 tiêu chí. Không ghi Supabase, triển khai hosting hoặc gọi AI trả phí.

## Thay đổi

- Năm dịch vụ có phần tư vấn và FAQ trong cùng DTO bản làm việc/bản công bố CMS; trình sửa quản lý được nội dung plain text này. Không tự thêm cam kết phương án, giá, thời gian, bảo hành.
- Các trang bổ sung quy trình, lưu ý, phạm vi và chuẩn bị liên hệ. Business profile dùng đúng địa chỉ/điện thoại/Facebook Owner cấp; không tạo email hoặc giờ mở cửa.
- Chữ 18px desktop, tối thiểu 16px mobile. Sáu tình huống mẫu và phản hồi ghi rõ minh họa, carousel thủ công hỗ trợ phím. Handoff chỉ dịch vụ/revision/mô tả, khách được sửa rồi chủ động gửi; không có thông tin cá nhân hoặc autosubmit.
- Mẫu giới hạn theo chủ đề/tiêu đề/slug đã duyệt; đổi chủ đề CMS sẽ loại mẫu không phù hợp. Không phải bộ suy luận cho mọi dịch vụ mới.
- Ảnh nhôm/trần phù hợp hơn. Hero giảm từ 6.666.569 còn 1.651.169 bytes. Clip minh họa gia công 9 giây: 475.987 bytes; poster: 68.337 bytes. Nguồn/quyền: `public/media-sources.md`. Chưa có clip riêng được kiểm chứng quyền cho mọi dịch vụ; không nhận là công trình thật.
- Motion 14.12.0 + CSS: reveal/stagger, card lift/zoom/viền/shadow, header cuộn giữ chiều cao, carousel mượt, FAQ progressive và phản hồi nút/focus. Không dùng GSAP hoặc page-exit/crossfade giữ route cũ; trang mới dùng reveal nhẹ.
- Video minh họa chỉ có nguồn sau hover fine-pointer hoặc bấm phát; cảm ứng/reduced-motion dùng controls chủ động. Rời chuột tạm dừng; coordinator chỉ cho phát một video. Hero giữ phát trì hoãn desktop và không ngắt clip người dùng.
- SSR luôn hiển thị; reveal từ opacity0,96 về1, tối đa14px. Thiếu observer/lỗi animation có fallback; reduced-motion bỏ chuyển động. Native FAQ có height transition khi trình duyệt hỗ trợ.
- Đăng nhập/reset: `docs/handover/local-admin.md`. Không đổi tài khoản hiện tại. Reset không in giá trị, từ chối non-mock/multiline và cần restart.

## Review và hồi quy

Sub-agent phát hiện: reset có thể sửa cấu hình multiline; body CMS nhỏ hơn dữ liệu UTF-8 hợp lệ; mẫu gắn sai khi tái sử dụng ID; focus mất khi nút phát unmount; hover cũ áp dụng cảm ứng. Đã sửa. CMS body tối đa128KiB sau kiểm tra admin; contact/chat giữ32KiB. Có test delayed playback completion.

E2E lượt đầu17/19: hai lỗi test do chờ ảnh lazy ngoài slide và selector article không duy nhất. Đã sửa theo viewport/article dịch vụ. Tách viewport thành test riêng, giữ assertion/timeout và kiểm tra accessibility.

Lượt tiếp theo tìm thấy lỗi responsive thật: nhóm nút carousel co lại tại 1024px, gây scrollWidth1045px. Đã giữ chiều rộng nhóm nút bằng `flex-shrink:0`; kiểm tra lại scrollWidth1024px, không che overflow để giấu lỗi. Một assertion nội dung dùng từ khóa “Quy trình” quá cứng dù bài có phần “Các bước trao đổi”; thay bằng kiểm tra đủ năm phần nội dung và bài dài có ý nghĩa, giữ kiểm tra FAQ riêng.

## Kiểm chứng

Unit: 93/93 trong 11 files. Lint/typecheck đã đạt; kết quả cuối build/E2E ghi bổ sung bên dưới.

Lượt cuối trên working tree sau baseline `062a716`, 10/11/2026, Node24 / Next16.4.5 / Motion14.12.0 / Playwright1.65.0, production loopback Edge/Chromium:

| Lệnh | Kết quả |
| --- | --- |
| `npm run build` | PASS |
| `npm run lint` | PASS, không warning |
| `npm run typecheck` | PASS |
| `npm test` | 93/93, 11 files |
| `npm run test:e2e` | 25/25, 3,6 phút |

E2E gồm năm viewport320/375/768/1024/1440; sáu loại trang ở mobile/desktop với axe; năm bài dịch vụ và FAQ; mẫu điền form được sửa không tự gửi; reduced-motion; không JavaScript; thiếu observer; hover mute/play/leave-pause/single-video; phát chủ động cảm ứng và focus; cùng các bài auth, CMS, revision, snapshot, private media, chatbot/form và lỗi có sẵn. JSON run: `.artifacts/browser-results.json`; ảnh responsive: `.artifacts/home-*.png`. Không có skip hoặc hạ assertion accessibility. Sau test khởi động lại server mock để xóa trạng thái thử nghiệm trong bộ nhớ; không xóa tài nguyên live.

Không có Chrome DevTools MCP; dùng Playwright/Edge với context riêng, không profile cá nhân.

Ảnh đã xem trực tiếp: `.artifacts/refresh-home-1440.png`, `refresh-home-390.png`, `refresh-scenarios-390.png`; các ảnh service/scenarios khác cùng thư mục. Quan sát hero, CTA, độ đọc, nhãn minh họa và bố cục mobile/desktop. Screenshot section có thể chứa sticky header do cách chụp clipping; ảnh viewport dùng để đánh giá vị trí header.

Đo thăm dò local trong reduced-motion, sau khi cuộn tới carousel: 390px/body16px và 1440px/body18px, không tràn ngang, không pageerror, không request MP4 trước tương tác. Tổng transfer media của lượt cuộn tương ứng2.205.043 và1.658.018 bytes; đây không phải initial payload hoặc chứng nhận Core Web Vitals. Dữ liệu ở `.artifacts/refresh-browser-observations.json`. Credential scan133 file source/test/config/docs: không có giá trị secret cấu hình bị chép vào file; không in giá trị.

## Giới hạn

Mock không chứng minh live Auth/RLS/Storage/AI. Axe không thay thế screen reader, thiết bị vật lý hoặc engine khác. File nhỏ hơn không tự chứng minh Core Web Vitals. Các gate live và tài liệu nghiệm thu cuối vẫn còn chờ.
