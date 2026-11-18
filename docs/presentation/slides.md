# Slide trình bày — bản thảo Markdown

Không phải file PPTX cuối. Sinh viên/lớp/giảng viên: **[CHỜ OWNER]**. Mẫu chính thức chưa xác nhận. Thời lượng dưới đây là phân bổ dự kiến, **chưa diễn tập đo**. Đồng bộ với [báo cáo](../report/report.md), [bài nói](speech.md) và [demo](demo-script.md).

Cập nhật 17/11/2026: Owner chấp thuận M2 local/mock, chưa nghiệm thu live. Snapshot đã ghi ở `a4e07c7`: 126 unit/39 E2E đạt; các thay đổi sau revision này phải có hồi quy mới trước khi dùng làm bằng chứng. Xem [75 tiêu chí còn mở](../evidence/unverified-criteria-2026-11-16.md).

## Slide 1 — Website Cơ khí Bùi Xuân Đức V2

**Đồ án Cơ sở 2 — Website dịch vụ, CMS và trợ lý tư vấn**

- Người thực hiện: [CHỜ OWNER].
- Mục tiêu: kết nối tìm hiểu dịch vụ với tiếp nhận yêu cầu.
- Hệ thống giả lập phục vụ trình diễn và kiểm thử.

Thời lượng dự kiến: 0:30. Visual: screenshot Trang chủ thực tế sau khi được kiểm chứng, không dựng ảnh làm bằng chứng.

---

## Slide 2 — Bài toán và phạm vi

- Khách cần biết dịch vụ phù hợp, mô tả nhu cầu và liên hệ thuận tiện.
- Quản trị cần nội dung đúng phiên bản và quản lý yêu cầu tập trung.
- Sáu loại trang công khai ban đầu, bổ sung thư viện bài viết và trang chi tiết M2; một admin quản lý dịch vụ/công trình/bài viết.
- Bài kiến thức có nguồn tham khảo; không trình bày tin xưởng giả lập thành sự kiện thực tế.
- Không tự báo giá, đặt lịch thi công hoặc bảo hành.

Thời lượng: 0:45. Không dùng số liệu khảo sát vì chưa khảo sát người dùng.

---

## Slide 3 — Luồng nghiệp vụ xuyên suốt

**CMS → Xuất bản → Website/Trợ lý → Form có thể sửa → Khách gửi → Admin xử lý**

- Chatbot chỉ chuẩn bị dữ liệu, không tự gửi.
- Bốn trường bắt buộc, hai tùy chọn.
- Năm trạng thái xử lý yêu cầu.

Thời lượng: 0:30. “Hoàn thành” là xử lý yêu cầu, không phải thi công xong.

---

## Slide 4 — Kiến trúc và bảy module

- Next.js App Router + TypeScript, backend cùng ứng dụng.
- design-system / admin-auth / content-cms / contact-requests.
- public-site / chat-assistant / project-evidence.
- Hiện tại: mock local, bộ nhớ một tiến trình.
- Đích tích hợp: Supabase/Auth/Storage và OpenAI, còn các cổng cấp quyền.

Thời lượng: 0:45. Sơ đồ phải ghi rõ hiện tại/đề xuất; không gọi mock là database thật.

---

## Slide 5 — Tính đúng đắn dữ liệu

- Lưu nháp khác với Xuất bản; bản đang sửa không thay bản công khai.
- Ẩn khác thùng rác; khôi phục về Nháp.
- Snapshot giữ thông tin dịch vụ tại lúc gửi.
- Revision đổi: khách kiểm tra lại; replay cùng lần gửi không tạo trùng.

Thời lượng: 0:45. Có kiểm thử transaction và nhiều connection PostgreSQL native local; tích hợp Supabase thật vẫn cần B2 và bằng chứng riêng.

---

## Slide 6 — Giao diện và truy cập

- Engineering Corporate: navy, trắng/xám, vàng điểm nhấn.
- Responsive, điều khiển bằng bàn phím và phản hồi lỗi rõ.
- Hero video: nguồn hợp lệ, poster, tạm dừng, reduced motion.
- SEO kỹ thuật; ưu tiên noindex môi trường trình diễn.

Thời lượng: 0:30. Không nêu điểm accessibility/Lighthouse hoặc hiệu năng chưa đo.

---

## Slide 7 — Demo nghiệp vụ

1. CMS: sửa/lưu bản làm việc, quan sát public chưa đổi, rồi xuất bản.
2. Public: dịch vụ hiện hành; mở trợ lý với tình huống mái dột.
3. Form: kiểm tra thông tin, nhập dữ liệu tổng hợp, chủ động gửi.
4. Admin: thấy yêu cầu, đổi trạng thái.
5. Mở ngắn thư viện bài viết, chỉ nguồn tham khảo và trạng thái M2 local đã được chấp thuận.

Thời lượng: 5:00. Chạy theo [demo-script](demo-script.md). Các luồng đã có browser test local; **chưa diễn tập trọn bài đo thời gian**. OpenAI thật chỉ được nói khi đã có B4 và bằng chứng.

---

## Slide 8 — Kiểm thử: bằng chứng và giới hạn

- Baseline: 75 tiêu chí nghiệm thu, không phải 75 test đã đạt.
- Cập nhật18/11: 293 unit test,40 E2E đạt; lint/typecheck và build cô lập đạt. Checkpoint126unit/39E2E là bằng chứng lịch sử `a4e07c7`.
- 20 tiêu chí M2 riêng, không thay số hoặc nội dung 75 tiêu chí gốc; Owner chấp thuận kết quả M2 local/mock.
- Browser local/axe/responsive đã kiểm tra; chưa audit WCAG toàn diện hoặc đo hosting. PostgreSQL native riêng đã chạy lại 7 operation + 5 session + 4 media test, không phải E2E website live.
- B1 sau Resume ngày18/11 đã kết nối và kiểm kê metadata/quyền hiện tại thành công; chưa có tài nguyên V2 dự kiến. Không chứng minh V2 live Auth/DB/Storage. Xem [receipt và giới hạn](../evidence/b1-resume-2026-11-18.md).
- Routes đã nối vào profile Supabase opt-in, có persistence M2 và native race bài viết. Chưa kích hoạt hoặc cấp B2; default vẫn mock. [Bằng chứng mới](../evidence/b2-runtime-integration-2026-11-18.md).

Thời lượng: 1:00. Dẫn [checkpoint hiện hành](../evidence/b2-operations-session-media-2026-11-17.md); thay snapshot nếu source thay đổi và có kết quả mới. Số test không phải số AC đạt. Native có16ca operation/session/media và1ca migration non-superuser riêng, chưa phải hệ thống live.

---

## Slide 9 — Bảo mật, AI và ngân sách

- Server xác thực/quyền; không có đăng ký công khai.
- Chat dùng published services, không dữ liệu khách/nội dung riêng.
- Mock không chi phí API; future OpenAI tổng tối đa USD 5.
- Budget reservation, giới hạn/retry/unknown usage cần kiểm chứng trước AI thật.
- Form vẫn hoạt động khi trợ lý không khả dụng.

Thời lượng: 0:45. USD 4 là ngưỡng nội bộ khởi điểm, chưa là bảo đảm chi phí phân tán.

---

## Slide 10 — Kết quả, giới hạn và bước tiếp

- Luồng cốt lõi và M2 có bằng chứng local; chưa tuyên bố đạt toàn bộ 75 AC hoặc nghiệm thu live.
- Cần B2 cho Supabase writes, B3 hosting, B4 AI thật, B5 dọn tài nguyên.
- Đường găng: B2 migration/quyền/Auth/Storage/transaction/concurrency/V1/rollback; song song tài liệu và diễn tập.
- Mục tiêu hoàn thành 19/11/2026; không tự giảm phạm vi.

Thời lượng: 0:30. Mốc còn hai ngày từ17/11; live phụ thuộc quyền/hạ tầng và kiểm thử, không tự gia hạn hoặc cắt phạm vi.

## Phân bổ thời gian

Tổng nội dung dự kiến **11:00**, gồm demo5:00; thêm1:00 dự phòng, mục tiêu **12 phút**. Phân bổ10 slide:0:30 +0:45 +0:30 +0:45 +0:45 +0:30 +5:00 +1:00 +0:45 +0:30. Chưa đo thời lượng thực tế. Chưa có xác nhận Q&A có tính trong10–15phút; không tự trừ khỏi thời gian. Sau diễn tập, điều chỉnh bài nói theo số đo, giữ rõ giới hạn kiểm chứng.
