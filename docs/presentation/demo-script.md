# Kịch bản demo — dự kiến 10–15 phút cả phần trình bày

**Cập nhật17/11/2026; chưa diễn tập đo thời lượng.** Các luồng browser local có bằng chứng ở [checkpoint M2](../evidence/m2-core-2026-11-16.md) và [checkpoint media](../evidence/workshop-context-2026-11-16.md): snapshot126unit/39E2E đạt tại `a4e07c7`, không thay cho một lần diễn tập trọn bài hoặc kiểm chứng source sau đó. Demo dự kiến5phút, nằm trong11phút nội dung +1phút dự phòng = **12phút toàn bài**. Đồng bộ [slides](slides.md), [speech](speech.md), [report](../report/report.md).

## 1. Điều kiện trước khi chạy

- Main agent xác nhận revision, typecheck/lint/unit/build và kết quả browser mới nhất; không dùng log cũ cho source mới.
- Dùng một local server loopback đã cấu hình mock được phép. Ví dụ truy cập `http://127.0.0.1:3000`; kiểm tra port thực tế. Không mở ra internet hoặc dùng `0.0.0.0`.
- `APP_MODE=mock`, `ALLOW_LOCAL_MOCK=1`; tài khoản local do người vận hành cấu hình riêng, không chụp/ghi mật khẩu hoặc token. Không đưa giá trị môi trường vào slide/log.
- Không Supabase writes, không OpenAI, không hosting. Không copy credential V1.
- Chạy một tiến trình/instance trong suốt demo. State nằm trong bộ nhớ; restart mất yêu cầu/session và khởi tạo fixture lại. Đây không phải bằng chứng dữ liệu bền vững.
- Mở tab khách (ẩn danh nếu cần) và tab quản trị, cùng origin. Điều hướng frontend không thay cho kiểm tra backend quyền.
- Chỉ dữ liệu tổng hợp. Họ tên dùng “Người thử nghiệm V2”; điện thoại dùng dữ liệu test đã thống nhất phù hợp validation, không gọi/SMS và không dùng số người ngoài. Ảnh/log bằng chứng che số nếu không cần thấy toàn bộ.
- Kiểm tra quyền sử dụng video/ảnh và fallback trước buổi trình bày; nếu chưa đủ bằng chứng không tuyên bố “video đã đạt hiệu năng”.

## 2. Dữ liệu và trang chuẩn bị

M2 bổ sung `/news`, `/news/[slug]`, `/admin/articles` và thùng rác bài viết. Owner đã chấp thuận kết quả M2 local/mock, chưa nghiệm thu live. Demo dành20giây mở bài công bố và chỉ nguồn tham khảo, không thêm cả luồng CRUD vào thời gian5phút. Bằng chứng vòng đời bài viết xem checkpoint16/11; E2E không thay diễn tập. Trước buổi trình bày đối chiếu đường vào thùng rác bài viết với UI hiện hành; lỗi hoặc thay đổi sau checkpoint phải có bằng chứng mới, không suy từ ảnh cũ.

Theo fixture hiện đọc được: dịch vụ **Mái tôn & sửa mái dột**, slug `mai-ton`, trang `/services/mai-ton`. Admin `/admin/login`, CMS `/admin/services`, yêu cầu `/admin/requests`. Source có thể thay đổi; đối chiếu UI/router trước diễn tập.

Đề xuất thay mô tả ngắn bằng một câu có căn cứ, ví dụ “Tiếp nhận nhu cầu mái tôn và sửa mái dột; làm rõ hiện trạng trước khi trao đổi phương án.” Không thay tên/slug trong demo chính để tránh mất liên kết hoặc thay logic nhận diện mock.

Câu chat: “Nhà tôi bị dột mái tôn, tôi muốn sửa lại.”
Thông tin bổ sung: “Công trình thử nghiệm ở quận Cẩm Lệ, Đà Nẵng; mong muốn vào tuần tới.” Đây là dữ liệu kịch bản, không phải lịch hẹn được xác nhận hoặc địa chỉ khách thật.

## 3. Luồng chính — khoảng5:00, CHƯA ĐO

| Thời gian dự kiến | Thao tác | Kết quả mong đợi | Bằng chứng cần ghi |
|---|---|---|---|
|0:00–0:20|Mở Trang chủ, giới thiệu mục đích; nếu video phát, tạm dừng|CTA/tiêu đề dùng được, video điều khiển được|Screenshot hoặc recording thực; không giả kết quả|
|0:20–0:45|Admin đăng nhập bằng tài khoản local đã cấu hình|Vào quản trị; không lộ credential trên màn hình|Browser outcome, không quay lúc nhập secrets|
|0:45–1:15|CMS Dịch vụ, chỉnh mô tả dịch vụ mái tôn, bấm **Lưu bản làm việc**|Notice lưu nháp; bản public cũ chưa thay|Hai tab cho thấy working/public khác|
|1:15–1:35|Bấm **Xuất bản**, xác nhận rồi reload public detail|Phiên bản mới xuất hiện sau success|Revision và nội dung public; không chỉ notice|
|1:35–2:20|Tab khách mở **Trợ lý dịch vụ**, gửi câu mái dột; bổ sung khu vực/thời gian|Gợi ý phù hợp published source, không báo giá/thi công/bảo hành|Reply mode mock; không gọi là AI thật|
|2:20–3:10|Bấm **Kiểm tra thông tin tại biểu mẫu**|Sang `/contact`, dữ liệu được điền và sửa được; tên/phone tự nhập|Kiểm tra6fields, không autosubmit|
|3:10–3:35|Nhập dữ liệu tổng hợp, kiểm tra, bấm **Gửi yêu cầu tư vấn**|Chỉ sau gửi hợp lệ có receipt; không lộ fullchat|Receipt + admin record; không khẳng định Supabase|
|3:35–4:15|Admin mở **Yêu cầu liên hệ**, xem mới, mở chi tiết, chọn **Đã liên hệ**, bấm cập nhật|Trạng thái đổi sau xác nhận server|List/filter/detail thực tế|
|4:15–4:35|Mở `/news` và một bài đã công bố, chỉ nguồn tham khảo|Bài cùng nguồn CMS, ảnh và kiến thức là nội dung minh họa có nguồn|Không gọi bài là nguồn chatbot hoặc tin xưởng thật|
|4:35–5:00|Nêu giới hạn và đường dự phòng|Có thể vào Liên hệ độc lập; mockstore mất khi restart|Nói rõ chưa liveDB/OpenAI/hosting; có native concurrency local riêng, chưa website E2E Supabase|

## 4. Kịch bản bổ sung — dùng trong kiểm thử/diễn tập, không nhồi vào5:00

### Revision thay đổi khi khách đang điền

1. Khách mở form với revision hiện tại và chưa gửi.
2. Admin sửa/lưu/xuất bản bản mới ở tab khác.
3. Khách gửi: mong đợi `SERVICE_CHANGED`, giữ nội dung và hiển thị bản mới.
4. Khách bấm “Đã kiểm tra, sử dụng bản mới” rồi chủ động gửi lại.
5. Kiểm tra một yêu cầu được tiếp nhận, snapshot đúng revision đã chấp nhận.

Cần chạy thật để có bằng chứng; không chỉ kể theo thiết kế.

### Lưu nháp, ẩn và thùng rác

- Lưu không xuất bản: public giữ phiên bản cũ.
- Ẩn: danh mục/directURL/chat không còn giới thiệu như đang cung cấp.
- Xóa có xác nhận; Thùng rác khôi phục về Nháp, chưa public.
- Yêu cầu đã gửi giữ thông tin snapshot cũ.

### Form hoạt động độc lập

Mở `/contact` trực tiếp, không mở chat; gửi dữ liệu hợp lệ. Nếu cần giả lập lỗi API chat, chỉ dùng công cụ/test local được phép và ghi nhãn lỗi giả lập; không làm phát sinh request trả phí.

### Chống gửi trùng và quyền

Bằng chứng kỹ thuật dùng ca unit/integration/browser tương ứng, không bấm nhanh để suy ra chắc chắn chỉ một bản ghi. Kiểm tra gọi API không phiên bị từ chối. Không trình token/raw responses chứa thông tin riêng trong slide.

## 5. Khi demo gặp lỗi

- Không nhận được success: nói đúng “chưa xác nhận tiếp nhận”; không tự tạo yêu cầu khác bằng key mới để che lỗi.
- Server restart: ghi rõ reset in-memory, đăng nhập lại, không gọi là mất dữ liệu Supabase.
- Video không phát: poster/CTA vẫn dùng; báo đúng trạng thái.
- Chat lỗi: mở form trực tiếp.
- Chỉ dùng bản ghi dự phòng nếu đã có recording thực được kiểm chứng; ghi rõ ngày/revision và “bản ghi”, không giả livestream.
- Nếu không có browser pass trước buổi trình bày, không ghi kịch bản này là bằng chứng hoàn thành.

## 6. Phiếu ghi kết quả diễn tập

| Trường | Giá trị |
|---|---|
|Ngày, revision, môi trường|[CHỜ DIỄN TẬP]|
|Lệnh/port và mode|[CHỜ, KHÔNG GHI SECRETS]|
|Tổng thời gian/bản demo|[CHƯA ĐO]|
|Bước đạt/lỗi|[CHỜ BẰNG CHỨNG]|
|Artifact screenshot/video|[CHƯA CÓ]|
|Điều chỉnh trước nghiệm thu|[CHỜ]|

# Cập nhật runtime18/11

Buổi demo hiện vẫn dùng mock. [Profile Supabase đã được nối với routes và M2](../evidence/b2-runtime-integration-2026-11-18.md), nhưng chưa cấp quyền B2/provisioning hoặc kích hoạt. Không đổi env trong lúc trình diễn để giả lập đã live. Chỉ thay kịch bản sang Supabase khi có manifest approval và canary thực tế; giữ nguyên mục tiêu10–15phút.
