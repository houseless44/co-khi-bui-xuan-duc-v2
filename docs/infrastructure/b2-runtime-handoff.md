# B2 — runtime và các binding còn thiếu

Ngày18/11/2026. [Bằng chứng local](../evidence/b2-runtime-integration-2026-11-18.md). **Cập nhật:** Owner đã cấp B2 có điều kiện; [thẩm quyền hiện tại](b2-owner-authorization-2026-11-18.md) thay thế các ghi chú lịch sử “chưa cấp B2” bên dưới. CLI đã xác minh đúng project và kết nối provisioning TLS/READ ONLY bằng `postgres` đã thành công; role này chỉ dành cho provisioning, không runtime. Vẫn cần hoàn tất gate provider và phê duyệt đúng manifest/target trước lần ghi đầu tiên. Không kích hoạt profile chỉ vì mã đã có.

## Candidate có thể review

[Manifest máy](b2-candidate-manifest-2026-11-18.json) ghi sáu SQL source, checksum apply/containment và Storage riêng. Target cấu hình `bcfd609e681801d3`, database `postgres`, schema `v2`, B1 sau Resume thành công. SQL receipt không thay xác minh target độc lập.

Tài nguyên dự kiến: hai role owner NOLOGIN (`v2_schema_owner`, `v2_operation_owner`); ba runtime riêng (`v2_public_runtime`, `v2_admin_runtime`, `v2_session_runtime`); các bảng/operation theo sáu nguồn, bao gồm `article_items`, `article_revisions`, `article_slug_claims`; ledger; private bucket `v2-media`; reader binding; hai policy `v2_storage_object_read`/`v2_storage_object_insert`; một admin sản phẩm và một reader hạ tầng riêng. Không import liên hệ/tài khoản/media V1 hoặc dữ liệu mock riêng của Owner.

## Đầu vào thực sự cần Owner cung cấp

1. **Authority provisioning được chỉ định:** cấu hình kết nối riêng trong file/env bị Git bỏ qua, qua kênh an toàn, cùng tên role không bí mật để bind manifest. Hiện chỉ có `contact_writer`, không đủ và không được dùng triển khai V2. Không gửi DSN/password vào chat. Không tự tìm hoặc thử credential khác.
2. **Auth/Storage provisioning:** quyền tạo/link đúng admin Owner chỉ định và tạo reader hạ tầng, bucket private/policy đúng phạm vi. Có thể Owner thực hiện thiết lập Dashboard theo journal đã duyệt để không đưa credential toàn project vào ứng dụng. Reader cần một danh tính Owner kiểm soát; không tự bịa email hoặc dùng admin làm reader. Không đổi shared Auth settings hoặc account V1.
3. **Khi manifest đã chốt:** Owner duyệt đúng artifact/hash/target/binding và cấp B2. Chưa xin phê duyệt placeholder hiện tại. Credential runtime/reader và AEAD/HMAC đi qua env an toàn, không vào manifest/chat/Git.

Email admin Owner chỉ định18/11 đã được ghi nhận, không hỏi lại. Binding SHA-256 `257445edacbc388f6ff0824107a3d2f0c86f9ff0e5de7949dc55231215d8f261`; UUID Auth chỉ có sau link/create được phép.

## Hợp đồng quyền

- Provisioner native đã rehearsal với CREATEROLE + CREATE schema trong database `postgres`, không superuser/BYPASSRLS/CREATEDB. Authority thật phải được kiểm tra riêng; không suy ra role hiển thị trong catalog là quyền được cấp sử dụng.
- Runtime đăng nhập đúng ba role riêng, không CREATEROLE/CREATEDB/REPLICATION/BYPASSRLS/superuser hoặc membership owner. Runtime cần LOGIN/CONNECT và các grant entry point đã định nghĩa; không direct business-table CRUD. Owner roles giữ NOLOGIN. Chưa cấp password hoặc LOGIN cho role live nào.
- Auth/Storage provisioning có authority khác nếu provisioner SQL không sở hữu managed resources. Không tự cấp quyền toàn project cho runtime, không dùng service_role trong public form/proxy.
- Authenticated Storage chỉ được gọi predicate boolean và policy bucket/key V2. Phải kiểm tra chính sách permissive hiện hữu; không sửa V1 để làm test pass.

## Thứ tự thực thi sau approval cụ thể

1. Preflight chỉ đọc bằng authority được Owner cung cấp: target/TLS/current-session role, default ACL/event trigger, collision và baseline V1. Dừng nếu thiếu visibility hoặc target khác.
2. Bind role, sinh lại hash, review manifest cuối. Không dùng checksum placeholder cho binding khác.
3. Sau Owner duyệt manifest cuối: apply core trong transaction; verify ledger/ACL/negative tests; replay đúng checksum. Nếu fail trước COMMIT, rollback cả bundle.
4. Provision/link hai Auth identities và private bucket theo journal được duyệt, kiểm tra không có tài nguyên trùng; bind designated admin/reader/media config. Apply Storage policy bằng authority được phép. Không chỉnh project-wide Auth settings hoặc account V1.
5. Cấu hình ba runtime credential và khóa riêng, không bật AI. Allowlist static media và nhập **fixture nguồn đã duyệt** qua CMS operations, tạo mapping UUID mới cho liên kết bài viết → dịch vụ. Không copy Owner mock rows hoặc giữ ID `service-1` làm UUID. Luồng seed và kết quả từng bước cần journal/reconciliation; không blindly retry create sau unknown commit.
6. Chạy canary synthetic: đăng nhập/restart/refresh/logout/CSRF/limiter; CMS→publication→public/chat→submit/replay→admin; M2 publication/search/related/trash; Storage preview/public/hide/trash/list/sign/upsert denial; concurrency và quyền trực tiếp bị từ chối; so sánh V1 metadata trước/sau. Provider semantics/lost-ACK transport chưa có bằng chứng phải ghi pending nếu chưa chạy.
7. Chỉ tuyên bố live cho phần có receipt. B3/hosting, B4/OpenAI và B5/purge vẫn ngoài manifest.

## Recovery bắt buộc theo thứ tự

Quiesce/drain V2 và kiểm chứng target/ledger/checksum. **Storage containment trước core containment**: gỡ đúng policy V2 đang phụ thuộc helper; không gỡ policy V1. Sau đó chạy core containment theo manifest: revoke quyền/runtime entry point, vô hiệu admin/session/media/AI, giữ rows/revisions/snapshots/ledger/object. Không tự chuyển mock hoặc xóa bucket/account/object. Auth provider cleanup chỉ scope tài khoản/session V2 đã duyệt; không global revoke.

Nếu provider provisioning chỉ thành công một phần, giữ nhật ký ID/receipt và vô hiệu phần V2 đã tạo; chưa có quyền tự xóa tài nguyên. Không tuyên bố SQL rollback cũng rollback HTTP Auth/Storage.

## Runtime configuration

Xem [.env.local.example](../../.env.local.example), mặc định vẫn mock. Supabase profile chỉ được bật **sau** approval và provisioning; có URL database không đủ chứng minh quyền. Cấu hình server-only gồm target/TLS, ba DSN đúng role, contact HMAC có version, Supabase publishable key + admin subject, AEAD keyring + limiter keys tách biệt, bucket và reader subject/email/password. Reader access token được giữ trong memory và cấp lại sau restart, không xuất ra browser/DTO. Credential thiếu/sai hoặc provider/database lỗi → fail closed.

Nguy cơ tiến độ19/11 hiện phụ thuộc quyền và provisioning/provider thực tế. Local runtime và hồi quy đã có bằng chứng; không cam kết hoàn tất live trước khi có các đầu vào và canary. Báo cáo/slide/bài nói tiếp tục phân biệt hai trạng thái.
