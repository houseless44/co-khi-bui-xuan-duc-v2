# Provider boundary local — Auth và private media

Ngày: **17/11/2026**. Phạm vi A, chỉ fake provider trong unit tests. Không tạo SDK client, đọc env, kết nối Auth/Storage, thay tài khoản, upload live hoặc thay route/runtime.

## Đã triển khai

`src/lib/provider-adapters.ts` có `server-only` và structural interfaces tương thích kiểu phương thức của **@supabase/supabase-js 2.119.0** đang cài. Không sử dụng SDK Admin API hoặc service_role. Type assertions trong test kiểm tra SDK thực tế có thể cấp các phương thức boundary, không phải giả lập tên API tùy ý.

- `PasswordAuthAdapter`: một client Auth cô lập và một lần thử đăng nhập cho mỗi instance; xác minh password qua `signInWithPassword`, sau đó gọi **`getUser(accessToken)`** để lấy subject được provider xác minh và so với designated subject do server cung cấp. Không tin `user` từ payload login, decode JWT hay metadata do client gửi. Thiếu token/expiry, subject khác hoặc provider từ chối đều không trả credentials. Error/exception provider không lộ chi tiết.
- Credentials trả về là **material server bí mật**, gồm access/refresh token và expiry; caller tương lai phải mã hóa/lưu phía server, không `JSON.stringify` vào response/browser/session cookie. Boundary không tạo app session và không chứng minh allowlist active/epoch; caller phải đọc designated subject từ nguồn tin cậy và kiểm tra quyền lại trong operation transaction.
- `signOutLocal()` luôn truyền `{ scope: 'local' }`; không gọi mặc định global. Identity bị từ chối sau khi provider cấp session sẽ được cleanup local best effort, không đổi denial thành success nếu cleanup lỗi. Đây là SDK client riêng, không được dùng singleton mutable Auth client giữa hai người hoặc giữa media reader và admin.
- `PrivateMediaAdapter`: bucket do server cấu hình, ID UUID v4 hợp lệ, key cố định `v2/<id>.webp`; không nhận URL/object path từ HTTP. Upload một lần qua `upload(..., { contentType: 'image/webp', cacheControl: '0', upsert: false })`; chỉ chấp nhận receipt đúng key. Download qua SDK authenticated `download`, nhận Blob WebP có giới hạn kích thước; không tạo public/signed URL, không list/delete/upsert hay quản lý bucket. Provider errors thành lỗi generic; adapter không retry kết quả mơ hồ.

**Đây là I/O adapter, không phải security policy hoàn chỉnh.** Caller phải validate/normalize ảnh bằng boundary hiện có trước upload, kiểm tra quyền trước I/O và trước finalize, kiểm tra publication hiện hành trước phát ảnh, chọn authority Storage phù hợp và ghi DB ready sau object thành công. Test dùng bytes giả chỉ kiểm tra I/O contract; không chứng minh decoding ảnh hoặc policy. Giới hạn Blob sau download không thay thế giới hạn streaming transport; timeout, retry configuration của injected SDK/HTTP, object-size preflight và bảo vệ memory là gate tích hợp còn lại.

## Bằng chứng local

Quan sát RED: test file mới không import được module chưa tồn tại. Sau triển khai, `npm test -- tests/unit/provider-adapters.test.ts` đạt **14/14** ngày 17/11. Bao gồm verify token, sai subject, lỗi transport/returned errors, invalid/expired credentials, cleanup failure, scope local, chống dùng chung một instance cho hai login, immutable key/no-upsert, path/URL traversal, size/type, receipt sai và lỗi upload không retry/lộ chi tiết. Mock `server-only` chỉ ở test environment; module production vẫn giữ import boundary.

Chạy typecheck toàn project cùng đợt đầu gặp lỗi ở `tests/unit/migration-rehearsal.test.ts` của lát cắt song song (`statements` chưa khớp `RehearsalManifest`); không hạ check hoặc sửa file thuộc agent khác. Sau khi lát cắt song song cập nhật, chạy lại `npm run typecheck` đạt exit 0. ESLint riêng hai file TypeScript này đạt với `--max-warnings=0` sau sửa mock không dùng tham số. Không lấy kết quả focused tests này để thay bằng chứng regression/full build.

## Các gate chưa đạt

- Chưa persist opaque app session, encrypt provider token hoặc triển khai refresh fencing/lease/shared limiter.
- Chưa có identity media-reader, bucket/private policies hay chứng minh quyền V1 không bị kế thừa rộng; vẫn theo [hợp đồng B2 Auth/Storage](b2-auth-storage.md).
- Chưa có live-mode/runtime/DAL integration hoặc assertion kiểm tra target/API key type của injected client; không thể suy ra client thật dùng đúng credential chỉ từ interface TypeScript.
- Chưa chứng minh SDK transport timeout/stream cap, provider refresh/signout thật, private no-store qua proxy/CDN, upload/finalize recovery hoặc concurrency nhiều DB sessions.
- B2 chưa cấp; B3/B4/B5 vẫn chưa cấp. Không cần credential thật để chạy unit tests này.

## Nguồn chính thức đã đối chiếu

- [Password sign-in](https://supabase.com/docs/reference/javascript/auth-signinwithpassword) — credentials và session response.
- [getUser](https://supabase.com/docs/reference/javascript/auth-getuser) — provider identity verification bằng access token.
- [signOut](https://supabase.com/docs/reference/javascript/auth-signout) — phạm vi local/global và access-token lifetime khác với refresh revocation.
- [Storage upload](https://supabase.com/docs/reference/javascript/storage-from-upload) — body/options/upsert; [private download](https://supabase.com/docs/reference/javascript/storage-from-download) — download qua client được cấp quyền.

Các nguồn giải thích API contract, không xác nhận project Supabase hiện tại tương thích hoặc đủ quyền.
