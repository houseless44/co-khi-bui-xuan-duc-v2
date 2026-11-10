# Nâng cấp theo website tham khảo — 10/11/2026

Baseline trước đợt này: `00cb652`. Chỉ Gói A local; không đổi 7 module/75 tiêu chí, không ghi Supabase, triển khai hosting hoặc gọi AI trả phí.

## Nguồn và phạm vi

[Khảo sát Hoàng Nguyên](../research/hoang-nguyen-reference-2026-11-10.md) bao phủ các nhóm trang chính và mẫu trang con, có bằng chứng web/browser. Không khẳng định đọc mọi bài lịch sử hoặc kiểm chứng toàn bộ chức năng website tham khảo. Không dùng nội dung, mã, ảnh, video hoặc nhận diện thương hiệu của website đó trong V2.

## Hợp đồng giao diện áp dụng

Giữ navy/gold Engineering Corporate, mẫu trang và motion hiện có. Home chỉ giới thiệu ngắn từng nhóm, dẫn tới nội dung sâu trong các trang đã duyệt; primary action là liên hệ. Giữ biểu mẫu độc lập, dữ liệu công bố từ CMS và chatbot chỉ dùng dịch vụ. Không thêm trang/taxonomy/CMS tin tức dưới tên một cải tiến UI.

- Owner cập nhật typography: desktop khoảng 16,2px thay 18px; mobile vẫn tối thiểu 16px. Chỉnh có chọn lọc heading và nhịp nội dung, không dùng zoom/transform toàn giao diện. Assertion desktop cũ tối thiểu 17px được cập nhật theo yêu cầu Owner, giữ các kiểm tra reflow/contrast/keyboard.
- Home giữ dịch vụ/giới thiệu/công trình/video/quy trình/FAQ/phản hồi; chuyển tình huống về sau phần quy trình, thêm mục lục nhanh, khối làm rõ khả năng tiếp nhận, kiến thức và tra cứu địa chỉ. Không thêm số máy, nhân sự, khách hàng hay thành tích.
- Sáu hướng dẫn giáo dục nguyên bản trên `/about#guide-*`, ba thẻ preview ở home. Có ảnh minh họa được cấp quyền từ bộ asset hiện hành, ngày biên soạn thực 10/11/2026, mục lục, đọc thêm và liên kết dịch vụ chỉ khi có trong catalog công khai. Không có bài CMS, ngày xuất bản nghiệp vụ hoặc tin xưởng giả. Không thêm nội dung này vào nguồn chatbot.
- Nhu cầu mẫu thêm nhóm Hộ gia đình/Cửa hàng/Doanh nghiệp bằng fixture trình bày. Bộ lọc dùng button/aria-pressed, carousel reset về mục đầu; CTA vẫn điền revision/mô tả để khách sửa và chủ động gửi. Không có dữ liệu khách hàng thật.
- Topline có điện thoại/Facebook; footer và sidebar dịch vụ dẫn tới các hướng dẫn. Breadcrumb, gallery, form và CMS hiện hành được giữ.
- Maps: chưa xác minh ghim/Place ID tại địa chỉ Owner cấp. Chỉ có Google Maps search `api=1&query=...`, không tọa độ hoặc iframe giả định. Khách được nhắc chọn đúng kết quả trước khi chỉ đường. Không API key, không tải Google trước tương tác; vì chưa nhúng iframe nên không có tải bản đồ nền cần trì hoãn. Embed/chỉ đường trực tiếp chờ vị trí được xác minh.

## Phản biện và kiểm chứng

Review độc lập phát hiện quy tắc CSS cũ ẩn mọi link topline dưới 800px, làm mất liên hệ mobile. Đã khôi phục display cho nhóm link mới và thêm assertion mobile/desktop. Không có phát hiện cụ thể khác trong lượt review; đây không thay thế kiểm thử trình duyệt.

Lượt browser đầu bị `ERR_CONNECTION_REFUSED` vì server local từ phiên trước đã dừng; đây không được tính là RED chứng minh tính năng hay lỗi sản phẩm. Bản production mới được build/start trước lượt kiểm chứng cuối.

Kiến thức: 3 test focused RED→GREEN; full unit lần đầu 97/97. Kết quả cuối build/lint/typecheck/unit/E2E/ảnh được bổ sung sau khi chạy.

Lượt production đầu: 32/32 E2E đạt. Quan sát ảnh phát hiện `<img height>` khiến ảnh guide bị cao/crop quá mức dù CSS có aspect-ratio. Bổ sung test giữ tỷ lệ ảnh: RED trên bản cũ (ratio1,11875 thay1,5 ở mobile), sửa `height:auto`, giữ khung3:2, figure sticky ở desktop và static ở mobile. Sau sửa chạy build và regression lại. Không nới timeout hoặc bỏ assertion để đạt kết quả.

Đã xem ảnh V2 tại 390/1440px: `.artifacts/reference-home-*.png`, `reference-knowledge-*.png`, `reference-location-*.png`, `reference-guide-*.png`. Xác nhận bố cục, nhãn minh họa, typography, liên hệ mobile và tỷ lệ ảnh sau sửa. Đo thăm dò `.artifacts/reference-observations.json`: body16px/16,2px tương ứng; không tràn ngang, không pageerror, không iframe hoặc request Google nền. Không coi đây là chứng nhận Core Web Vitals, screen reader, thiết bị vật lý hoặc mọi engine. Dùng Playwright/Edge context riêng; Chrome DevTools MCP không có trong phiên.

Scan 142 file source/test/config/docs: không có giá trị secret cấu hình bị chép vào file. Không in giá trị hoặc chỉnh `.env.local`. Dependency không thay đổi trong đợt này.

## Kết quả cuối

Source commits: `1d4a0ae` (nội dung/fixture và unit), `8461d0d` (tích hợp UI và E2E).

Ngày 10/11/2026, working tree sau baseline `00cb652`; Next16.4.5/React19.3.1/TypeScript6.0.3, Playwright1.65.0 với Edge/Chromium, server production loopback. Dữ liệu và xác thực là mock local.

| Lệnh | Kết quả |
| --- | --- |
| `npm run build` | PASS |
| `npm run lint` | PASS, không warning |
| `npm run typecheck` | PASS |
| `npm test` | 97/97, 12 files |
| `npm run test:e2e` | 33/33, 4,5 phút |

33 kịch bản gồm bộ lọc nhóm nhu cầu/handoff; năm viewport; sáu loại trang và axe; guide anchor/tỷ lệ ảnh; Maps search không pin hoặc request nền; mobile topline; typography; toàn bộ auth/CMS/media/revision/snapshot/chat/form/motion/fallback có sẵn. Không skip. JSON cuối `.artifacts/browser-results.json`; RED ảnh có output riêng `.artifacts/aspect-red`, không ghi đè bằng chứng lượt cuối.

Sau kiểm thử restart server mock để bỏ dữ liệu test trong bộ nhớ. Không dọn dữ liệu live. Kết quả local không chứng minh Supabase Auth/RLS/Storage hoặc OpenAI thật; các quyền B2–B5 vẫn chưa được cấp. Phạm vi kiểm thử không tự thay thế hoặc cộng thêm vào 75 tiêu chí đã duyệt.

## Mở rộng chưa được cấp quyền

[Đề xuất tổng hợp](../proposals/editorial-expansion.md) so sánh M1 thư viện đọc với M2 thư viện + CMS bài viết; tên M1/M2 tránh nhầm với các gói quyền B1/B2 hiện hữu. Chưa tạo route bài viết, search API, schema/migration, quyền hoặc module mới. Chi phí công sức là ước lượng, không là cam kết lịch hoặc khoản thanh toán.

## Nguồn kỹ thuật

- [Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started): search không cần API key, encode query, không suy ra pin chính xác.
- [Next.js Link — anchor](https://nextjs.org/docs/app/api-reference/components/link#scrolling-to-an-id): điều hướng tới section trong các trang có sẵn.
- [MDN font-size](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/font-size): chỉnh kích thước chữ độc lập với scale giao diện.
- [OSHA welding](https://www.osha.gov/welding-cutting-brazing), [fall protection](https://www.osha.gov/fall-protection): ngữ cảnh nhận biết rủi ro; không dùng như quy định Việt Nam hoặc chỉ dẫn tự thi công.
