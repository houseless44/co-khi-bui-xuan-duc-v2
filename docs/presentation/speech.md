# Bài nói — bản thảo đồng bộ 10 slide

**Chưa diễn tập đo thời gian; chưa phải lời khẳng định nghiệm thu cuối.** Điền danh tính/giảng viên khi Owner cung cấp. Phần trong ngoặc vuông là nhắc người nói, không đọc như kết quả đã có. Khi main có bằng chứng mới, cập nhật cùng report/slides; giữ trung thực các phần còn mock.

[Bằng chứng cập nhật17/11: đã chạy lại 7 ca operation, 5 ca session và 4 ca media trên PostgreSQL native local sau sửa SQL. Không nói “Supabase live đã hoàn tất” hoặc “mọi race đều đạt”. Xem evidence/b2-operations-session-media-2026-11-17.md; số test không phải số tiêu chí nghiệm thu.]

Cập nhật17/11/2026. Bài nói theo10 slide, dự kiến11phút nội dung +1phút dự phòng =12phút; demo chiếm5phút. Đây là ngân sách thời gian, chưa phải kết quả diễn tập. Snapshot126unit/39E2E là bằng chứng checkpoint `a4e07c7`, không chứng nhận mã thay đổi sau đó.

## Slide 1 — Mở đầu

Kính thưa thầy cô, em xin trình bày Đồ án Cơ sở 2: Website Cơ khí Bùi Xuân Đức V2. Mục tiêu của đề tài là xây dựng một website dịch vụ có trải nghiệm chuyên nghiệp, kết nối nội dung được quản trị với tư vấn ban đầu và tiếp nhận yêu cầu liên hệ.

Đây là hệ thống giả lập phục vụ đồ án. Nội dung, công trình minh họa và dữ liệu khách dùng trong phần trình diễn không được xem là bằng chứng hoạt động kinh doanh thực tế.

## Slide 2 — Bài toán

Một khách truy cập có thể biết hiện trạng công việc nhưng chưa biết chọn dịch vụ nào. Chỉ có danh sách dịch vụ chưa đủ để giúp họ diễn đạt nhu cầu và gửi thông tin. Ở phía quản trị, nội dung cần được chuẩn bị trước khi công khai và yêu cầu khách gửi phải được theo dõi rõ ràng.

Vì vậy, hệ thống gồm sáu loại trang công khai, khu vực quản trị nội dung và trợ lý dịch vụ. Phạm vi không có báo giá hay đặt lịch thi công tự động. Em chưa thực hiện khảo sát người dùng để đưa ra số liệu định lượng; bài toán hiện được xác định từ yêu cầu Owner và các kịch bản nghiệm thu.

## Slide 3 — Luồng chính

Luồng chính bắt đầu khi quản trị viên soạn và công bố dịch vụ. Website và trợ lý cùng sử dụng nguồn đã công bố. Khách có thể hỏi trợ lý, chuyển sang biểu mẫu, sửa thông tin và tự bấm gửi.

Biểu mẫu có họ tên, điện thoại, dịch vụ, mô tả bắt buộc; khu vực và thời gian mong muốn là tùy chọn. Quản trị viên tiếp nhận rồi cập nhật một trong năm trạng thái. Trạng thái Hoàn thành chỉ nói rằng yêu cầu tư vấn đã được xử lý, không khẳng định công trình đã thi công xong.

## Slide 4 — Kiến trúc

Ứng dụng chọn Next.js App Router và TypeScript, backend cùng ứng dụng để xử lý quyền, validation và nghiệp vụ ở server. Bảy module giúp phân định rõ chủ sở hữu dữ liệu: CMS quyết định nội dung công bố, contact xử lý việc gửi, chatbot chỉ chuẩn bị thông tin.

Cần phân biệt thiết kế đích và source hiện tại. Bản local đang dùng bộ nhớ một tiến trình và phản hồi chatbot giả lập. Supabase mới được khảo sát metadata ở chế độ chỉ đọc. Em chưa dùng bằng chứng mock để kết luận Auth, Storage hoặc ghi database thật đã hoạt động.

## Slide 5 — Vì sao cần revision và snapshot

Khi một dịch vụ đang công khai, chỉnh sửa của quản trị viên không nên lộ ra trước khi hoàn tất. Vì thế, lưu bản làm việc và xuất bản là hai thao tác khác nhau. Nội dung đưa vào thùng rác không được xuất hiện công khai; khi khôi phục phải về Nháp.

Đối với yêu cầu liên hệ, hệ thống giữ thông tin dịch vụ tại thời điểm khách gửi. Nếu dịch vụ thay đổi trong lúc điền form, khách phải kiểm tra bản mới thay vì hệ thống tự thay nội dung. Cùng một lần gửi có định danh chống trùng để xử lý trường hợp mất phản hồi. Website demo vẫn dùng mock một tiến trình. Bộ kiểm thử database riêng đã kiểm chứng transaction và một số tình huống đồng thời qua nhiều kết nối PostgreSQL local; chưa chứng minh website tích hợp Supabase thật.

## Slide 6 — Giao diện

Giao diện theo Engineering Corporate, dùng phân cấp nội dung rõ và màu sắc nhất quán. Video hero tạo điểm nhấn nhưng tiêu đề và nút liên hệ vẫn dùng được khi video không phát. Thiết kế còn có yêu cầu bàn phím, focus, tương phản và reduced motion.

SEO trong đồ án được đánh giá bằng HTML, metadata, heading và URL; không đòi hỏi xuất hiện trên Google. Môi trường giả lập ưu tiên ngăn lập chỉ mục, nhưng noindex không phải cơ chế bảo vệ dữ liệu.

## Slide 7 — Chuyển sang demo

Sau đây em minh họa luồng từ nội dung quản trị đến yêu cầu khách gửi. Bản trình diễn hiện tại dùng dữ liệu tổng hợp trong local mock, chưa gọi OpenAI thật.

[Thực hiện theo demo-script.md. Luồng local có E2E, nhưng chưa diễn tập đo toàn bài; không gọi kịch bản là bản ghi nghiệm thu.]

Trước hết em lưu một bản sửa dịch vụ. Trang công khai cần giữ bản cũ cho đến khi em xuất bản. Sau đó em mở trợ lý và dùng tình huống: “Nhà tôi bị dột mái tôn, tôi muốn sửa lại”. Trợ lý có thể gợi ý dịch vụ, hỏi thông tin thiếu nhưng không tự chốt phương án, giá hoặc bảo hành.

Khi chuyển sang biểu mẫu, em kiểm tra thông tin, điền dữ liệu thử nghiệm rồi bấm gửi. Ở khu vực quản trị, em mở yêu cầu vừa tiếp nhận và cập nhật trạng thái. Trong trường hợp trợ lý lỗi, khách vẫn đi trực tiếp vào trang Liên hệ.

[Trong20giây cuối demo, mở mục Tin tức & Kiến thức, chỉ bài có nguồn tham khảo.]

Thư viện bài viết và CMS cơ bản là phần mở rộng M2 đã được Owner chấp thuận ở local/mock. Bài viết được lưu nháp và công bố riêng; nội dung kiến thức không tự trở thành nguồn chatbot dịch vụ. Hình ảnh xưởng là minh họa có nguồn, chưa phải ảnh xác minh của cơ sở.

[Không nói “đã lưu Supabase” khi chỉ có in-memory store. Nếu gặp lỗi, trình bày đúng hiện trạng hoặc dùng bản ghi được ghi nhãn; không giả thao tác thành công.]

## Slide 8 — Kết quả kiểm thử

Bảy module có tổng cộng75 tiêu chí nghiệm thu gốc và bộ20 tiêu chí M2 tách riêng. Con số này khác với số test. Lượt kiểm tra18/11 ghi293unit test và40E2E đạt, cùng lint, typecheck và build cô lập. PostgreSQL native trước đó có16ca operation, session, media; đợt mới chạy migration bằng tài khoản không có superuser cùng hai race bài viết trên connection runtime riêng. Routes đã nối vào profile Supabase, bao gồm bài viết, nhưng chưa kích hoạt hoặc có bằng chứng live. Những bằng chứng này không có nghĩa là toàn bộ75tiêu chí hoặc hệ thống live đã đạt.

Browser local đã kiểm tra responsive, bàn phím, reduced motion, một số điều kiện accessibility và hồi quy nghiệp vụ. Em chưa có số đo Core Web Vitals trên hosting, kiểm thử AI thật hoặc audit WCAG toàn diện để tuyên bố đạt các phần này. Ngoài PostgreSQL nhúng, đã có kiểm thử nhiều kết nối trên PostgreSQL native local cho operation, session và media. Đây là adapter riêng, chưa phải runtime website live. Sau khi Owner Resume database, B1 ngày18/11 đã kết nối và kiểm kê metadata cùng quyền hiện tại thành công. Chưa thực hiện migration, tạo tài khoản hoặc kiểm thử API Auth/Storage; không coi kết quả chỉ đọc là nghiệm thu live.

[Trước bảo vệ thay đoạn snapshot bằng kết quả hiện hành có revision và log, không giữ số cũ nếu không còn đúng.]

## Slide 9 — Bảo mật và chi phí

Các quyết định bảo mật gồm kiểm tra quyền ở backend, không đưa secrets vào source và không cho chatbot đọc dữ liệu quản trị hay yêu cầu khách khác. Một phiên local hợp lệ chưa chứng minh mô hình Supabase Auth triển khai thật an toàn.

Ngân sách OpenAI tương lai tối đa năm đô la. Hiện tại chatbot giả lập không gọi API tính phí. Sổ dự phòng chi phí local là mô hình tham chiếu, cần chuyển thành cơ chế bền vững, tính cả đồng thời và usage chưa rõ trước khi bật API thật. Khi AI không khả dụng, biểu mẫu liên hệ là phương án dự phòng độc lập.

## Slide 10 — Kết thúc

Điểm tập trung của đồ án là luồng nghiệp vụ rõ, bản công bố tách bản làm việc, thông tin yêu cầu được giữ đúng thời điểm và trợ lý có giới hạn. Các phần chưa kiểm chứng được ghi lại thay vì coi là đã hoàn tất.

Ưu tiên còn lại là gói tích hợp Supabase B2, bảo toàn dữ liệu V1 và kiểm chứng quyền, phiên, lưu trữ và transaction đồng thời. Song song là hoàn thiện tài liệu và diễn tập trước mục tiêu19/11. Chưa có quyền ghi live, hosting hoặc AI tính phí nên em trình bày rõ phần phụ thuộc, không coi kết quả mock là nghiệm thu hệ thống thật. Em xin kết thúc phần trình bày và nhận câu hỏi của thầy cô.

## Phiếu diễn tập — chưa thực hiện

M2 được Owner bổ sung sau baseline: thư viện kiến thức và CMS bài viết dùng cùng quy trình lưu nháp, xuất bản, ẩn và khôi phục. Khi trình bày Slide 2/5, giải thích đây là nội dung tham khảo có nguồn; bài viết không trở thành nguồn kiến thức của chatbot dịch vụ. Phần này thay một ví dụ CMS tương tự, không tự kéo dài bài nói quá 15 phút; thời lượng vẫn cần diễn tập đo.

- Ngày / revision / người trình bày: [CHỜ].
- Tổng thời gian, thời gian demo: [CHƯA ĐO].
- Lỗi hoặc thao tác chậm: [CHỜ KẾT QUẢ].
- Điều chỉnh bài nói sau lần tập: [CHỜ].

Mục tiêu 10–15 phút tính theo kịch bản được thống nhất; không tự coi phân bổ slide là kết quả đo.
