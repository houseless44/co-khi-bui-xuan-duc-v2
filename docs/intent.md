# Statement of Intent — Owner đã xác nhận

Provenance: các quyết định trong phiên Codex; intent đóng sau điều chỉnh video/deadline; kiến trúc V1.0 và plan30tasks đã duyệt; A+B1 cấp ngày09/11/2026.

| Nội dung | Ý định |
|---|---|
| Outcome | Website cơ khí nhiều trang chuyên nghiệp/hiện đại/Engineering Corporate; CMS và chatbot gắn nghiệp vụ liên hệ |
| Users | Khách tìm dịch vụ, người thử theo kịch bản, một admin, giảng viên |
| Why | Mở rộng V1, thêm AI; đặc tả/nguồn đáng tin cậy, giảm lan man và làm lại |
| Success | CMS→công bố→website/chat→form→khách gửi→admin xử lý; có kiểm thử |
| Constraints | Mục tiêu19/11/2026, OpenAI≤USD5, không đánh đổi dữ liệu/bảo mật/a11y/quality |
| Out of scope | Kinh doanh thật, báo giá/lịch thi công tự động, thanh toán, nhân sự/kho/kế toán, AIStudio; nhận diện ảnh để sau |

## Baseline
- Six public page types: Home, Services, dynamic ServiceDetail, classified illustrative Works, About, Contact. Common chat widget; protected CMS.
- Hàn nhôm, hàn sắt, mái tôn, trần la phông, cửa/cổng/hàng rào từ nghiệp vụ V1. Sửa mái dột xác nhận cho simulation; chưa chứng minh cơ sở ngoài đời cung cấp.
- Video đã chọn, hero ưu tiên; có thể lấy trên mạng nhưng kiểm tra quyền sử dụng. Nguồn/storage/performance chưa kiểm chứng.
- Một admin chỉ định/tạo sẵn; không signup/multi-role. Backend kiểm tra quyền.
- CMS service/work Draft/Published/Hidden; publish riêng; revision độc lập; soft trash/restore Draft; không permanent delete. Public/chat không đọc private/hidden/trash.
- Form required name/phone/service/message, optional region/time. Chat prefill editable; customer explicit submit, server validate/snapshot/idempotency. Service revision đổi phải khách recheck.
- Contact statuses Mới/Đã liên hệ/Đang xử lý/Hoàn thành/Đã hủy. Hoàn thành chỉ xử lý yêu cầu tư vấn.
- Chat chỉ current published services, không works/private data; không bịa giá/thời gian/bảo hành/phương án/khả năng. Form độc lập, không tự lưu full transcript.
- OpenAI selected, mock-first, total≤USD5 thay100.000VNĐ; payment/calls cần B4 khi ready.
- Xây mới frontend/CMS/logic; ưu tiên Supabase V1 tương thích, chưa mặc định sửa/dùng chung bảng.
- SEO kỹ thuật có bằng chứng; không Google index/rank. Prefer noindex temporary demo; không phải security boundary.
- Link-public khi được triển khai; no mandatory simulation footer/chat notice. Report/tests phải ghi simulation; dữ liệu mẫu/scenario participants.

## Timeline and deliverables
Website/report/slides/speech đều tính trong kế hoạch; demo10–15min.19/11 là target hoàn thành nghiệm thu, chưa chắc mọi sản phẩm nộp chính thức ngày đó. Xin muộn chưa là extension granted. Owner4–6h/day decision/test/review không phải AI cap.

## Authority
A+B1 granted, B2–B5 withheld. All7specs/75AC/architecture/plan approved. Starting parameters approved for design/test, not proven actual environmental fitness. See ADR and AGENTS.

## M2 ? Owner-approved extension
Article library and basic CMS extend public-site/content-cms/project-evidence under A, not an eighth module. Published-only articles, topics/search/related/latest, independent drafts/publications, sourced educational content and truthful media. Separate contract/20 additional criteria: [spec](specs/editorial-m2.md), [M2 acceptance](acceptance-m2.md). Original75 unchanged; no live authority added.
