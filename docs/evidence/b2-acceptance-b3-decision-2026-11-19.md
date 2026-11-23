# Báo cáo Owner — nghiệm thu B2 / quyết định B3

19/11/2026; baseline `085c2c3`, media fix `18aa232`. Owner đã xác nhận B2 hoàn tất. Đợt hiện tại chỉ lập phương án B3, chưa deploy/thay đổi live resources.

**Cập nhật quyết định:** Owner sau đó chọn Render/Singapore, mục tiêu Free 0 USD, chỉ cấp B3-01–04. Đề xuất 25 USD bên dưới giữ làm lịch sử và không được duyệt. [Kết quả chuẩn bị 23/11 và các gate trước B3-05](b3-preparation-2026-11-23.md); chưa có hosting Internet.

## B2 đã được chứng minh

Website loopback dùng **Supabase thật**, project `dacs2-contact-test`, fingerprint `bcfd609e681801d3`. Kết quả dưới đây dẫn từ [completion](b2-live-completion-2026-11-19.md) / [receipt cuối](../infrastructure/b2-live-final-2026-11-19.json), không phải tests mới của đợt planning.

| Hạng mục | Kết quả B2 |
|---|---|
| Schema/ledger/quyền | Đúng manifest đã duyệt; ba runtime role tối thiểu, admin/reader riêng, private bucket; 18 permission checks đạt |
| Dữ liệu | 5 dịch vụ, 3 công trình minh họa, 6 bài M2; 33 readback checks |
| Độ đúng | Contact idempotency/revision, native/HTTP concurrency, draft/publication/hide/trash/restore canary đạt |
| Auth/media | Real password/refresh/logout, reader GET riêng và deny list/sign; media module receipt fix có regression |
| Persistence/recovery | App restart giữ session/dữ liệu; upload dở recovery; Session pooler 5432/TLS/target đã xác minh |
| Quality | 326 unit, 40 regression E2E, live browser 7/7; lint/typecheck/build; audit production không ghi nhận vulnerability; independent review có trong completion |
| V1 | Tám nhóm catalog metadata khớp; không ghi V1; không tuyên bố hash toàn bộ rows |

Manifest SHA-256 `ecdd61e4d09c78796eb831152f85460e3918ec1d1b9ad94f635de80490798f16`; receipt cuối SHA-256 `5d5a10fd748ccd89523cea740fb244a3e1519f379ba1893a91789ac94d47459e`.

**Giới hạn nghiệm thu:** B2 loopback không chứng minh Internet HTTPS/hosting, provider disaster recovery/backup restore hoặc paid AI. Không tự đóng [75 AC gốc](../acceptance-matrix.md) / [20 AC M2](../acceptance-m2.md); UI/a11y/performance/report/slides/diễn tập còn cần evidence riêng. Các trạng thái historical trong matrix chưa tự trở thành live accepted. Canary synthetic được giữ, không có quyền B5 để xóa.

## Đề nghị Owner quyết định

Main Agent đề xuất **Render trả phí, một instance 1 CPU/2 GB tại Singapore, HTTPS hostname nền tảng**. Compute tham khảo 25 USD/tháng; tổng hosting mục tiêu 30 USD/tháng trước thuế cần kiểm chứng cách kiểm soát usage, **không hard cap có sẵn**. Supabase/domain/thuế riêng; không tự nâng gói hay mua domain. Vercel Pro và Railway Pro là phương án thay thế. [So sánh có nguồn chính thức, secrets và rollback](../infrastructure/b3-hosting-proposal-2026-11-19.md).

Lý do kỹ thuật: Node thường trực dễ giới hạn ba pool DB hiện tại; chưa có benchmark host. Source đang chặn hosting/nonloopback; cần hosted origin/proxy/cookie/limiter, bind PORT và health trước deployment. Không thể đưa nguyên trạng lên Internet rồi coi là an toàn.

Owner quyết định platform/gói/budget và quyền B3 theo [kế hoạch dependency/gate/postdeploy](../../tasks/b3.md). Báo cáo này không phải approval: chưa hosting deployment/mua dịch vụ/DNS/B4/B5. Sau phê duyệt mới chuẩn bị release cụ thể, review/test/evidence rồi triển khai đúng phạm vi.

## Kiểm chứng planning

Đã đọc intent/map/ADR/tasks/specs Auth/evidence, acceptance baseline, package/runtime/pool/Auth/config và B2 evidence; tra nguồn chính thức Next.js/Render/Vercel/Railway/Supabase. Chỉ sửa tài liệu/task; không đọc credentials hoặc chạy lại live canary. Unit/E2E không chạy lại cho docs-only; các số B2 là lịch sử có nguồn.

Kiểm tra planning: 35 liên kết nội bộ của năm file tồn tại; baseline vẫn đúng 75 ID duy nhất. Regex kiểm đếm ban đầu bỏ sót nhóm `AI-AC`; đã sửa phép kiểm, không sửa matrix. Main tự review scope/authority, chi phí không coi là hard cap, secrets và rollback không reset DB. Sub-agent Hypatia được giao review chỉ đọc nhưng kết thúc do usage limit, **không có kết quả independent review B3**. Không dùng lần gọi này làm chứng nhận; independent review release vẫn là gate B3-04 trước deployment. Các thay đổi có sẵn của Owner ngoài năm file planning giữ nguyên.
