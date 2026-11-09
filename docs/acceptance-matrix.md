# Acceptance matrix — 75 tiêu chí Owner đã duyệt

Nguồn: bảy đặc tả nghiệp vụ đã được Owner phê duyệt trong phiên Codex. Nội dung kỳ vọng được giữ nguyên; mỗi hàng cần bằng chứng theo docs/evidence/README.md. Phê duyệt không đồng nghĩa kiểm thử đạt. Baseline này chưa ghi nhận kết quả ứng dụng nào: **NOT RUN**. Các module specs dẫn chiếu bảng này làm một nguồn chung.

| ID | Module | Kết quả được duyệt | Trạng thái | Bằng chứng |
|---|---|---|---|---|
| DS-01 | design-system | Các trang dùng chung tokens và component; khác biệt có chủ đích được giải thích | NOT RUN | — |
| DS-02 | design-system | Kiểm tra ở 320, 375, 768, 1024 và 1440px; không tràn trang hoặc che thao tác chính | NOT RUN | — |
| DS-03 | design-system | Hoàn thành các thao tác mẫu bằng bàn phím; focus rõ, hợp lý và trở về đúng chỗ sau dialog | NOT RUN | — |
| DS-04 | design-system | Chữ thường đạt tương phản tối thiểu 4,5:1; chữ lớn 3:1; trạng thái không chỉ dựa vào màu | NOT RUN | — |
| DS-05 | design-system | Label, lỗi và thông báo động có thể nhận biết bằng công nghệ hỗ trợ | NOT RUN | — |
| DS-06 | design-system | Có thể kiểm tra loading, empty, error, success, hết phiên và không có quyền bằng dữ liệu giả lập | NOT RUN | — |
| DS-07 | design-system | Video lỗi hoặc không phát không chặn nội dung/CTA; có kiểm tra reduced motion | NOT RUN | — |
| DS-08 | design-system | Bản nháp, bản công bố, ẩn và thùng rác được phân biệt rõ trong CMS | NOT RUN | — |
| DS-09 | design-system | Chất lượng được kiểm tra trên trình duyệt thực tế; không lấy build thành công làm bằng chứng UI đạt | NOT RUN | — |
| AUTH-01 | admin-auth | Chỉ tài khoản quản trị được chỉ định có thể truy cập chức năng quản trị | NOT RUN | — |
| AUTH-02 | admin-auth | Không có đăng ký công khai hoặc luồng tự cấp quyền quản trị | NOT RUN | — |
| AUTH-03 | admin-auth | Truy cập trực tiếp backend khi chưa có quyền bị từ chối, không trả dữ liệu riêng | NOT RUN | — |
| AUTH-04 | admin-auth | Thông tin xác thực không hợp lệ, hết hạn hoặc không xác minh được đều không cấp quyền | NOT RUN | — |
| AUTH-05 | admin-auth | Đăng xuất loại quyền truy cập của phiên theo cơ chế đã thiết kế; dữ liệu quản trị không còn hiển thị từ cache giao diện | NOT RUN | — |
| AUTH-06 | admin-auth | Có giới hạn thử đăng nhập được kiểm thử; thông báo lỗi không tiết lộ secrets hoặc chi tiết nội bộ | NOT RUN | — |
| AUTH-07 | admin-auth | Hết phiên khi chỉnh sửa không tạo thông báo thành công giả và không tự công bố nội dung | NOT RUN | — |
| AUTH-08 | admin-auth | Đăng nhập/đăng xuất có trạng thái chờ, lỗi và tương tác bàn phím phù hợp design-system | NOT RUN | — |
| AUTH-09 | admin-auth | Có bằng chứng kiểm thử quyền phía backend và luồng trình duyệt; mock không được coi là xác minh xác thực thật | NOT RUN | — |
| CMS-01 | content-cms | Quản trị viên quản lý được cả dịch vụ và công trình; khách không thể đọc bản riêng hoặc thực hiện thao tác quản trị | NOT RUN | — |
| CMS-02 | content-cms | Nội dung mới là Nháp; lưu không tự xuất bản | NOT RUN | — |
| CMS-03 | content-cms | Chỉ bản đã công bố và còn khả dụng xuất hiện qua đường truy cập công khai, kể cả URL chi tiết trực tiếp | NOT RUN | — |
| CMS-04 | content-cms | Sửa và lưu bản làm việc không thay bản đang công khai; xuất bản thành công mới thay phiên bản | NOT RUN | — |
| CMS-05 | content-cms | Ẩn và chuyển thùng rác đều loại nội dung khỏi nguồn công khai; giao diện phân biệt hai thao tác | NOT RUN | — |
| CMS-06 | content-cms | Xóa có xác nhận; khôi phục về Nháp; không có xóa vĩnh viễn | NOT RUN | — |
| CMS-07 | content-cms | Thêm/sửa công trình và phân loại hoạt động; ảnh lỗi có dự phòng, hình minh họa không bị mô tả thành công trình thực tế | NOT RUN | — |
| CMS-08 | content-cms | Nguồn chatbot chỉ chứa dịch vụ đã công bố hợp lệ; thay đổi công bố được kiểm chứng xuyên suốt | NOT RUN | — |
| CMS-09 | content-cms | Yêu cầu liên hệ đã gửi giữ nguyên thông tin dịch vụ lịch sử sau khi CMS thay đổi | NOT RUN | — |
| CMS-10 | content-cms | Lỗi lưu, xuất bản, hết phiên và xung đột chỉnh sửa không gây báo thành công giả hoặc ghi đè ngoài ý muốn | NOT RUN | — |
| CMS-11 | content-cms | Có kiểm thử backend, quyền truy cập và trình duyệt thực tế; kiểm thử mock không thay thế bằng chứng tích hợp | NOT RUN | — |
| CONTACT-01 | contact-requests | Biểu mẫu hoạt động độc lập khi AI tắt, lỗi hoặc hết hạn mức | NOT RUN | — |
| CONTACT-02 | contact-requests | Khách sửa được dữ liệu chatbot điền trước; thiếu dữ liệu không bị tự suy đoán | NOT RUN | — |
| CONTACT-03 | contact-requests | Bộ trường bắt buộc/tùy chọn được duyệt và kiểm tra nhất quán ở giao diện/backend | NOT RUN | — |
| CONTACT-04 | contact-requests | Backend từ chối dịch vụ không còn công bố hợp lệ; giao diện giữ dữ liệu để khách sửa | NOT RUN | — |
| CONTACT-05 | contact-requests | Chỉ lưu sau thao tác gửi chủ động và validation hợp lệ; thành công có bằng chứng lưu | NOT RUN | — |
| CONTACT-06 | contact-requests | Cùng một lần gửi không tạo yêu cầu trùng do bấm lặp hoặc thử lại sau mất phản hồi | NOT RUN | — |
| CONTACT-07 | contact-requests | Yêu cầu mới có trạng thái Mới; quản trị xem, lọc và cập nhật theo quy tắc được duyệt | NOT RUN | — |
| CONTACT-08 | contact-requests | Snapshot dịch vụ không thay đổi khi CMS sửa, ẩn hoặc xóa mềm | NOT RUN | — |
| CONTACT-09 | contact-requests | Khách không đọc được dữ liệu yêu cầu; quản trị phải được xác thực và cấp quyền | NOT RUN | — |
| CONTACT-10 | contact-requests | Không tự lưu hội thoại hoặc gửi dữ liệu cá nhân sang OpenAI trong luồng tiếp nhận | NOT RUN | — |
| CONTACT-11 | contact-requests | Lỗi gửi, lỗi cập nhật và hết phiên không tạo thành công giả hoặc làm lộ dữ liệu | NOT RUN | — |
| CONTACT-12 | contact-requests | Có bằng chứng kiểm thử tích hợp lưu dữ liệu, quyền truy cập và luồng trình duyệt; mock không thay thế kiểm thử thật | NOT RUN | — |
| PUBLIC-01 | public-site | Đủ sáu loại trang công khai; chi tiết dịch vụ dùng mẫu động | NOT RUN | — |
| PUBLIC-02 | public-site | Điều hướng, URL trực tiếp và tải lại trang hoạt động đúng | NOT RUN | — |
| PUBLIC-03 | public-site | Chỉ nội dung CMS đã công bố hợp lệ được truy cập công khai | NOT RUN | — |
| PUBLIC-04 | public-site | Công trình có phân loại và trạng thái không có kết quả rõ ràng | NOT RUN | — |
| PUBLIC-05 | public-site | CTA chuyển đúng sang liên hệ; dữ liệu chuẩn bị trước vẫn sửa được | NOT RUN | — |
| PUBLIC-06 | public-site | Video có quyền sử dụng, dự phòng và kiểm soát chuyển động; lỗi video không chặn nội dung | NOT RUN | — |
| PUBLIC-07 | public-site | Chatbot không che thao tác chính; biểu mẫu độc lập vẫn hoạt động | NOT RUN | — |
| PUBLIC-08 | public-site | Nội dung không chứa tuyên bố kinh doanh hoặc lịch sử thi công thiếu căn cứ | NOT RUN | — |
| PUBLIC-09 | public-site | Có tiêu đề/heading phù hợp từng trang và phương án indexing được xác định | NOT RUN | — |
| PUBLIC-10 | public-site | Đạt các tiêu chí DS áp dụng, có bằng chứng kiểm thử trình duyệt và responsive | NOT RUN | — |
| AI-AC-01 | chat-assistant | Nhận diện và gợi ý dịch vụ đúng theo bộ tình huống nghiệm thu | NOT RUN | — |
| AI-AC-02 | chat-assistant | Hỏi thông tin cần thiết, không hỏi lặp vô ích | NOT RUN | — |
| AI-AC-03 | chat-assistant | Không đưa thông tin nghiệp vụ thiếu căn cứ từ nguồn được duyệt | NOT RUN | — |
| AI-AC-04 | chat-assistant | Không tự báo giá, cam kết thời gian, bảo hành hoặc phương án thi công | NOT RUN | — |
| AI-AC-05 | chat-assistant | Hướng khách đến biểu mẫu/kênh liên hệ phù hợp | NOT RUN | — |
| AI-AC-06 | chat-assistant | Thừa nhận giới hạn khi ngoài phạm vi hoặc không xác minh được | NOT RUN | — |
| AI-AC-07 | chat-assistant | Tiếng Việt dễ hiểu, phù hợp ngữ cảnh; widget đáp ứng tiêu chí DS áp dụng | NOT RUN | — |
| AI-AC-08 | chat-assistant | Không tự lưu hội thoại hoặc chia sẻ thông tin cá nhân ngoài cơ chế được duyệt | NOT RUN | — |
| AI-AC-09 | chat-assistant | Chỉ dùng dịch vụ công bố hợp lệ; kiểm chứng được thay đổi sau công bố/ẩn/xóa | NOT RUN | — |
| AI-AC-10 | chat-assistant | Điền trước đúng thông tin đã có, không suy đoán; khách sửa và chủ động gửi | NOT RUN | — |
| AI-AC-11 | chat-assistant | Câu lệnh trong hội thoại không cấp quyền đọc dữ liệu riêng hoặc thực hiện thao tác quản trị | NOT RUN | — |
| AI-AC-12 | chat-assistant | Có giới hạn, theo dõi và ngắt sử dụng phù hợp ngân sách tối đa 5 USD | NOT RUN | — |
| AI-AC-13 | chat-assistant | AI không khả dụng thì biểu mẫu liên hệ vẫn hoạt động | NOT RUN | — |
| AI-AC-14 | chat-assistant | Báo cáo tách kết quả giả lập và AI thật; có bằng chứng kiểm thử tích hợp khi được phép | NOT RUN | — |
| EVID-01 | project-evidence | Có báo cáo, slide và bài nói thống nhất tên, mục tiêu và phạm vi | NOT RUN | — |
| EVID-02 | project-evidence | Có truy vết các tiêu chí đã duyệt tới kiểm thử và trạng thái kết quả | NOT RUN | — |
| EVID-03 | project-evidence | Phân biệt rõ giả lập/thật, local/triển khai và từng mức bằng chứng | NOT RUN | — |
| EVID-04 | project-evidence | Không tuyên bố chức năng đạt nếu thiếu bằng chứng; lỗi và phần chưa kiểm thử được ghi rõ | NOT RUN | — |
| EVID-05 | project-evidence | Báo cáo nêu tính giả lập, dữ liệu thử nghiệm và giới hạn sử dụng | NOT RUN | — |
| EVID-06 | project-evidence | Nguồn tham khảo được dẫn, không tự nhận là mẫu/chấm điểm chính thức của VKU | NOT RUN | — |
| EVID-07 | project-evidence | Tài liệu và media trình diễn không lộ secrets hoặc dữ liệu cá nhân không cần thiết | NOT RUN | — |
| EVID-08 | project-evidence | Có lần diễn tập đo thời gian, hoàn thành phần trình bày/demo trong 10–15 phút | NOT RUN | — |
| EVID-09 | project-evidence | Có phương án dự phòng demo, ghi rõ nguồn và thời điểm của bằng chứng | NOT RUN | — |
| EVID-10 | project-evidence | Bộ tài liệu phản ánh phiên bản bàn giao và liệt kê trung thực vấn đề còn mở | NOT RUN | — |

## Quy tắc cập nhật

Chỉ đổi trạng thái khi có bản ghi kiểm chứng cụ thể, revision và môi trường. Kết quả mock có nhãn riêng, không thay live DB/Auth/AI. Thêm liên kết test và artifact khi chúng thực sự tồn tại; không bịa tên file hoặc kết quả. Giữ nguyên 75 ID/nội dung, không hạ tiêu chuẩn.

