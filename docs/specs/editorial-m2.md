# M2 — Thư viện bài viết và CMS cơ bản

Owner phê duyệt sản phẩm và local/mock sau checkpoint `6ce4534`; tiếp tục triển khai ngày 16/11/2026. Chi tiết kỹ thuật thông thường được thực hiện liên tục theo A. Tài liệu này không tự nhận từng thông số đã được Owner duyệt riêng. Giữ nguyên 7 module và 75 AC gốc; bổ sung vào content-cms/public-site/project-evidence. Không thêm nguồn chatbot. Không cấp B2/B3/B4/B5.

## Mục tiêu và ranh giới

Khách đọc, tìm và phân loại bài; quản trị viên hiện hữu chuẩn bị/xuất bản nội dung. Trang `/news`, `/news/[slug]`, `/admin/articles`, `/admin/articles/trash`; API `/api/public/articles`, `/api/admin/articles`, `/api/admin/articles/[id]`. Home lấy bài mới nhất từ cùng kho bản công bố. Không bình luận, newsletter, tài khoản người đọc, AI sinh bài hoặc video CMS.

Đường găng: kiểm chứng SQL cốt lõi, sửa drift và chuẩn bị gói B2 trước; M2 không sửa DomainStore service/project, auth hoặc contact contract. Bài dùng model riêng, tránh ép thành công trình/dịch vụ. Giữ `/about#guide-*` để liên kết đã tồn tại không hỏng; kiến thức tĩnh là tài liệu tham khảo, không giả làm bản CMS đang công bố.

## Hợp đồng dữ liệu

Type contract: `src/lib/article-types.ts`. ID ổn định, slug ASCII chữ thường/số/gạch nối ≤120; title1–120. Draft có thể chưa đủ nội dung; publish kiểm tra lại toàn bộ. Summary≤280; topic chọn một trong 6 nhóm ban đầu; image nội bộ hoặc cổng media; imageAlt≤180, imageCredit≤240. Sections tối đa12, heading≤120/body≤4000; sources tối đa8, title≤160/url≤1500, chỉ HTTPS công khai không userinfo hoặc đường dẫn nội bộ `/contact`. SEO title≤70/description≤160; rỗng dùng title/summary. Tối đa5 relatedServiceIds, UI chỉ dẫn tới dịch vụ còn công bố.

Xuất bản yêu cầu summary, ảnh tồn tại, alt, ghi nguồn/quyền ảnh, ít nhất một section đủ heading/body và một nguồn đủ tên/URL. Nội dung là plain text có cấu trúc; không HTML/rich HTML. Nguồn do admin kiểm tra, server không tự fetch URL hoặc tuyên bố đã xác minh nội dung nguồn.

Topic `workshop` chỉ xuất bản sau khi admin xác nhận tư liệu hoạt động thật và ghi căn cứ trong `activityEvidence`; không seed tin xưởng giả. Evidence/verification là dữ liệu admin, loại khỏi DTO công khai. Xác nhận admin không phải kiểm chứng sự kiện tự động.

Record lưu draft riêng publication, visibility Draft/Published/Hidden, deletedAt, optimistic version, lastRevision và firstPublishedAt. Tạo/khôi phục về Draft; khôi phục bỏ active publication, giữ revision counter và ngày đầu công bố lịch sử. Save không cập nhật public content/date. Publish cấp revision tăng đơn điệu, ngày đầu server ghi một lần; updatedAt công khai là lần công bố gần nhất. Không nhận ngày/revision/publication từ client. Trùng slug phải kiểm tra cả draft và active pointer giữ lại của item khác, gồm hidden/trash. Không hard delete.

Public DTO không có draft/evidence/version/deletedAt. Detail/list/latest/related/media đều kiểm tra published và không trashed. Bài đã ẩn/trash trả404 cả metadata, không chỉ giấu ở list. Media private chỉ công khai khi còn ít nhất một publication hợp lệ tham chiếu.

## Tìm kiếm và API

GET list nhận q≤80, topic enum/rỗng, page số nguyên dương≤10000; mỗi trang9. Không dấu/có dấu: normalize Unicode, đ→d, lowercase; tìm substring trong title/summary/section heading/body của publication. Chỉ sắp mới nhất theo ngày công bố đầu, ID làm tie-break; save/republish không làm bài cũ thành bài vừa ra mắt. Counts topic tính trên catalog đang công bố. Related ưu tiên cùng topic, loại chính nó, tối đa3, rồi bổ sung bài khác nếu thiếu. Public API trả `{data: ArticlePage}`; errors theo AppError/DomainError hiện hữu. Query sai/unknown/duplicate→400; UI có form sửa/lọc lại và trạng thái không có kết quả, không500.

Admin list GET `trash=0|1`, create POST `{draft}`, PATCH `{action,version,draft?}`; reject unknown. POST/PATCH bắt buộc session/origin/CSRF; staleversion409, unavailable404/409, validation422. JSON body CMS≤256KiB (bounded UTF-8 sections); endpoint công khai khác giữ giới hạn cũ. Không tự retry publish sau kết quả không rõ: reload/reconcile version.

## UI, cấu trúc và style

Next16.4.5/React19.3.1/TS6, không thêm thư viện rich editor. `article-*.ts` giữ schema/domain/fixtures/query tách UI; route handlers reuse requireAdmin/handle/readJson/media. Client editor có unsaved-warning, pending/error/success, giữ nội dung khi401/409, thao tác xuất bản và xác nhận xóa riêng. Public pages server-render nội dung và metadata; forms GET q/topic/page, pagination/link chia sẻ được; noindex vẫn giữ.

Code style hiện hành: plain typed DTO, ví dụ `store.mutate(id, { action: 'publish', version })`; tuyệt đối không render `dangerouslySetInnerHTML`. CSS giữ Engineering Corporate, Motion/reduced-motion, body16,2px desktop/≥16px mobile; keyboard và empty/error states.

## Kiểm thử và lệnh

`npm test`/Vitest cho schema, lifecycle, projection, tìm kiếm, ngày và publication/media; Playwright API/UI cho admin lifecycle và anonymous isolation, pagination/search, metadata404, related/latest, lỗi và keyboard/axe. `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:e2e`. Specs/acceptance riêng ở `docs/acceptance-m2.md`, kế hoạch `tasks/m2.md`. SQL local kiểm thử riêng không chứng minh Supabase thật.

Always: backend validation, sources/illustration honesty, tests/evidence; Never: secrets, V1 writes, live migration under A, paid AI, bỏ AC gốc. Cần Owner quyết định nếu phạm vi mới hoặc đường găng đe dọa19/11; không tự cắt M2 hoặc75AC. Cần B2 riêng cho live schema/rows/Auth/Storage, B3hosting vàB4AI. Quyền sản phẩm M2 không thay các quyền đó.
