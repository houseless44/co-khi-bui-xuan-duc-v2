# Khảo sát website tham khảo Hoàng Nguyên — 10/11/2026

Phạm vi: nghiên cứu tổ chức thông tin, trình bày và điều hướng; không sao chép văn bản, mã nguồn, thiết kế hoặc media. Đây là nguồn tham khảo doanh nghiệp khác, không phải bằng chứng năng lực của Bùi Xuân Đức. Đối chiếu source V2 tại commit `00cb652` trước đợt cải tiến này; các thay đổi sau đó cần xem báo cáo kiểm chứng riêng.

## Phương pháp và giới hạn

Đọc HTML qua công cụ web và mở trực tiếp bằng Playwright/Edge headless. Lần chạy trong sandbox bị `net::ERR_NETWORK_ACCESS_DENIED`; lượt chỉ đọc có quyền mạng sau đó truy cập thành công các URL nêu bên dưới. Không đăng nhập, gửi form, thu thập dữ liệu khách hàng hoặc tải media tham khảo vào sản phẩm. Ảnh nội bộ ở `.artifacts/reference-audit/home-desktop.png` (1440×1000) và `home-mobile.png` (390×844), không dùng làm asset V2.

Đã bao phủ tất cả nhóm trang chính Owner yêu cầu và chọn mẫu trang con có giá trị; **không khẳng định đã đọc mọi bài lịch sử, mọi sản phẩm, mọi trang phân trang**. Sự có mặt của control không chứng minh backend hoạt động đúng. Không kiểm thử gửi yêu cầu, đăng ký đối tác, search hoặc mọi lựa chọn sắp xếp trên website tham khảo.

## URL và bằng chứng thực tế

| URL | Phương thức / kết quả | Điều thực sự quan sát |
|---|---|---|
| [Trang chủ](https://cokhihoangnguyen.com/) | Web + browser HTTP 200; ảnh desktop/mobile | Thanh liên hệ trên cùng, ba lối vào giới thiệu/sản phẩm/năng lực, sản phẩm nổi bật, video YouTube, thẻ tin, logo đối tác, footer nhiều nhóm. Browser không thấy native `<video>`; YouTube iframe `loading="auto"`. |
| [Giới thiệu](https://cokhihoangnguyen.com/gioi-thieu) | Web + browser HTTP 200 | Danh sách nội dung giới thiệu, sidebar tin nổi bật và breadcrumb. |
| [Giới thiệu chi tiết](https://cokhihoangnguyen.com/gioi-thieu-ve-chung-toi) | Web đọc được | Bài dài có chia mục và hình ảnh doanh nghiệp. Chỉ học cách chia thông tin; các claim doanh nghiệp không được chuyển sang V2. |
| [Năng lực](https://cokhihoangnguyen.com/nang-luc) | Web + browser HTTP 200 | Danh mục bài về thiết bị/năng lực, sidebar bài mới và tin nổi bật. |
| [Hồ sơ năng lực](https://cokhihoangnguyen.com/ho-so-nang-luc) | Web đọc được | Hồ sơ trình bày bằng nhiều hình; không xác minh độc lập nội dung hồ sơ. |
| [Năng lực sản xuất](https://cokhihoangnguyen.com/nang-luc-san-xuat) | Web đọc được | Bài dài dẫn sang các nhóm máy, kết hợp nội dung và hình. |
| [Máy laser](https://cokhihoangnguyen.com/may-laser) | Browser HTTP 200; web trước đó cache miss | Nội dung thiết bị, thông số và CTA; DOM có 6 `h1`. Không lấy cấu trúc heading này làm mẫu V2. |
| [Sản phẩm](https://cokhihoangnguyen.com/san-pham) | Web + browser HTTP 200 | Grid, link danh mục, phân trang, select `sort-by` với 7 lựa chọn. Đã xác minh control; chưa chứng minh tất cả cách sort hoạt động. |
| [Danh mục phay CNC](https://cokhihoangnguyen.com/sanpham/san-pham-phay-cnc) | Browser HTTP 200; web cache miss | Danh mục có URL riêng, grid và select sort. Không kết luận có bộ lọc kết hợp nhiều tiêu chí. |
| [Chi tiết EDM 5](https://cokhihoangnguyen.com/san-pham/edm-5) | Browser HTTP 200; web cache miss | CTA liên hệ, danh mục, sản phẩm bán chạy/liên quan. DOM không có `h1`; không sao chép hạn chế này. |
| [Khách hàng](https://cokhihoangnguyen.com/khach-hang) | Web + browser HTTP 200 | Thẻ doanh nghiệp, sidebar, phân trang. Không xác minh quan hệ thương mại của các bên. |
| [Khách hàng chi tiết](https://cokhihoangnguyen.com/cong-ty-tnhh-am-viet-nam) | Web đọc được | Trang chi tiết ngắn có breadcrumb và liên kết nội dung khác. Không sử dụng dữ liệu doanh nghiệp này cho V2. |
| [Tin tức](https://cokhihoangnguyen.com/tin-tuc) | Web + browser HTTP 200 | Danh sách có ảnh/tiêu đề/tóm tắt và sidebar bài mới. |
| [Bài khuôn mẫu](https://cokhihoangnguyen.com/khuon-mau-la-gi-gia-cong-khuon-mau-voi-cong-nghe-moi) | Web + browser HTTP 200 | Bài dài, sidebar liên kết khác; breadcrumb đi qua Khách Hàng dù là kiến thức, không nên bắt chước phân loại này. |
| [Liên hệ](https://cokhihoangnguyen.com/lien-he) | Web + browser HTTP 200 | Thông tin doanh nghiệp, form và Google Maps iframe `loading="lazy"`; DOM iframe thiếu title. Không gửi form hoặc xác minh pin của doanh nghiệp tham khảo. |

## Đối chiếu V2 trước khi chỉnh sửa

| Thành phần | Bằng chứng source V2 | Hướng xử lý |
|---|---|---|
| Trang chủ đa nhóm, video, quy trình, FAQ | `src/app/page.tsx`, `hero-video.tsx`, `faq-list.tsx` | Đã có; sắp nhịp lại, bổ sung nhóm khả năng tiếp nhận/kiến thức thay vì xây lại. |
| Dịch vụ chi tiết từ CMS, scope/section/FAQ | `src/app/services/[slug]/page.tsx`, `src/lib/types.ts` | Giữ nguồn công bố và ranh giới chatbot. Không thay bằng bản copy tĩnh lặp nội dung. |
| Tình huống mẫu, prefill và phản hồi minh họa | `request-examples.tsx`, `illustrative-feedback.tsx`, `illustrative-scenarios.ts` | Đã có; có thể thêm ngữ cảnh hộ gia đình/cửa hàng/doanh nghiệp vào trình bày, không tạo đối tác thực. |
| Bộ lọc công trình | `project-gallery.tsx` | Đã có lọc theo category. Không thêm pagination/sort giá chỉ vì website tham khảo có. |
| Breadcrumb, footer, điện thoại/Facebook | `page-intro.tsx`, `site-shell.tsx`, `business-profile.ts` | Đã có; bổ sung liên hệ ở topline và điều hướng tới khối kiến thức. |
| Motion, reduced motion, video điều phối | `motion-system.tsx`, `media-playback.ts`, `illustration-video.tsx` | Duy trì, kiểm tra thành phần mới được bao phủ. Không thay thư viện animation. |
| Nội dung kiến thức/tin và CMS bài viết | Không có route bài viết; `ContentKind` chỉ `service \| project` | Khối tư vấn tĩnh thuộc A; list/detail/search/CMS bài viết thuộc đề xuất B. |
| Bản đồ/chỉ đường | Contact hiện chỉ có địa chỉ và liên hệ | Bổ sung thẻ địa chỉ và Maps search. Không tự đặt pin. |
| Typography | `globals.css` dùng token body chung | Theo yêu cầu mới: desktop khoảng 16.2px, mobile ≥16px; không scale toàn giao diện. |

## Những điểm phù hợp và những điểm không chuyển sang V2

Điểm đáng học là tổ chức nhiều tầng thông tin: card dẫn tới trang sâu hơn, danh mục có URL, liên kết bài bên cạnh và CTA ở ngữ cảnh nội dung. V2 nên ưu tiên thông tin giúp khách mô tả yêu cầu, chọn dịch vụ và hiểu giới hạn tư vấn. Có thể dùng nhóm nội dung nhỏ trên home, liên kết nội bộ tới các section rõ ràng, tránh đưa toàn bộ bài dài vào trang chủ.

Ảnh browser cho thấy desktop dùng lưới nhiều cột, mobile chuyển thành các card xếp dọc; thanh liên hệ và cụm social giúp tìm kênh liên hệ nhanh. V2 giữ bản sắc navy/gold Engineering Corporate và menu gọn. Không cần chép màu xanh, nhiều hotline nổi, sidebar dày trên mọi trang hoặc bố cục thống kê. Không đưa số máy, nhân sự, chứng nhận, đối tác, kinh nghiệm, doanh thu hoặc lịch sử hoạt động của website tham khảo vào V2.

Từ các hạn chế DOM quan sát được, V2 cần giữ heading rõ, iframe có title khi đủ điều kiện dùng, breadcrumb đúng nội dung và tải media có kiểm soát. Đây là đánh giá thiết kế của nhóm phát triển, không phải kết quả audit toàn diện website Hoàng Nguyên.

## Địa chỉ và Maps

Owner cung cấp `ĐT76, Cồn Tiên, Quảng Trị, Việt Nam`. Tìm web theo chính địa chỉ cùng tên thương hiệu ngày 10/11/2026 không có kết quả đủ để xác minh tọa độ cơ sở. Điều đó **không chứng minh địa chỉ không tồn tại**. Chưa có Place ID hoặc tọa độ đã xác minh; chỉ triển khai liên kết tìm kiếm địa chỉ, không iframe pin phỏng đoán, không hứa đường tới đúng cửa xưởng. Nút “Chỉ đường” trong giai đoạn này cần đưa khách tới bước tìm/chọn kết quả, giải thích rõ trước khi mở.

[Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started) hỗ trợ search/directions, yêu cầu `api=1` và không cần API key. Dùng `https://www.google.com/maps/search/?api=1&query=...` với địa chỉ encode. Nếu sau này có vị trí được Owner xác minh, mới xem xét embed và directions tới Place ID; iframe dùng title, kích thước dự phòng và lazy loading theo [MDN iframe](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe#loading). Không cần tạo tài khoản hoặc API trả phí cho liên kết search.

## Phân nhóm thực hiện

**A được phép:** chỉnh typography/nhịp section, khối tiếp nhận nhu cầu, kiến thức tĩnh có liên kết anchor, góc thao tác minh họa, topbar liên hệ, thẻ địa chỉ/Maps search, điều chỉnh carousel hiện có và regression. Giữ nguyên 7 module/75 AC; bằng chứng test thuộc checkpoint triển khai của main agent.

**B chưa được phép:** hệ thống bài viết có route list/detail, taxonomy/search, CMS/lifecycle bài viết, kiểu dữ liệu/API/media/quyền mới. Xem [đề xuất mở rộng](../proposals/editorial-expansion.md). Không chuyển nội dung kiến thức tĩnh sang nguồn chatbot: AI tiếp tục chỉ dùng dịch vụ CMS đã công bố.
