# Đề xuất mở rộng Tin tức & Kiến thức cơ khí

Current status (Owner): M2 product scope and local/mock implementation APPROVED under A. See docs/specs/editorial-m2.md and docs/acceptance-m2.md. Original75 criteria unchanged; no B2-B5 authority. Historical proposal below is superseded where approval status differs.

Historical status: **Đề xuất Nhóm B — chưa phê duyệt, chưa triển khai**. Ngày 10/11/2026. Không sửa baseline kiến trúc V1.0, 7 module hoặc 75 tiêu chí đã duyệt. Owner yêu cầu nghiên cứu nhưng chỉ cho triển khai ngay UI/nội dung tĩnh Nhóm A.

## Vấn đề và lợi ích

Khối tư vấn tĩnh trên các trang hiện có giúp khách chuẩn bị nhu cầu nhưng chưa có thư viện bài viết có URL riêng, tìm kiếm, phân loại và quản trị. Một thư viện được biên tập có thể giải thích lựa chọn vật liệu, dấu hiệu cần kiểm tra và quy trình liên hệ; giúp bài dài không chiếm toàn bộ trang chủ. Không dùng thư viện để tự công bố tin xưởng, nhân sự, máy móc, công trình hoặc năng lực chưa xác minh.

Khuyến nghị: hoàn thiện Nhóm A và các gate của sản phẩm đã duyệt trước. Chỉ bắt đầu thư viện bài viết sau khi Owner duyệt phạm vi bổ sung, hợp đồng nội dung, tiêu chí mới và ảnh hưởng lịch. Chưa có cơ sở giảm các yêu cầu đã duyệt hoặc mặc định dời deadline 19/11/2026.

## Các phương án

| Phương án                | Có gì                                                                                               | Tác động / giới hạn                                                                                                                              |
| ------------------------ | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| A hiện tại               | Khối kiến thức tĩnh, anchor, liên kết dịch vụ, media có quyền; sửa qua source                       | Không có CMS bài viết, URL bài độc lập, tìm kiếm hoặc ngày xuất bản nghiệp vụ. Có thể làm ngay.                                                  |
| M1 thư viện đọc          | List/detail, nhóm chủ đề, bài liên quan, metadata, nguồn tham khảo; nội dung versioned trong source | Mở rộng loại trang, navigation và bộ kiểm thử; chưa có CMS bài viết. Vẫn cần phê duyệt scope.                                                    |
| M2 thư viện + CMS cơ bản | M1 cùng quản trị bài, bản chỉnh sửa độc lập, xuất bản/ẩn/thùng rác/khôi phục; tìm kiếm và phân loại | Mở rộng `content-cms`/`public-site`/`project-evidence`, data contract, migration và quyền; không mặc nhiên thành module thứ 8. Chưa chọn schema. |

Không cần bình luận công khai, tài khoản người đọc, thu thập đánh giá, newsletter, tìm kiếm vector, tự sinh bài bằng AI hoặc video CMS. Đề xuất B không mở rộng nguồn chatbot: chỉ dịch vụ đã công bố tiếp tục là nguồn nghiệp vụ AI.

## Hợp đồng cần đặc tả trước khi code B

- Bài có tiêu đề, slug duy nhất, mô tả, ảnh/alt/nguồn và quyền sử dụng, nội dung có cấu trúc, chủ đề, dịch vụ liên quan, nguồn kiến thức và ngày công bố/cập nhật thực. Không backdate hoặc làm nội dung giáo dục thành sự kiện đã diễn ra.
- Danh sách chỉ đọc bản công bố hợp lệ; bài liên quan không dẫn tới draft/hidden/trash. Empty/no-match/error/not-found có nội dung riêng.
- Tìm kiếm: cần quyết định phạm vi chỉ tiêu đề/tóm tắt hay toàn bài, tiếng Việt có/không dấu, giới hạn query, phân trang, thứ tự và URL chia sẻ được. Không mặc định cài search service ngoài.
- Quy trình CMS nên tái dùng nguyên tắc draft/publication/optimistic version/soft trash, nhưng phải thiết kế theo kiểu dữ liệu mới, không ép bài vào `service` hoặc `project`. Khôi phục về Nháp. Chỉ admin được quản trị; validation backend.
- Ưu tiên block text có schema kiểm tra. Nếu chọn rich HTML phải có quyết định riêng về sanitization, link và media; không render HTML chưa kiểm soát.
- Metadata/title/description cho trang mới theo [Next.js metadata](https://nextjs.org/docs/app/api-reference/functions/generate-metadata). Tiếp tục noindex cho nghiệm thu tạm thời; không cam kết Google indexing/rank.
- Tin hoạt động xưởng chỉ công bố khi Owner có tư liệu xác nhận; nội dung cơ khí mang tính hướng dẫn chuẩn bị, không là hướng dẫn tự hàn hoặc sửa mái trên cao thiếu an toàn.

## Tác động kiến trúc, bảo mật và bằng chứng

`ContentKind` hiện chỉ có `service | project`. Bài viết cần loại/contract mới hoặc một bounded model riêng; quyết định phải giữ nguyên CMS revision và các truy vấn dịch vụ/chat hiện hành. Không chọn bảng mới hay sửa bảng V1 trong đề xuất này.

Live integration cần migration/grants/RLS/storage và kiểm chứng tương thích V1; **Gói A không cấp quyền ghi Supabase**. Owner duyệt B về sản phẩm cũng không tự cấp B2 live writes, B3 hosting hoặc B4 paid AI. Có thể triển khai mock/local sau phê duyệt tương ứng, trong khi gate live vẫn pending.

Tiêu chí bổ sung dự kiến để Owner duyệt riêng: công bố/draft isolation; ẩn/trash không truy cập công khai; backend authorization; dữ liệu/slug/media validation; search/category/empty/error; ngày và nguồn trung thực; liên kết đúng dịch vụ; responsive/keyboard/a11y/no-JS nội dung; metadata/noindex; regression CMS/chat/contact. Mã tiêu chí chưa được cấp, không sửa hoặc đánh số lại 75 AC.

## Công sức dự kiến và thứ tự

Ước lượng sơ bộ tính bằng **giờ thực hiện và kiểm chứng**, không phải cam kết lịch hay phép quy đổi từ 4–6 giờ Owner/ngày thành trần coding AI. Phải ước lượng lại sau đặc tả và kiểm tra diff thực tế. Nhiệm vụ dùng chung không cộng lặp giữa các phương án.

| Lát cắt                                               | Khoảng dự kiến | Phụ thuộc                                                   |
| ----------------------------------------------------- | -------------: | ----------------------------------------------------------- |
| Chốt phạm vi, hợp đồng và AC bổ sung                  |        2–4 giờ | Owner duyệt phương án, loại bài và search                   |
| M1 list/detail/source nội dung/metadata/bài liên quan |       6–10 giờ | Hợp đồng được duyệt, nội dung/media hợp lệ                  |
| Tìm kiếm + category + URL/empty/error                 |        3–6 giờ | Corpus mẫu và search semantics                              |
| CMS draft/publication/trash + backend local           |       8–16 giờ | Model, quyền, concurrency; regression CMS cũ                |
| Regression bổ sung, browser/a11y, docs/demo           |        5–9 giờ | Các lát cắt liên quan hoàn thành                            |
| Live adapter/migration/rights verification            |      6–12+ giờ | B2 riêng, metadata/quyền/khôi phục; có thể bị blocker ngoài |

M1 đọc từ source khoảng 13–23 giờ gồm đặc tả và kiểm chứng; M2 local đầy đủ khoảng 24–45 giờ trước live, tùy nội dung và lỗi tích hợp. Các khoảng là đánh giá kỹ thuật chưa được đo bằng một implementation hoàn tất. Không dùng để mặc định rút bớt scope hiện hành.

Thứ tự đề xuất: A và regression hiện tại → Owner quyết định một gói B thống nhất → spec/task/AC bổ sung → list/detail nhỏ kiểm chứng được → CMS và search theo hợp đồng → live khi có quyền → cập nhật báo cáo/slide/bài nói. Nếu B gây rủi ro cho việc hoàn thiện V2 trước 19/11, trình Owner lựa chọn thời điểm/phạm vi; không tự trì hoãn sản phẩm đã duyệt.

## Các quyết định Owner thực sự cần đưa ra

1. Giữ khối tĩnh cho nghiệm thu, chọn M1 thư viện đọc, hay duyệt M2 CMS bài viết trong đợt V2?
2. Nếu chọn B: loại nội dung được quản trị, hành vi tìm kiếm và ngày công bố, phạm vi kiểm thử/tiêu chí mới cùng thứ tự ưu tiên so với các gate còn mở.
3. Nếu cần live model mới: cấp quyền thao tác cụ thể theo gói riêng sau khi có migration/rollback/kiểm chứng V1 review được.

Đây là danh sách quyết định cho một lần review tổng hợp; không yêu cầu dừng công việc A trong khi chờ. Khảo sát nguồn: [Hoàng Nguyên](../research/hoang-nguyen-reference-2026-11-10.md).
