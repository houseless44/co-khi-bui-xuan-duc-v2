# Authority contract local — 17/11/2026

`supabase/drafts/v2-authority-contract.sql` là **draft có thể rehearsal local, kết thúc ROLLBACK**, chưa phải migration live. Nó phụ thuộc cấu trúc base deny-all đã có, không sửa `v2-isolated-schema.sql`, không đọc environment, tạo credential hoặc truy cập Supabase. Test chỉ commit bản sao chuỗi trong PGlite disposable theo cách suite schema hiện hữu sử dụng.

## Role và quyền thực sự được kiểm thử

| Role                 | Ownership/quyền                                                                                                                                                                                 |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `v2_schema_owner`    | NOLOGIN/NOBYPASSRLS, sở hữu schema, 13 bảng V2 và pure editorial validator; không được runtime kế thừa                                                                                          |
| `v2_operation_owner` | NOLOGIN/NOBYPASSRLS, sở hữu hai definer functions; không thành viên schema owner; chỉ có SELECT projection, binding fields và UPDATE các cột cần row lock                                       |
| `v2_public_runtime`  | USAGE schema, EXECUTE đúng `read_public_content(text)`; không raw table/helper/private access                                                                                                   |
| `v2_admin_runtime`   | USAGE schema; business operations phải được grant riêng sau review; không gọi raw helper trực tiếp                                                                                              |
| `v2_session_runtime` | Base draft: USAGE schema/EXECUTE `require_admin`; sau additive `v2-session-operations.sql`: column-scoped session/counter SQL và encrypted envelope cho trusted broker, vẫn không business CRUD |

Tất cả role được tạo mới NOLOGIN, NOSUPERUSER, NOCREATEDB, NOCREATEROLE, NOINHERIT, NOREPLICATION, NOBYPASSRLS; name collision làm draft fail thay vì adopt role không biết. Không có password, membership, provider account hoặc cấu hình live login. Muốn dùng credential thật cần manifest B2 riêng; NOLOGIN runtime roles ở đây chỉ là authority được kiểm qua session authorization trong engine local.

Table owner và function owner khác nhau. FORCE RLS tiếp tục bật; policy của operation owner cho phép đúng các bảng cần projection/binding. Session envelope và provider subject không được grant cho **operation owner/business runtime** trong base slice. Additive session draft cho **broker riêng** đọc encrypted envelope và provider subject để xác minh/làm mới phiên; đây là quyền có chủ ý, không thể tiếp tục nói mọi runtime đều không SELECT envelope. Encryption keys nằm ngoài DB, không grant hay trả cho business role/browser. UPDATE privilege trên `designated_admin.id` và `server_sessions.token_digest` phục vụ quyền PostgreSQL cần cho `SELECT ... FOR SHARE`; các helper hiện không sửa các cột này. Business runtime không có các privilege đó; broker chỉ được UPDATE `designated_admin.updated_at` cho row-lock privilege, không đổi identity/epoch/active.

Không thay default privileges hoặc grant hiện hữu V1. Public EXECUTE trên từng function mới được revoke trong cùng transaction tạo function, sau đó grant đúng signature. Không dựa vào tên role/prefix làm bằng chứng phân quyền: negative tests chuyển **SESSION AUTHORIZATION** sang runtime không đặc quyền rồi thử đọc bảng/SET ROLE, tránh việc bootstrap superuser dùng SET ROLE vẫn có khả năng chuyển role khác.

## Hợp đồng `v2.require_admin`

```sql
v2.require_admin(p_session_digest bytea, p_csrf_digest bytea DEFAULT NULL) RETURNS uuid
```

VOLATILE SECURITY DEFINER, owner `v2_operation_owner`, search path cố định `pg_catalog`, mọi bảng V2 fully qualified. Kiểm digest 32 byte; khóa designated-admin row trước, rồi server-session row bằng FOR SHARE. Điều kiện gồm admin active, ID/epoch khớp, session chưa revoke và cả idle/absolute expiry sau `clock_timestamp()`. Sai điều kiện trả SQLSTATE `28000` với thông báo chung. Không nhận admin ID/claims/GUC tự khai làm authority; không trả envelope hoặc provider identity.

**Composite session extension:** sau khi thêm lease columns, `v2-session-operations.sql` thay cùng helper bằng `CREATE OR REPLACE` và grant operation owner SELECT đúng hai lease fields. Helper còn từ chối lease đã hết hạn theo wall clock ngay cả khi chưa có request broker reclaim/revoke. Lease đang hoạt động không tự hủy opaque app session; các business operation có thể tiếp tục trong quyền app-session hiện hành, còn việc dùng provider credentials phải theo broker refresh/identity contract. Lease stale là kết quả provider có thể mơ hồ, không được fallback cho qua tới idle/absolute timeout. Chỉ giữ base draft mà không apply session extension là chưa đủ để chạy durable-session runtime.

NULL CSRF chỉ phục vụ đọc đã xác thực. **Mọi mutating operation phải tự từ chối NULL CSRF trước khi gọi helper**, truyền digest CSRF do server tính và thực hiện business SQL trong cùng transaction/connection. Gọi helper standalone rồi chạy mutation ở transaction khác không giữ authorization lock và không phải hợp đồng hợp lệ. SQL digest comparison không thay thế việc server xử lý token/CSRF an toàn, origin checks và HTTP boundary.

SHARE locks tồn tại tới outer transaction COMMIT/ROLLBACK. Logout/epoch writer phải dùng cùng lock order admin → session và cấp khóa xung đột thích hợp. Base helper không triển khai revoke/refresh/limiter; phần SQL/crypto chuẩn bị riêng ở [durable session](durable-session-local.md). Locking và expiry được kiểm ở điểm authorization, không tuyên bố tự reauthorize tại COMMIT; operation có chờ khóa nghiệp vụ cần final recheck theo hợp đồng của operation. Không giữ transaction khi gọi Auth HTTP hoặc xử lý ảnh dài. Native session suite 5/5 đã được main xác nhận cho snapshot trước P1 stale-lease fix; actual-role **live** và native regression của helper thay đổi mới vẫn cần evidence riêng.

## Hợp đồng projection

```sql
v2.read_public_content(p_kind text) RETURNS SETOF jsonb
```

Chỉ chấp nhận `service`/`project`, trả DTO explicit của current publication khi identity Published và chưa trash. Ảnh upload còn cần asset `ready`; static image đã là path được base constraint chấp nhận, còn kiểm tra file/source rights thuộc application gate riêng. DTO không chứa draft, token, object key/bucket, admin hoặc contact. Timestamp UTC có hậu tố Z; thứ tự publishedAt giảm dần rồi ID. Không nguồn bài viết hoặc mở rộng chatbot sang công trình.

Function đọc không cung cấp table access. Dù các business operation sau này có policy RLS rộng hơn cho cùng trusted operation owner, WHERE/explicit projection của function này vẫn là giới hạn output phải giữ. Chính sách schema/role thực trên Supabase phải kiểm lại default/inherited/column grants và exposed schema; test local không xác minh được điều đó.

## Kiểm chứng

Suite `tests/unit/postgres-authority.test.ts` dùng base draft và authority draft riêng, xác minh authority draft nguyên bản rollback không để role lại trước khi commit bản sao test. Test fixture có operation definer nhỏ chỉ để gọi helper trong cùng transaction; đây không phải operation nghiệp vụ công khai của ứng dụng.

Đã quan sát RED khi SQL artifact chưa có, sau đó phát hiện test harness PGlite không đưa session identity về bootstrap khi gọi `RESET SESSION AUTHORIZATION`; sửa harness bằng explicit `SET SESSION AUTHORIZATION postgres` trong finally. Không cấp privilege để làm test xanh.

Các ca kiểm tra owner flags/membership; sáu browser/runtime identities không đọc private/V1 hay chuyển thành operation owner; public projection và hide gate; auth token/CSRF/epoch/revocation; broker malformed/inactive/expired session; function owner/search path và deny PUBLIC EXECUTE. Lệnh focused:

```text
npm.cmd test -- tests/unit/postgres-authority.test.ts
```

Focused run: **1 tệp, 5/5 ca đạt**; test TypeScript đã format và ESLint riêng đạt. Kết quả regression/typecheck tích hợp toàn repo do main/evidence ghi nhận; không suy từ draft thành nghiệm thu live. PGlite một connection không chứng minh race logout/epoch, native Auth/Storage, đầy đủ lifecycle/contact operations, runtime adapter hoặc migration authority. Không có live write, cleanup hoặc quyền B2 từ tài liệu này.

Cập nhật provisioning: owner membership cấp cho CURRENT_USER provisioning trước ALTER OWNER, không cho runtime; CREATE schema tạm cho operation owner chỉ trong transaction và bị revoke cuối draft. Native candidate non-superuser đã PASS apply/replay/containment, phát hiện và sửa việc cấp membership quá muộn. Native session sau stale-lease fix cũng đã chạy lại5/5PASS; các gate Supabase còn mở.
