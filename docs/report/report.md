# Báo cáo đồ án — Website Cơ khí Bùi Xuân Đức V2

**Bản thảo có thể chỉnh sửa — chưa phải bản nộp chính thức.** Cập nhật ngày17/11/2026 theo checkpoint local `a4e07c7` và quyết định Owner chấp thuận M2 local/mock, chưa nghiệm thu live. Mẫu báo cáo, quy định trích dẫn và tiêu chí chấm chính thức của VKU chưa được giảng viên xác nhận. Không coi cấu trúc này là biểu mẫu của trường.

- Sinh viên / mã sinh viên / lớp: **[CHỜ OWNER CUNG CẤP]**.
- Giảng viên hướng dẫn: **[CHỜ OWNER CUNG CẤP]**.
- Tên học phần: Đồ án Cơ sở 2; thông tin hành chính cần đối chiếu chính thức.
- Mốc mục tiêu hoàn thành: 19/11/2026; chưa xác nhận hạn nộp riêng mọi sản phẩm hoặc gia hạn.

## Tóm tắt

Đề tài xây dựng website dịch vụ cơ khí tiếng Việt với giao diện Engineering Corporate, quản trị nội dung và trợ lý tư vấn dịch vụ. Luồng nghiệp vụ cốt lõi là quản trị viên chuẩn bị rồi công bố nội dung; khách tìm hiểu dịch vụ, trao đổi với trợ lý, kiểm tra biểu mẫu và chủ động gửi; quản trị viên tiếp nhận và cập nhật trạng thái.

Đây là hệ thống kinh doanh **giả lập phục vụ trình diễn, kiểm thử và nghiệm thu**, ưu tiên dữ liệu mẫu và người thử theo kịch bản. Nội dung sửa chữa mái tôn, bao gồm mái bị dột, được Owner xác nhận trong mô hình đồ án, chưa phải bằng chứng cơ sở ngoài đời cung cấp dịch vụ. Công trình và hình ảnh là minh họa, không chứng minh lịch sử thi công.

Bản source hiện tại là ứng dụng local mock: dữ liệu nghiệp vụ, phiên và sổ ngân sách nằm trong bộ nhớ một tiến trình. Chưa tích hợp ghi Supabase, chưa triển khai hosting và chưa gọi OpenAI thật. Báo cáo phân biệt thiết kế được duyệt, mã đã viết và hành vi đã kiểm chứng.

## 1. Bài toán, mục tiêu và phạm vi

V2 mở rộng phạm vi website V1, xây mới frontend/CMS/logic nghiệp vụ, ưu tiên kế thừa hạ tầng Supabase khi tương thích. Mục tiêu không chỉ là hỏi đáp mà là nối tư vấn với tiếp nhận yêu cầu có thể xử lý.

Website gồm Trang chủ, Dịch vụ, Chi tiết dịch vụ động, Công trình có phân loại, Giới thiệu và Liên hệ. Khu vực quản trị dành cho một tài khoản được chỉ định, không có đăng ký công khai hoặc phân quyền nhiều cấp. Trợ lý là widget dùng chung trên các trang công khai.

Không thuộc phạm vi bắt buộc: báo giá tự động, đặt lịch thi công tự động, thanh toán, quản lý nhân viên/kho/kế toán và nhận diện ảnh. Không tự cắt yêu cầu đã duyệt để kịp thời gian.

### Người sử dụng và dữ liệu

Khách sử dụng nội dung công khai và biểu mẫu; quản trị viên quản lý nội dung/yêu cầu; người thử nghiệm và giảng viên đánh giá theo kịch bản. **Chưa có khảo sát người dùng thực tế hoặc số liệu đánh giá trải nghiệm được thực hiện để báo cáo.** Không tạo dữ liệu khảo sát giả.

## 2. Phương pháp và yêu cầu

Quy trình áp dụng bộ addyosmani/agent-skills: xác nhận ý định, duyệt capability map, đặc tả từng module, đánh giá kiến trúc, lập kế hoạch rồi triển khai theo lát cắt có kiểm chứng. Quyền hiện tại là A (phát triển local) và B1 (metadata Supabase chỉ đọc); B2–B5 chưa được cấp.

[Statement of Intent](../intent.md), [Capability Map](../capability-map.md), [bảy đặc tả](../specs/README.md) và [ma trận 75 tiêu chí](../acceptance-matrix.md) là baseline. Phê duyệt không có nghĩa đã kiểm thử đạt.

| Module | Trách nhiệm | Tiêu chí |
|---|---|---|
| design-system | Tokens, component, responsive, accessibility và media | DS-01–09 |
| admin-auth | Danh tính, phiên và quyền quản trị server | AUTH-01–09 |
| content-cms | Dịch vụ/công trình, bản sửa đổi/công bố, ẩn/thùng rác | CMS-01–11 |
| contact-requests | Sáu trường, validation, snapshot, chống trùng, trạng thái | CONTACT-01–12 |
| public-site | Sáu loại trang, nội dung công bố, SEO kỹ thuật | PUBLIC-01–10 |
| chat-assistant | Nguồn dịch vụ công bố, tư vấn, handoff và dự phòng | AI-AC-01–14 |
| project-evidence | Báo cáo, slide, bài nói, traceability và bằng chứng | EVID-01–10 |

Tổng cộng 75 tiêu chí nghiệp vụ; số ca unit test có thể thay đổi và **không phải** số tiêu chí đã đạt.

## 3. Kiến trúc và công nghệ

Kiến trúc V1.0 đã được Owner duyệt làm baseline: Next.js App Router/TypeScript có server runtime; UI tùy biến theo Engineering Corporate; server xử lý validation, xác thực/quyền và truy cập dữ liệu. Quyết định và đánh đổi tại [ADR-0001](../decisions/0001-architecture.md).

```mermaid
flowchart TD
  Public[Trang công khai và widget] --> API[Backend Next.js]
  Admin[CMS và quản trị yêu cầu] --> API
  API --> Domain[Quy tắc nghiệp vụ và kiểm tra quyền]
  Domain --> Mock[Store local một tiến trình — hiện tại]
  Domain -. Chờ B2 .-> Supabase[PostgreSQL / Auth / Private Storage]
  API -. Chờ B4 .-> OpenAI[OpenAI qua kiểm soát ngân sách]
```

Sơ đồ thể hiện cả hiện trạng và đích thiết kế; đường nét đứt **chưa hoạt động**. Source thực tế dùng primitive Radix Dialog và component/style tùy biến; không suy ra đã triển khai toàn bộ design system hoặc đạt accessibility chỉ vì có thư viện.

Các tệp điểm vào: `src/app/`, `src/components/`, `src/lib/domain.ts`, `src/lib/session.ts`, `src/lib/runtime.ts`, `src/lib/chat.ts`, `src/lib/budget.ts`. Phiên bản chính xác xem `package.json` và lockfile; việc pin phiên bản không tự chứng minh không có lỗ hổng hoặc tương thích hosting.

## 4. Thiết kế nghiệp vụ

### 4.1. CMS và phiên bản

Nội dung mới ở Nháp. Lưu bản làm việc không thay bản đã công bố; Xuất bản là thao tác riêng. Đã ẩn khác với thùng rác. Xóa mềm có xác nhận; khôi phục về Nháp và phải xuất bản lại. Không có xóa vĩnh viễn trong CMS.

Model local có kiểm tra version để phát hiện chỉnh sửa xung đột; công khai chỉ đọc nội dung còn hợp lệ. Đây là hành vi trong một tiến trình, **chưa chứng minh transaction, khóa hoặc đồng thời đa instance PostgreSQL**.

### 4.2. Liên hệ và snapshot

| Trường | Quy định |
|---|---|
| Họ tên, số điện thoại, dịch vụ, mô tả | Bắt buộc |
| Khu vực, thời gian mong muốn | Tùy chọn |

Giao diện và backend kiểm tra dữ liệu; trường bắt buộc không chỉ chứa khoảng trắng. Điện thoại được chuẩn hóa/kiểm tra phạm vi Việt Nam. Thời gian mong muốn không phải lịch thi công được xác nhận.

Khách được sửa dữ liệu chatbot chuẩn bị và phải chủ động gửi. Nếu phiên bản dịch vụ thay đổi, giữ nội dung khách nhập và yêu cầu kiểm tra bản mới. Khi dịch vụ bị ẩn/xóa, không tự thay lựa chọn. Snapshot giữ thông tin tại thời điểm gửi; cùng một lần gửi dùng khóa chống trùng để thử lại an toàn.

Năm trạng thái: Mới, Đã liên hệ, Đang xử lý, Hoàn thành, Đã hủy. Hoàn thành chỉ là xử lý xong yêu cầu tư vấn, không khẳng định thi công xong. Quy tắc chuyển trạng thái/retention chưa được khóa đầy đủ.

### 4.3. Trợ lý

Hiện `src/lib/chat.ts` tạo phản hồi xác định bằng quy tắc từ danh mục dịch vụ công bố. Nó không phải mô hình ngôn ngữ đang chạy và chưa đo chất lượng OpenAI. Tên UI “trợ lý” không thay đổi phân loại mock trong bằng chứng.

Kịch bản mái dột nhận diện dịch vụ liên quan, hỏi thông tin còn thiếu và chuẩn bị form. Trợ lý không tự báo giá, chốt phương án/thời hạn/bảo hành hoặc khẳng định năng lực ngoài nguồn. Nguồn không đủ thì chuyển liên hệ; không dùng công trình, bản nháp hoặc dữ liệu khách làm kiến thức.

### 4.4. Phiên và dữ liệu local

`src/lib/store.ts` giữ DomainStore/SessionManager trong bộ nhớ server; restart làm mất state. Local admin được cấu hình ngoài source, không ghi mật khẩu trong báo cáo. Đây chưa phải tài khoản Supabase hoặc tích hợp provider refresh token.

`assertLocalMode` yêu cầu cấu hình mock rõ ràng và từ chối một số môi trường hosting; kiểm tra loopback/origin chặn nguồn không phù hợp. Các guard local không thay việc thiết kế production/session/RLS.

### 4.5. Giao diện, video và SEO

Định hướng Engineering Corporate dùng navy/trắng/xám/vàng, bố cục rõ và video hero. Source có poster, điều khiển chuyển động và xử lý reduced motion. Quyền sử dụng file cụ thể, mobile/LCP và accessibility phải được kiểm tra trước khi tuyên bố đạt.

SEO nghiệm thu đánh giá HTML ban đầu, DOM sau render, title/metadata/headings/URL và trạng thái trang. Không yêu cầu Google index/ranking; ưu tiên ngăn lập chỉ mục môi trường giả lập. Noindex không bảo vệ dữ liệu quản trị.

## 5. Khảo sát Supabase B1 và tương thích V1

Nguồn: [inventory chỉ đọc](../infrastructure/supabase-inventory.md). Run được ghi nhận hoàn thành `2026-11-09T14:41:38.550Z`, dùng role hiện có, TLS xác minh chứng chỉ, transaction read-only và rollback; không đọc dòng khách hàng/Auth user/media/migration history, không ghi live.

Các phát hiện có giới hạn:

- PostgreSQL 17.11; role `contact_writer` không có superuser/create-role/create-database/replication/BYPASSRLS.
- `public.contact_requests` có bảy cột; RLS và FORCE RLS bật. Ràng buộc dịch vụ năm slug cố định; trạng thái chỉ `new`. Không thấy `public.admin_profiles` trong kết quả catalog.
- Không thể dùng nguyên thiết kế V1 cho CMS động/năm trạng thái/snapshot V2. Không tự sửa tài nguyên V1.
- Column ACL chưa được khảo sát; không suy ra role không INSERT được chỉ từ relation-level ACL. Function-mediated quyền và tương thích runtime vẫn chưa xác minh đủ.
- Chỉ quan sát metadata tên/cấu trúc migration tracking, không đọc lịch sử áp dụng. Không chứng minh migration nào đã chạy.
- Server báo statement timeout hai phút và lock timeout bằng 0 dù client yêu cầu thấp hơn; client query timeout bảy giây. Không tuyên bố server timeout đã áp dụng như mong muốn.

Kết quả inventory không chứng nhận triển khai hay quyền V2. Kế hoạch ưu tiên tài nguyên V2 riêng, cần B2 trước migration/account/storage/data writes và cần hồi quy V1.

## 6. Kiểm thử và bằng chứng hiện có

Snapshot dưới đây trích từ [bằng chứng media và hồi quy 16/11](../evidence/workshop-context-2026-11-16.md), sau [checkpoint M2](../evidence/m2-core-2026-11-16.md). Đây là kết quả đã ghi của revision tương ứng, không phải lần chạy lại trong đợt cập nhật tài liệu này:

| Kiểm tra | Trạng thái snapshot | Giới hạn |
|---|---|---|
| Unit tests | 126/126 đạt, 18 file | Không đồng nghĩa 75 AC đạt; PostgreSQL nhúng không chứng minh nhiều connection |
| Typecheck | Đạt | Không chứng minh runtime/an toàn dữ liệu |
| Production build | Đạt | Chưa chứng minh chạy trên hosting thật |
| Lint | Đạt | Không tự chứng minh bảo mật hoặc toàn bộ chất lượng sản phẩm |
| Browser E2E | 39/39 đạt, Edge/Chromium loopback, một worker | Có kiểm tra local/axe/responsive; chưa toàn diện WCAG, Core Web Vitals hoặc live |
| Supabase | B1 catalog read-only hoàn thành | Chưa có live persistence/Auth/RLS/media E2E V2 |
| OpenAI thật / hosting | Chưa thực hiện | Chưa được cấp B4/B3 |

Owner chấp thuận kết quả M2 local/mock, không chấp thuận thay cho nghiệm thu hệ thống live. [Danh sách tiêu chí còn thiếu](../evidence/unverified-criteria-2026-11-16.md) ghi đủ 75 ID gốc và tách 20 tiêu chí M2. Ma trận gốc vẫn có 20 LOCAL VERIFIED, 51 PARTIAL, 3 DRAFT và 1 NOT RUN; đó là trạng thái ghi nhận, không phải tỷ lệ hoàn thành live.

Chưa có khảo sát người dùng, phép đo Core Web Vitals trên hosting, tỷ lệ chính xác AI thật hoặc diễn tập đo thời gian để báo cáo. Các checkpoint local ghi kiểm tra publish/draft isolation, hide/trash/restore, phiên hết hạn, API không quyền, revision, idempotency, form độc lập, responsive/keyboard/reduced motion và noindex. Phạm vi đã chạy không thay cho kiểm thử provider và database thực tế.

## 7. Bảo mật, chi phí và giới hạn

- Source hiện tại là mock process-local, không bền vững và không phù hợp triển khai thật/đa instance.
- Session server dự kiến dùng Supabase Auth phải kiểm tra lại refresh/thu hồi/CSRF/mã hóa token; source mock không chứng minh những yêu cầu live này.
- Media CMS có adapter private local được kiểm tra theo checkpoint; chưa tích hợp và chưa chứng minh bảo vệ Supabase Storage thật.
- `LocalBudgetLedger` là reference ledger một tiến trình, không phải cổng chi phí phân tán đang bảo vệ API thật.
- Ngân sách tối đa USD 5, ngưỡng nội bộ khởi điểm USD 4. Trước B4 phải chốt model/giá, tính token/retry/đồng thời/usage chưa rõ và verify mọi đường gọi. Chưa chi phí API.
- Chưa có account hosting; Vercel là ứng viên, không phải môi trường đã chạy.

## 8. Kết luận và công việc còn lại

Đồ án đã có baseline yêu cầu, kiến trúc, kế hoạch và source local, bao gồm M2 được Owner chấp thuận trong môi trường local/mock. Kết quả local mới nhất nằm trong [checkpoint media 16/11](../evidence/workshop-context-2026-11-16.md). Chưa có căn cứ tuyên bố đạt toàn bộ tiêu chí nghiệm thu hoặc sẵn sàng public deployment.

Ưu tiên từ17–19/11: hoàn thiện gói B2 với migration, quyền, Auth/Storage, transaction/concurrency, bảo toàn V1 và rollback; tiếp tục hồi quy local, hoàn thiện báo cáo/slide/bài nói và diễn tập10–15phút. Còn hai ngày tới mục tiêu19/11, tích hợp live phụ thuộc quyền B2, tài khoản/khả năng hạ tầng và kết quả kiểm chứng; hosting phụ thuộc B3, OpenAI thật phụ thuộc B4. Chưa đủ căn cứ cam kết hoàn thành toàn bộ live trước19/11. Tài liệu và demo local có thể tiếp tục không chờ các quyền đó, nhưng chưa là sản phẩm nộp cuối khi thiếu thông tin hành chính và quy định giảng viên. Không tự gia hạn hoặc bỏ tiêu chí.

## Tài liệu tham khảo

### Bổ sung phạm vi M2 và bằng chứng local ngày 16/11

Owner đã duyệt thư viện bài viết và CMS cơ bản trong phạm vi local/mock. M2 mở rộng content-cms/public-site/project-evidence, giữ nguyên bảy module và 75 tiêu chí ban đầu; bộ 20 tiêu chí bổ sung được tách tại [acceptance M2](../acceptance-m2.md). Bài viết có chủ đề, tìm kiếm, trang chi tiết, bài liên quan và nguồn tham khảo; chỉ bản đã công bố hợp lệ hiển thị công khai. Tin xưởng giả lập không được mô tả như sự kiện thật, bài viết không được đưa vào nguồn tư vấn dịch vụ của chatbot.

Mô hình SQL local đã có kiểm thử thực thi trên PostgreSQL nhúng: rollback, ràng buộc, bản công bố, snapshot và idempotency. Đây chưa phải tích hợp Supabase, kiểm chứng quyền runtime, Auth/Storage hoặc concurrency nhiều connection. Kết quả lệnh và giới hạn hiện hành tại [checkpoint 16/11](../evidence/m2-core-2026-11-16.md); không dùng số liệu checkpoint cũ thay cho revision mới.

Nguồn quyết định dự án: [intent](../intent.md), [specs](../specs/README.md), [ADR](../decisions/0001-architecture.md), [plan](../../tasks/plan.md), [inventory](../infrastructure/supabase-inventory.md). Đây là tài liệu nội bộ, không phải nguồn độc lập về hoạt động kinh doanh.

Nguồn kỹ thuật chính thức đã dùng trong thiết kế; cần gắn ngày truy cập và chi tiết phiên bản khi chốt báo cáo:

1. Next.js — https://nextjs.org/docs/app
2. Supabase Auth sessions — https://supabase.com/docs/guides/auth/sessions
3. Supabase PostgreSQL connections — https://supabase.com/docs/guides/database/connecting-to-postgres
4. Supabase Storage — https://supabase.com/docs/guides/storage/buckets/fundamentals
5. WCAG 2.2 — https://www.w3.org/TR/WCAG22/
6. OWASP Session Management — https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html

Tài liệu tham khảo VKU trên mạng không chứng minh đây là mẫu học phần chính thức. Thông tin hành chính và yêu cầu giảng viên vẫn chờ xác nhận.

### Bằng chứng kỹ thuật bổ sung 17/11

Hồi quy local157unit/22files đạt cùng lint/typecheck; năm ca concurrency trên PostgreSQL17.12 portable với ba backend độc lập đạt. Đã phát hiện và sửa lỗi snapshot READ COMMITTED khi submit chờ publication mới: khóa identity trước, đọc revision ở statement sau để yêu cầu khách kiểm tra lại đúng phiên bản. Có model migration ledger/containment và provider Auth/Storage adapter được kiểm thử giả lập; chưa ghép thành hệ thống Supabase live. Xem [evidence](../evidence/b2-adapters-native-2026-11-17.md). Chưa có bằng chứng mới về hosting, API trả phí, runtime ACL/Auth/Storage thật hoặc toàn bộ ma trận concurrency; không thay số liệu E2E baseline bằng tổng unit hiện tại.

## Cập nhật local tiếp theo — 17/11/2026

Sau sửa quyền khi hết phiên và refresh lease mơ hồ, đã chạy lại 7 operation, 5 session và 4 media case trên PostgreSQL17.12 với các kết nối/role runtime local. DAL, session AEAD và streaming/finalize hiện là adapter riêng, routes vẫn mock. Fresh B1 thất bại XX000 tại kết nối nên chưa có attestation quyền target mới. Xem [evidence và giới hạn](../evidence/b2-operations-session-media-2026-11-17.md); không dùng tổng test để tuyên bố đủ75AC hoặc live hoàn tất.

Lượt18/11: lint/typecheck và **262/262 unit,40files** đạt; runner E2E build cô lập và **40/40 ca** đạt qua hai server fixture độc lập. Có thêm integration real DAL/Auth service với SQL trên PGlite và native migration/recovery bằng provisioner không superuser. Không suy bằng chứng này thành Supabase Auth/Storage hoặc route persistence live. Còn một ngày tới19/11, chưa có gia hạn; khả năng hoàn tất live phụ thuộc khôi phục B1, quyền B2, target compatibility và các canary tương ứng.
# Cập nhật bằng chứng B1 — 18/11/2026

Sau khi Owner Resume database, kiểm kê B1 bằng cấu hình hiện có đã thành công, thay thế blocker kết nối XX000 trong checkpoint trước. Đã xác minh transaction chỉ đọc, target cấu hình, metadata V1/V2 và quyền cấp bảng/cột; chưa ghi Supabase hoặc kiểm thử provider Auth/Storage. [Receipt, phạm vi và giới hạn](../evidence/b1-resume-2026-11-18.md). Candidate B2 vẫn BLOCKED; không coi metadata inventory là nghiệm thu tích hợp live.

# Cập nhật runtime và bằng chứng — 18/11/2026

Đã nối các route CMS, liên hệ, Auth, Storage và M2 với profile Supabase opt-in; default vẫn mock, chưa có quyền ghi live. Đợt mới đạt293unit,40E2E/build cô lập,lint/typecheck; native candidate non-superuser gồm hai race bài viết qua các LOGIN connection riêng. Storage recovery gỡ policy V2 trước khi revoke helper để bảo toàn policy V1. [Bằng chứng và giới hạn](../evidence/b2-runtime-integration-2026-11-18.md), [binding/quyền còn thiếu](../infrastructure/b2-runtime-handoff.md). Không dùng kết quả local để tuyên bố đã nghiệm thu Supabase/Auth/Storage thật.
