# Acceptance matrix — 75 tiêu chí Owner đã duyệt

Nguồn: bảy đặc tả nghiệp vụ đã được Owner phê duyệt trong phiên Codex. Nội dung kỳ vọng được giữ nguyên; mỗi hàng cần bằng chứng theo docs/evidence/README.md. Phê duyệt không đồng nghĩa kiểm thử đạt. **LOCAL VERIFIED** chỉ xác minh phạm vi mock đã chạy; **PARTIAL** còn thiếu kiểm thử, **DRAFT** chưa nghiệm thu, **NOT RUN** chưa thực hiện. Các module specs dẫn chiếu bảng này làm một nguồn chung; chưa xác nhận tích hợp live.

| ID | Module | Kết quả được duyệt | Trạng thái | Bằng chứng |
|---|---|---|---|---|
| DS-01 | design-system | Các trang dùng chung tokens và component; khác biệt có chủ đích được giải thích | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| DS-02 | design-system | Kiểm tra ở 320, 375, 768, 1024 và 1440px; không tràn trang hoặc che thao tác chính | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| DS-03 | design-system | Hoàn thành các thao tác mẫu bằng bàn phím; focus rõ, hợp lý và trở về đúng chỗ sau dialog | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| DS-04 | design-system | Chữ thường đạt tương phản tối thiểu 4,5:1; chữ lớn 3:1; trạng thái không chỉ dựa vào màu | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| DS-05 | design-system | Label, lỗi và thông báo động có thể nhận biết bằng công nghệ hỗ trợ | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| DS-06 | design-system | Có thể kiểm tra loading, empty, error, success, hết phiên và không có quyền bằng dữ liệu giả lập | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| DS-07 | design-system | Video lỗi hoặc không phát không chặn nội dung/CTA; có kiểm tra reduced motion | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| DS-08 | design-system | Bản nháp, bản công bố, ẩn và thùng rác được phân biệt rõ trong CMS | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| DS-09 | design-system | Chất lượng được kiểm tra trên trình duyệt thực tế; không lấy build thành công làm bằng chứng UI đạt | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AUTH-01 | admin-auth | Chỉ tài khoản quản trị được chỉ định có thể truy cập chức năng quản trị | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AUTH-02 | admin-auth | Không có đăng ký công khai hoặc luồng tự cấp quyền quản trị | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AUTH-03 | admin-auth | Truy cập trực tiếp backend khi chưa có quyền bị từ chối, không trả dữ liệu riêng | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AUTH-04 | admin-auth | Thông tin xác thực không hợp lệ, hết hạn hoặc không xác minh được đều không cấp quyền | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AUTH-05 | admin-auth | Đăng xuất loại quyền truy cập của phiên theo cơ chế đã thiết kế; dữ liệu quản trị không còn hiển thị từ cache giao diện | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AUTH-06 | admin-auth | Có giới hạn thử đăng nhập được kiểm thử; thông báo lỗi không tiết lộ secrets hoặc chi tiết nội bộ | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AUTH-07 | admin-auth | Hết phiên khi chỉnh sửa không tạo thông báo thành công giả và không tự công bố nội dung | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AUTH-08 | admin-auth | Đăng nhập/đăng xuất có trạng thái chờ, lỗi và tương tác bàn phím phù hợp design-system | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AUTH-09 | admin-auth | Có bằng chứng kiểm thử quyền phía backend và luồng trình duyệt; mock không được coi là xác minh xác thực thật | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CMS-01 | content-cms | Quản trị viên quản lý được cả dịch vụ và công trình; khách không thể đọc bản riêng hoặc thực hiện thao tác quản trị | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CMS-02 | content-cms | Nội dung mới là Nháp; lưu không tự xuất bản | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CMS-03 | content-cms | Chỉ bản đã công bố và còn khả dụng xuất hiện qua đường truy cập công khai, kể cả URL chi tiết trực tiếp | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CMS-04 | content-cms | Sửa và lưu bản làm việc không thay bản đang công khai; xuất bản thành công mới thay phiên bản | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CMS-05 | content-cms | Ẩn và chuyển thùng rác đều loại nội dung khỏi nguồn công khai; giao diện phân biệt hai thao tác | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CMS-06 | content-cms | Xóa có xác nhận; khôi phục về Nháp; không có xóa vĩnh viễn | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CMS-07 | content-cms | Thêm/sửa công trình và phân loại hoạt động; ảnh lỗi có dự phòng, hình minh họa không bị mô tả thành công trình thực tế | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CMS-08 | content-cms | Nguồn chatbot chỉ chứa dịch vụ đã công bố hợp lệ; thay đổi công bố được kiểm chứng xuyên suốt | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CMS-09 | content-cms | Yêu cầu liên hệ đã gửi giữ nguyên thông tin dịch vụ lịch sử sau khi CMS thay đổi | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CMS-10 | content-cms | Lỗi lưu, xuất bản, hết phiên và xung đột chỉnh sửa không gây báo thành công giả hoặc ghi đè ngoài ý muốn | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CMS-11 | content-cms | Có kiểm thử backend, quyền truy cập và trình duyệt thực tế; kiểm thử mock không thay thế bằng chứng tích hợp | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CONTACT-01 | contact-requests | Biểu mẫu hoạt động độc lập khi AI tắt, lỗi hoặc hết hạn mức | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CONTACT-02 | contact-requests | Khách sửa được dữ liệu chatbot điền trước; thiếu dữ liệu không bị tự suy đoán | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CONTACT-03 | contact-requests | Bộ trường bắt buộc/tùy chọn được duyệt và kiểm tra nhất quán ở giao diện/backend | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CONTACT-04 | contact-requests | Backend từ chối dịch vụ không còn công bố hợp lệ; giao diện giữ dữ liệu để khách sửa | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CONTACT-05 | contact-requests | Chỉ lưu sau thao tác gửi chủ động và validation hợp lệ; thành công có bằng chứng lưu | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CONTACT-06 | contact-requests | Cùng một lần gửi không tạo yêu cầu trùng do bấm lặp hoặc thử lại sau mất phản hồi | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CONTACT-07 | contact-requests | Yêu cầu mới có trạng thái Mới; quản trị xem, lọc và cập nhật theo quy tắc được duyệt | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CONTACT-08 | contact-requests | Snapshot dịch vụ không thay đổi khi CMS sửa, ẩn hoặc xóa mềm | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CONTACT-09 | contact-requests | Khách không đọc được dữ liệu yêu cầu; quản trị phải được xác thực và cấp quyền | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CONTACT-10 | contact-requests | Không tự lưu hội thoại hoặc gửi dữ liệu cá nhân sang OpenAI trong luồng tiếp nhận | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CONTACT-11 | contact-requests | Lỗi gửi, lỗi cập nhật và hết phiên không tạo thành công giả hoặc làm lộ dữ liệu | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| CONTACT-12 | contact-requests | Có bằng chứng kiểm thử tích hợp lưu dữ liệu, quyền truy cập và luồng trình duyệt; mock không thay thế kiểm thử thật | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| PUBLIC-01 | public-site | Đủ sáu loại trang công khai; chi tiết dịch vụ dùng mẫu động | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| PUBLIC-02 | public-site | Điều hướng, URL trực tiếp và tải lại trang hoạt động đúng | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| PUBLIC-03 | public-site | Chỉ nội dung CMS đã công bố hợp lệ được truy cập công khai | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| PUBLIC-04 | public-site | Công trình có phân loại và trạng thái không có kết quả rõ ràng | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| PUBLIC-05 | public-site | CTA chuyển đúng sang liên hệ; dữ liệu chuẩn bị trước vẫn sửa được | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| PUBLIC-06 | public-site | Video có quyền sử dụng, dự phòng và kiểm soát chuyển động; lỗi video không chặn nội dung | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| PUBLIC-07 | public-site | Chatbot không che thao tác chính; biểu mẫu độc lập vẫn hoạt động | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| PUBLIC-08 | public-site | Nội dung không chứa tuyên bố kinh doanh hoặc lịch sử thi công thiếu căn cứ | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| PUBLIC-09 | public-site | Có tiêu đề/heading phù hợp từng trang và phương án indexing được xác định | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| PUBLIC-10 | public-site | Đạt các tiêu chí DS áp dụng, có bằng chứng kiểm thử trình duyệt và responsive | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AI-AC-01 | chat-assistant | Nhận diện và gợi ý dịch vụ đúng theo bộ tình huống nghiệm thu | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AI-AC-02 | chat-assistant | Hỏi thông tin cần thiết, không hỏi lặp vô ích | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AI-AC-03 | chat-assistant | Không đưa thông tin nghiệp vụ thiếu căn cứ từ nguồn được duyệt | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AI-AC-04 | chat-assistant | Không tự báo giá, cam kết thời gian, bảo hành hoặc phương án thi công | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AI-AC-05 | chat-assistant | Hướng khách đến biểu mẫu/kênh liên hệ phù hợp | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AI-AC-06 | chat-assistant | Thừa nhận giới hạn khi ngoài phạm vi hoặc không xác minh được | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AI-AC-07 | chat-assistant | Tiếng Việt dễ hiểu, phù hợp ngữ cảnh; widget đáp ứng tiêu chí DS áp dụng | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AI-AC-08 | chat-assistant | Không tự lưu hội thoại hoặc chia sẻ thông tin cá nhân ngoài cơ chế được duyệt | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AI-AC-09 | chat-assistant | Chỉ dùng dịch vụ công bố hợp lệ; kiểm chứng được thay đổi sau công bố/ẩn/xóa | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AI-AC-10 | chat-assistant | Điền trước đúng thông tin đã có, không suy đoán; khách sửa và chủ động gửi | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AI-AC-11 | chat-assistant | Câu lệnh trong hội thoại không cấp quyền đọc dữ liệu riêng hoặc thực hiện thao tác quản trị | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AI-AC-12 | chat-assistant | Có giới hạn, theo dõi và ngắt sử dụng phù hợp ngân sách tối đa 5 USD | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AI-AC-13 | chat-assistant | AI không khả dụng thì biểu mẫu liên hệ vẫn hoạt động | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| AI-AC-14 | chat-assistant | Báo cáo tách kết quả giả lập và AI thật; có bằng chứng kiểm thử tích hợp khi được phép | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| EVID-01 | project-evidence | Có báo cáo, slide và bài nói thống nhất tên, mục tiêu và phạm vi | DRAFT | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| EVID-02 | project-evidence | Có truy vết các tiêu chí đã duyệt tới kiểm thử và trạng thái kết quả | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| EVID-03 | project-evidence | Phân biệt rõ giả lập/thật, local/triển khai và từng mức bằng chứng | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| EVID-04 | project-evidence | Không tuyên bố chức năng đạt nếu thiếu bằng chứng; lỗi và phần chưa kiểm thử được ghi rõ | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| EVID-05 | project-evidence | Báo cáo nêu tính giả lập, dữ liệu thử nghiệm và giới hạn sử dụng | LOCAL VERIFIED | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| EVID-06 | project-evidence | Nguồn tham khảo được dẫn, không tự nhận là mẫu/chấm điểm chính thức của VKU | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| EVID-07 | project-evidence | Tài liệu và media trình diễn không lộ secrets hoặc dữ liệu cá nhân không cần thiết | PARTIAL | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| EVID-08 | project-evidence | Có lần diễn tập đo thời gian, hoàn thành phần trình bày/demo trong 10–15 phút | NOT RUN | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| EVID-09 | project-evidence | Có phương án dự phòng demo, ghi rõ nguồn và thời điểm của bằng chứng | DRAFT | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |
| EVID-10 | project-evidence | Bộ tài liệu phản ánh phiên bản bàn giao và liệt kê trung thực vấn đề còn mở | DRAFT | [Checkpoint local](evidence/checkpoint-local-2026-11-10.md) |

## Quy tắc cập nhật

Chỉ đổi trạng thái khi có bản ghi kiểm chứng cụ thể, revision và môi trường. Kết quả mock có nhãn riêng, không thay live DB/Auth/AI. Thêm liên kết test và artifact khi chúng thực sự tồn tại; không bịa tên file hoặc kết quả. Giữ nguyên 75 ID/nội dung, không hạ tiêu chuẩn.
