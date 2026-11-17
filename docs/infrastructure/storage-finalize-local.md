# Storage stream và finalize local — 17/11/2026

**Nền tảng local với provider/connection được inject; chưa nối runtime hoặc Supabase.** Không tạo bucket, upload thật, thay quyền/account/schema live hoặc dùng `.env.local`. Không thay75 tiêu chí gốc/20 tiêu chí M2. Các tệp mới chỉ chuẩn bị boundary; ứng dụng hiện hành vẫn dùng adapter local hiện có.

## Hợp đồng và ranh giới tin cậy

`src/lib/storage-stream.ts` nhận asset UUID và bucket cấu hình server. Object key chỉ được tạo theo `v2/<uuid>.webp`; không nhận URL từ client. Callback `authorize(id)` phải kiểm tra phiên admin hoặc public eligibility hiện tại trước I/O. `StorageObjectReader` là boundary server tin cậy, nhận object identity và AbortSignal, trả identity gắn đúng response. Adapter HTTP tương lai phải dùng project endpoint đã kiểm chứng, xác thực server, chặn redirects và không cho caller chọn host/path bất kỳ. Việc callback tự khai cùng identity không chứng minh nguồn remote thật.

Response chỉ chấp nhận200, `image/webp`, không redirected, có body; từ chối Content-Length sai/quá giới hạn. Đọc **số byte thực tối đa2MiB**, cả khi không có Content-Length hoặc header khai nhỏ. Kiểm tra chữ ký RIFF/WEBP đầu stream; đây chỉ là guard phân phối, không thay decode/normalize ảnh. Stream có backpressure, giới hạn15giây, abort/cancel khi overflow/lỗi/consumer ngắt. Response chỉ lấy header mới: `image/webp`, `private, no-store`, `nosniff`, CSP sandbox; không chuyển token, cookie hoặc cache policy từ provider.

Nếu overflow/truncation xuất hiện sau khi đã gửi header, body stream báo lỗi; không thể đổi lại HTTP status đã gửi thành413. Client phải coi tải ảnh thất bại và dùng fallback, không coi body chưa hoàn chỉnh là thành công. No-store không thu hồi byte đã gửi trong request được phép trước khi admin ẩn nội dung; request tiếp theo phải kiểm tra eligibility lại.

## Verify ngoài transaction, finalize bên trong transaction

`src/lib/media-finalize.ts` tách hai bước:

1. `verifyMediaUpload` chụp giá trị đầu vào/copy source bytes trước await, chạy normalization hiện có, đọc object qua bounded stream và so sánh kích thước thực/SHA-256 với WebP vừa tạo. Object identity phải khớp. Receipt được đóng băng, chỉ giữ asset ID bên ngoài; dữ kiện riêng nằm trong WeakMap nên JSON clone/type assertion không tạo được receipt hợp lệ. Không giữ transaction trong lúc xử lý ảnh hoặc gọi Storage. Receipt có hạn5phút và không phải dữ liệu để trả về browser hay lưu thành transcript.
2. `finalizePostgresMedia` nhận **leased TransactionClient riêng**, BEGIN/timeouts, gọi `authorizeInTransaction` trong transaction, khóa metadata FOR UPDATE, kiểm tra owner/bucket/key/mime/state/version/upload expiry. Callback authorization được gọi lại ngay trước UPDATE. UPDATE CAS `initiated → ready` ghi metadata và digest trong cùng transaction; COMMIT thành công mới báo ready. Receipt không cấp quyền DB.

Callback authorization phải dùng cùng connection để kiểm tra server session/admin epoch/expiry/revocation và khóa authority theo hợp đồng chung; không tin admin ID từ request JSON, không HTTP refresh/provider I/O trong transaction. Test hiện tại inject callback kiểm tra admin local; **không chứng minh Supabase session/Auth hoặc callback durable thực đã được nối vào boundary này**.

Lỗi trước commit được rollback. COMMIT mất phản hồi hoặc rollback thất bại trả `MEDIA_OUTCOME_UNKNOWN`; không tự retry, overwrite hay delete object. Cần đọc trạng thái/digest để đối chiếu bằng operation có quyền trước quyết định tiếp theo. Failed/initiated metadata và object mồ côi không được tự xóa; cleanup phải có chính sách và quyền riêng phù hợp.

### Hợp đồng quyền SQL chưa nối runtime

Helper TypeScript hiện chạy câu SQL trực tiếp trên connection được inject trong test, **không dùng được như một operation đã cấp quyền cho `v2_adminruntime` chỉ có EXECUTE**. Không cấp SELECT/UPDATE bảng rộng cho runtime để vượt gate này. Operation SQL tương lai phải ràng buộc token phiên đã xác minh với admin, nhận asset ID/version và dữ kiện receipt từ server tin cậy, khóa/kiểm tra phiên ngay trong transaction; không tin `admin_id` hoặc metadata chuẩn hóa từ HTTP client.

Quyền nền cần cho authority nội bộ thực thi operation: SELECT/khóa hàng `v2.media_assets`; UPDATE đúng các cột `state`, `source_bytes`, `source_width`, `source_height`, `normalized_bytes`, `normalized_width`, `normalized_height`, `normalized_sha256`, `validated_at`, `version`; quyền kiểm tra/khóa session/admin theo authority contract chung. Public eligibility cần SELECT metadata/content identity/current publication qua operation đọc có projection giới hạn, không cấp quyền đọc session hoặc toàn bộ bản nháp. Giới hạn của helper raw SQL vẫn giữ nguyên; lát cắt operation-only được triển khai và kiểm thử local trong phần bổ sung bên dưới, chưa chứng minh role/quyền trên project thật.

Object cần write-once key, upload với `upsert:false` và quyền không overwrite. Receipt bất biến trong tiến trình **không chứng minh object remote bất biến**. Quyền provider, khả năng thay thế object giữa verify/finalize/read, version/checksum metadata của provider và reconciliation sau restart vẫn cần thiết kế/kiểm chứng B2. Không có transaction phân tán nguyên tử giữa Storage và PostgreSQL.

## Public eligibility SQL

`isPostgresMediaPublic` chỉ cho ảnh `ready` được publication revision hiện tại của dịch vụ/công trình công bố, chưa trash tham chiếu. Draft, hidden, trash và revision lịch sử không đủ quyền public. Đây là truy vấn service/project trên schema dự thảo; M2 article SQL chưa có ở boundary này, cần model/grant/eligibility được review trước nối M2 live. Không mở public bucket hoặc signed URL dài hạn để bỏ qua gate này.

## Kiểm chứng local

Đã ghi RED khi hai module chưa tồn tại rồi triển khai GREEN; kiểm tra bằng stream Web thực và PGlite/schema draft disposable. Lệnh tập trung:

```text
npm.cmd test -- tests/unit/storage-stream.test.ts tests/unit/media-finalize.test.ts
```

Ca bao gồm: kiểm tra quyền trước fetch, từ chối URL/identity/type/declared-size sai, real-byte overflow có/không header, exact limit, cancel và upstream failure, private headers không chuyển cookie, source/normalized hash mismatch, forged receipt, metadata input bị sửa lúc await, stale version/owner/expiry, reauth thất bại, rollback sau UPDATE, COMMIT đã thành công nhưng mất phản hồi và public eligibility sau hide/trash.

Kết quả lát cắt nền đầu tiên ngày17/11: **18/18 test đạt trên2 file**, scoped ESLint bốn file TypeScript mới đạt, `npm.cmd run typecheck` toàn repo đạt tại thời điểm kiểm tra. Kết quả operation-only mới hơn được ghi ở phần bổ sung dưới đây. Main ghi revision/kết quả tích hợp cuối; các thay đổi đồng thời hoặc sau đó cần kiểm tra lại khi liên quan. Test PGlite này không dùng hai PostgreSQL session độc lập và không chứng minh concurrency live. Không dùng kết quả tập trung thay build, lint toàn repo hoặc E2E.

## Bổ sung: operation-only với quyền SQL local

`supabase/drafts/v2-media-operations.sql` là artifact mới có `BEGIN…ROLLBACK`, chỉ kiểm thử bản sao disposable. Phụ thuộc base schema và `v2-authority-contract.sql`; đã kiểm tra có thể ghép thêm content operations. Không tự chạy hoặc coi là migration live được duyệt.

- `media_storage_config`: bảng singleton cấu hình bucket do provisioning quản lý, `enabled` mặc địnhfalse; artifact **không seed row/bucket bật sẵn**. Runtime và operation owner không được sửa config; operation owner chỉ đọc qua RLS. Quyền provisioning thực trên target phải được xác minh riêng; không suy schema owner có thể bỏ FORCE RLS hoặc tự nâng quyền.
- `v2.init_media(bytea,bytea,text)`: admin runtime chỉ có EXECUTE. Token/CSRF digest được kiểm tra qua `require_admin` trong transaction; bucket lấy từ config đã bật, ID do server DB tạo, object key cố định, reservation15phút, mặc địnhinitiated/version1. Trả `{id,bucket,objectKey,version,uploadExpiresAt}`; không tạo object Storage thật.
- `v2.finalize_media(bytea,bytea,jsonb)`: admin runtime chỉ có EXECUTE. Facts có đúng12field, kiểm tra kiểu/giới hạn/digest/identity, owner/bucket/mime/version/expiry; khóa metadata, kiểm tra lại session bằng thời gian thực sau lock wait, rồi CAS ready và metadata nguyên tử. Không grant runtime CRUD. Operation owner nhận quyền nền được giới hạn cột; FORCE RLS vẫn bật. SQL chỉ tin facts từ server có quyền, không tự kiểm chứng remote bytes.
- `v2.media_is_public(uuid)`: public runtime chỉ có EXECUTE và chỉ nhận boolean. Kiểm tra config bật đúng bucket, assetready, current service/project publication chưa ẩn/trash. Không cấp admin/session/anon/authenticated/service_role quyền gọi function này qua draft. M2 article eligibility vẫn là gate riêng.
- `finalizeMediaOperation(client,receipt,tokenDigest,csrfDigest)`: chỉ nhận receipt WeakMap hợp lệ, tự dựng facts phía server. Gọi đúng một `SELECT v2.finalize_media(...)`; không BEGIN bên ngoài, không retry/delete. Validate response đúng ID và version; response sai hoặc mất kết nối được báo outcomeunknown vì operation có thể đã commit. Hết phiên/conflict/disabled được ánh xạ lỗi có giới hạn, không in SQL/provider details.

Base schema vẫn **13 bảng**; artifact media thêm riêng1 bảng config. Content operations thêm riêng1 static allowlist; khi ghép cả hai là15 bảng trong mô hình hiện tại, không sửa lại assertion13 của base hoặc gộp M2 vào nó.

Lần RED xác nhận thiếu file operation; sau triển khai, lệnh tập trung cả3file media/stream/operations đạt **27/27 test**. Test mới chứng minh quyền operation-only, config bị khóa/disabled, digest/CSRF, inactive/revoked admin, shape/size/identity/expiry, CAS, kết quả COMMIT bị mất phản hồi, response không hợp lệ, projection boolean và sentinel V1 giả không đổi. Đã kiểm tra composition với content operation draft. Chưa chứng minh lockwait/reauth giữa hai connection bằng PGlite; cần native PostgreSQL race và quyền/provider Supabase thật riêng.

### Kết quả tích hợp do main cung cấp sau lát cắt

Ngày17/11 main đã báo chạy unit tổng **216 test đạt** trước một ca DAL receipt bổ sung tiếp theo; đây là snapshot được main cung cấp, không phải lần chạy lại của người viết tài liệu và không tự chứng nhận source sau đó. Main cũng thực thi [native-media.test.ts](../../tests/integration/native-media.test.ts) và báo **4/4 đạt** trên PostgreSQL loopback disposable: publish chờ finalize chỉ thấy objectready sau commit; hide chặn new eligibility request/restore vẫn riêng; unready không được publish; deadlock thật khiến một transaction bị hủy, rollback xong các connection tiếp tục dùng được. Đã đối chiếu source4ca và guard cluster/database/role, không đọc file mật khẩu hoặc tự chạy lại suite có provisioning.

Các ca native đóng phần kiểm chứng local tương ứng của C12/C13; không thay Storage provider/ACL/object immutability, session hết hạn trong media lockwait hoặc Supabase/V1 thật. Kết quả B1 kết nối target bị lỗi trước metadata do main thông báo cũng không chứng minh quyền live đạt hoặc cho phép nâng quyền.

Cross-review session ngày17/11 phát hiện một gate cần xử lý trước live: nếu provider refresh không rõ kết quả và bước revoke ở DB thất bại, lease có thể hết hạn nhưng phiên chưa revoke. Tại thời điểm review, `lockedSession`/`verifyDurableSession` và common SQL `require_admin` chưa từ chối trực tiếp lease hết hạn; cần kiểm thử đường verify/business operation không gọi claim lại và sửa fail-closed. Đây là phân tích source đã chuyển main, chưa nhận là test tái hiện hoặc đã sửa. Media finalize phụ thuộc common session authority đó; không coi native4ca trên là chứng minh đầy đủ fail-closed của phiên.

Nguồn chính thức đối chiếu17/11: [Node Web Streams/cancel](https://nodejs.org/api/webstreams.html), [AbortSignal timeout/any](https://nodejs.org/api/globals.html#static-method-abortsignalanysignals), [Supabase standard uploads/upsert](https://supabase.com/docs/guides/storage/uploads/standard-uploads). Trang Node trả tài liệu hiện hành v26; code được kiểm thử trong runtime dự án, không đổi yêu cầu Node24 chỉ vì tài liệu mới hơn. Tài liệu major24 riêng không truy cập được qua công cụ trong lần này; không nhận đã đọc phiên bản đó.
