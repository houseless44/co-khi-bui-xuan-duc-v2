# Tiêu chí bổ sung M2

Phạm vi sản phẩm/local được Owner phê duyệt sau checkpoint `6ce4534`; các AC sau cụ thể hóa hợp đồng triển khai, không được tự nhận là từng AC đã được Owner ký riêng. 75 AC tại `acceptance-matrix.md` giữ nguyên mã/nội dung. Chưa chạy không được coi PASS; live cần bằng chứng riêng.

| Mã | Điều kiện nghiệm thu bổ sung | Bằng chứng cần |
| --- | --- | --- |
| M2-01 | Danh sách/detail chỉ có bài còn công bố; draft/hidden/trash không lộ qua API/HTML/metadata | domain + browser |
| M2-02 | Tạo/lưu nháp chưa hoàn chỉnh, độc lập bản công bố; publish kiểm tra đủ nội dung | schema/domain/UI |
| M2-03 | Xuất bản riêng; ngày/revision từ server; draft save không đổi ngày/bài public | injected-clock/domain/UI |
| M2-04 | Ẩn khác trash; xóa phải xác nhận; restoreDraft và cần publish lại; không hard delete | lifecycle/UI |
| M2-05 | Lưu/publish staleversion409 không ghi đè; unknown outcome không blindretry | domain/API/UI |
| M2-06 | Slug hợp lệ/duy nhất với draft và active pointer giữ lại; unavailable/invalid detail404 | domain/HTTP |
| M2-07 | Topic hợp lệ, lọc/tìm tiếng Việt có/không dấu, link query chia sẻ được | domain/browser |
| M2-08 | Phân trang9, thứ tự ổn định, validation query; empty/no-match/error có phục hồi | unit/browser |
| M2-09 | Related tối đa3 published, không chính nó; latest home cùng nguồn, ẩn/trash biến mất | domain/browser |
| M2-10 | Admin API xác thực/origin/CSRF phía backend; khách không đọc/sửa bản riêng | API negative tests |
| M2-11 | Sources/alt/credit bắt buộc khi publish; plain text thoát HTML; URL nguồn an toàn, không tự fetch | schema/render |
| M2-12 | Workshop chỉ publish khi admin xác nhận căn cứ; không fixture sự kiện giả; evidence riêng không lộ public | schema/projection |
| M2-13 | Ảnh CMS preview riêng; public media theo eligibility, hide/trash ngắt truy cập khi hết tham chiếu | media/API |
| M2-14 | Liên kết dịch vụ chỉ khi còn công bố; bài không vào contact catalog hoặc chat knowledge | regression |
| M2-15 | Metadata/title/description/heading/canonical status phù hợp; giữ noindex nghiệm thu | initialHTML/browser |
| M2-16 | UI responsive320–1440, keyboard/focus/pending/validation/error, reducedmotion và axe | browser/visual |
| M2-17 | Hết phiên/401 hoặc409 giữ bản chưa lưu, báo đúng kết quả, không xuất bản ngoài ý muốn | browser |
| M2-18 | Không phá anchor kiến thức cũ, CMS/contact/chat/Auth/media; full regression | build/lint/typecheck/unit/E2E |
| M2-19 | SSR đọc được nội dung; không JS/ảnh lỗi vẫn có nội dung và CTA | browser fallback |
| M2-20 | Báo cáo/traceability/demo phân biệt mock/live, đúng trạng thái quyền/bằng chứng; không thay75AC | evidence/docs |

SQL local, mock và kiểm tra axe không tự chứng minh Supabase thật, concurrency nhiều connection hoặc WCAG toàn diện. Live M2 cần model/migration/grants/Storage phù hợp được review và B2 cấp riêng.
