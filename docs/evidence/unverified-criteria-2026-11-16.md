# Tiêu chí chưa xác minh và khả năng bàn giao — 16/11/2026

**Cập nhật18/11:** [runtime/M2 integration](b2-runtime-integration-2026-11-18.md) bổ sung293unit/40E2E và native migration/race. B1 kết nối lại thành công. Chưa có B2 live, Auth/Storage provider, hosting hoặc AI thật; các gate live trong bảng dưới vẫn mở, không tự đổi nhãn thành nghiệm thu.

Cập nhật17/11/2026: còn hai ngày tới mục tiêu19/11; tên file giữ ngày snapshot bằng chứng gốc. Không tự coi checkpoint trước là kết quả hồi quy cho thay đổi sau `a4e07c7`.

Cập nhật18/11/2026: còn một ngày tới mục tiêu19/11, không có gia hạn. [Bằng chứng B2 local mới](b2-operations-session-media-2026-11-17.md) bổ sung SQL operation, durable Auth/media, native concurrency và migration/recovery; không tự thay trạng thái 75 tiêu chí hoặc xác nhận live. Fresh B1 thất bại ở kết nối; B2/B3/B4/B5 vẫn chưa cấp. Runtime/provider/target integration và diễn tập thực tế tiếp tục là gate còn thiếu.

Owner chấp thuận M2 local/mock, **chưa nghiệm thu live**. A/B1 vẫn có hiệu lực; B2/B3/B4/B5 chưa cấp. Tài liệu này không đổi nội dung hoặc trạng thái [75 tiêu chí gốc](../acceptance-matrix.md), không gộp thêm [20 tiêu chí M2](../acceptance-m2.md).

## Bằng chứng được dùng

- [Checkpoint M2](m2-core-2026-11-16.md): vòng đời bài viết, CMS/public, nguồn tham khảo, mock và mô hình transaction SQL local.
- [Checkpoint media](workshop-context-2026-11-16.md), revision sản phẩm `a4e07c7`: build/lint/typecheck đạt; 126 unit test/18 file và 39 E2E đạt, Edge/Chromium loopback một worker; visual 320/390/768/1024/1440px, không tràn ngang trong các trang đã kiểm tra.
- Các số trên là kết quả đã ghi, không phải lần chạy lại của tài liệu này. Không suy từ tổng test ra số AC đã hoàn thành. PostgreSQL nhúng một connection không chứng minh locking giữa nhiều connection, Supabase Auth/Storage/RLS hay deployment.

## Kiểm kê đủ 75 ID gốc

Trạng thái dưới đây sao chép từ ma trận gốc tại thời điểm khảo sát. **20 LOCAL VERIFIED, 51 PARTIAL, 3 DRAFT, 1 NOT RUN = 75**. LOCAL VERIFIED chỉ nói phạm vi local đã ghi; không là live PASS. Các cụm ID cùng hàng có cùng trạng thái và cùng nhóm công việc còn thiếu, không bị đánh số lại.

| Module / số ID | ID | Trạng thái gốc | Bằng chứng cần bổ sung để kết luận đầy đủ |
| --- | --- | --- | --- |
| design-system / 8 | DS-01, DS-02, DS-03, DS-04, DS-05, DS-06, DS-07, DS-08 | PARTIAL | Local: audit nhất quán tokens, đầy đủ viewport/trạng thái, keyboard/focus, công nghệ hỗ trợ, tương phản, video/fallback và reduced motion. Các kiểm tra axe/visual đã ghi là một phần, không thay audit WCAG toàn diện. |
| design-system / 1 | DS-09 | LOCAL VERIFIED | Đã có kiểm tra browser local; giữ bằng chứng đúng revision. B3: kiểm tra lại môi trường triển khai khi có. |
| admin-auth / 9 | AUTH-01, AUTH-02, AUTH-03, AUTH-04, AUTH-05, AUTH-06, AUTH-07, AUTH-08, AUTH-09 | PARTIAL | Local: hoàn thiện ca phiên/lỗi/keyboard; B2: đúng admin allowlist, backend quyền, Supabase Auth thật, phiên mã hóa/refresh/thu hồi/đăng xuất, rate limit bền vững, lỗi provider và nhiều instance. B3: cookie/TLS/proxy/cache trên hosting. |
| content-cms / 5 | CMS-02, CMS-03, CMS-04, CMS-05, CMS-09 | LOCAL VERIFIED | Local đã ghi draft/public/lifecycle/snapshot. B2: persistence, transaction publish/hide/trash/contact đồng thời, snapshot bất biến và rollback thực trên PostgreSQL nhiều connection. |
| content-cms / 6 | CMS-01, CMS-06, CMS-07, CMS-08, CMS-10, CMS-11 | PARTIAL | Local: kiểm tra đầy đủ confirmation, ảnh lỗi/phân loại, lỗi phiên/xung đột và công khai/chat. B2: Auth/quyền backend/Storage riêng; kiểm tra direct API/URL, đồng bộ publish và race. |
| contact-requests / 8 | CONTACT-01, CONTACT-02, CONTACT-03, CONTACT-05, CONTACT-06, CONTACT-08, CONTACT-09, CONTACT-10 | LOCAL VERIFIED | Local đã ghi form độc lập, validation/prefill, explicit submit, snapshot/idempotency và privacy trong mock. B2: lưu thật, cùng key trên nhiều connection, quyền đọc/ghi tách biệt, rollback và bảo toàn snapshot. B4: xác minh không gửi PII ngoài hợp đồng khi bật AI thật. |
| contact-requests / 4 | CONTACT-04, CONTACT-07, CONTACT-11, CONTACT-12 | PARTIAL | Local: trường hợp dịch vụ đổi/ẩn, lọc/cập nhật trạng thái, lỗi không success giả; B2: API tích hợp thật, kiểm tra revision và snapshot nguyên tử, status version/concurrency và quyền. |
| public-site / 4 | PUBLIC-01, PUBLIC-02, PUBLIC-03, PUBLIC-09 | LOCAL VERIFIED | Đã ghi trang/điều hướng/CMS-public/SEO local. B2: cùng dữ liệu thật và eligibility; B3: direct URL/reload/noindex/metadata/cache trên hosting. Không yêu cầu Google index/ranking. |
| public-site / 6 | PUBLIC-04, PUBLIC-05, PUBLIC-06, PUBLIC-07, PUBLIC-08, PUBLIC-10 | PARTIAL | Local: hoàn thiện audit phân loại/CTA/widget/media/nội dung minh họa và DS áp dụng. B2: data/media thật; B3: đo hiệu năng video/ảnh/cache trên hosting. Owner: duyệt nội dung/quyền sử dụng theo phạm vi phát hành; ảnh stock không phải bằng chứng công trình. |
| chat-assistant / 14 | AI-AC-01, AI-AC-02, AI-AC-03, AI-AC-04, AI-AC-05, AI-AC-06, AI-AC-07, AI-AC-08, AI-AC-09, AI-AC-10, AI-AC-11, AI-AC-12, AI-AC-13, AI-AC-14 | PARTIAL | Local: bộ tình huống có expected outcome, nguồn thiếu/ngoài phạm vi/PII/injection/form dự phòng. B2: dịch vụ công bố thật, reservation chi phí bền vững và concurrency. B4: model/giá/provider, giới hạn request/usage/retry/timeout, kiểm thử groundedness/không cam kết/PII và ngắt ngân sách bằng API thật. Mock rules không chứng minh chất lượng LLM. |
| project-evidence / 3 | EVID-01, EVID-09, EVID-10 | DRAFT | Local: chốt tài liệu theo revision bàn giao, định dạng xuất, phương án fallback có recording thực được ghi nhãn. Owner: thông tin hành chính/quy định giảng viên. Không giả recording hoặc kết quả live. |
| project-evidence / 4 | EVID-02, EVID-04, EVID-06, EVID-07 | PARTIAL | Local: liên kết từng tiêu chí với ca/artifact, kiểm tra nguồn/ngày/revision, rà soát secrets/PII trên toàn bộ sản phẩm xuất; đối chiếu nội dung báo cáo/slide/bài nói. Owner: mẫu/rubric/trích dẫn chính thức nếu có. |
| project-evidence / 2 | EVID-03, EVID-05 | LOCAL VERIFIED | Tài liệu đã tách giả lập/live và giới hạn; duy trì khi có kết quả mới. Không chuyển chấp thuận local thành chấp thuận live. |
| project-evidence / 1 | EVID-08 | NOT RUN | Cần người trình bày diễn tập và ghi thời gian thực toàn bài/demo 10–15 phút; kế hoạch thời lượng và E2E không thay lần diễn tập. |

Kiểm đếm theo module: DS9 + AUTH9 + CMS11 + CONTACT12 + PUBLIC10 + AI14 + EVID10 = **75**. Các hàng chỉ ghi nhóm bằng chứng còn thiếu, không thay điều kiện chi tiết của từng ID trong ma trận nguồn.

## M2 giữ bộ 20 tiêu chí riêng

Owner đã chấp thuận kết quả chức năng M2 **local/mock**. Không diễn giải thành 20/20 live PASS. M2-01, M2-02, M2-03, M2-04, M2-05, M2-06, M2-07, M2-08, M2-09, M2-10, M2-11, M2-12, M2-13, M2-14, M2-15, M2-16, M2-17, M2-18, M2-19, M2-20 tiếp tục truy vết theo hợp đồng riêng và checkpoint M2/media. Cần đối chiếu test/artifact từng ID trước đổi trạng thái chính thức; đặc biệt manual assistive technology (M2-16), duyệt nguồn/chuyên môn (M2-11/12), persistence/quyền/Storage (M2-01–06/10/13/17), phiên bản bàn giao và diễn tập (M2-20). Không đưa bài viết vào nguồn kiến thức dịch vụ của chatbot.

## Đường găng và khả năng hoàn thành trước 19/11

| Thời gian mục tiêu | Công việc tiếp tục được phép | Phần phụ thuộc / giới hạn |
| --- | --- | --- |
| 17/11 | Chốt gói đề xuất B2: artifact migration/quyền/Auth/Storage/transaction/kiểm thử/rollback; sửa snapshot cũ, rà soát AC mở; chuẩn bị test nhiều connection, hồi quy local và báo cáo/slide/bài nói | B2 chỉ bắt đầu khi có quyền ghi đúng phạm vi, target/role/backup/Auth/Storage được kiểm chứng. Chưa áp dụng SQL hoặc tạo account/bucket/policy/role trên Supabase. Không coi SQL draft ROLLBACK là migration đã sẵn sàng chạy; không hứa ngày live PASS. |
| 18/11 | Chạy kiểm tra được phép; ghi kết quả, sửa lỗi; diễn tập với Owner và chuẩn bị fallback thật | Live DB/Auth/Storage/concurrency chỉ chạy sau B2; hosting sau B3; OpenAI thật sau B4 và cơ chế chi phí. Quyền được cấp không tự chứng minh các bước sẽ thành công. |
| 19/11 | Chốt revision, chạy hồi quy phù hợp, đối chiếu bằng chứng, xuất bộ tài liệu và demo theo trạng thái thực | Nếu gate live chưa mở/đạt thì bàn giao local kèm danh sách chưa xác minh; đây là báo cáo thiếu hụt, không phải tự nghiệm thu đủ phạm vi, loại bỏ yêu cầu hoặc gia hạn. |

Trong hai ngày còn lại, có thể tiếp tục hoàn thiện gói B2, tài liệu nội dung, hồi quy local và kịch bản không chờ quyền live. Tài liệu cuối cần thông tin Owner và một lần diễn tập thực; bản PPTX/PDF hoặc recording không được tự nhận đã xuất khi chưa có artifact. **Chưa đủ bằng chứng bảo đảm toàn bộ live trước19/11**: adapter persistence, quyền/session/Auth/Storage, nhiều connection, kiểm tra V1/rollback, hosting và AI thật còn phụ thuộc. Nếu phát hiện hạ tầng hoặc khối lượng còn lại vượt mốc, trình Owner phần bị ảnh hưởng; không tự giảm phạm vi.

## Thông tin/quyền thực sự còn cần

- **B2:** Owner duyệt gói ghi có giới hạn và đúng target; kênh cấp quyền vận hành an toàn, preflight baseline/backup, một danh tính admin được chỉ định và khả năng Auth/Storage cần thiết. Không gửi mật khẩu/token trong chat/tài liệu. Chi tiết kỹ thuật nằm ở gói đề xuất B2, không yêu cầu ký lại quyết định kiến trúc đã duyệt.
- **B3/B4:** chỉ đề nghị khi đủ điều kiện thực hiện tương ứng; hiện không tạo hosting, nạp tiền hoặc gọi API thật. B5 dọn dữ liệu không cần để hoàn thiện tài liệu/demo local và vẫn chưa được cấp.
- **Owner/giảng viên:** họ tên/mã sinh viên/lớp/giảng viên, mẫu/rubric/quy định nộp và trích dẫn nếu có, định dạng file nộp, Q&A có tính trong 10–15 phút hay không, cùng thời gian Owner có thể diễn tập. Đây là thông tin còn thiếu, không đặt lại yêu cầu đã chốt.
