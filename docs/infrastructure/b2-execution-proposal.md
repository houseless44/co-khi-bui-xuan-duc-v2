# Đề xuất thực hiện B2 — cơ sở xét cấp quyền

**Cập nhật18/11:** yêu cầu Owner mới đưa persistence M2 vào manifest B2. [Runtime/M2 đã tích hợp local](../evidence/b2-runtime-integration-2026-11-18.md), [candidate sáu nguồn có checksum](b2-candidate-manifest-2026-11-18.json), [binding/quyền còn thiếu](b2-runtime-handoff.md). Các mô tả adapter chưa tồn tại hoặc M2 chưa nằm trong phạm vi ở phần lịch sử bên dưới đã được thay thế. Chưa có quyền ghi live.

Ngày lập: 16/11/2026; cập nhật **17/11/2026**. Trạng thái: **đề xuất, chưa được phép ghi Supabase**. Owner đã chấp thuận M2 local/mock, chưa nghiệm thu hệ thống live. Tài liệu này tổng hợp phạm vi và điều kiện cấp B2; không phải migration có thể chạy ngay. Mốc hoàn thành vẫn **19/11/2026**, không tự gia hạn hoặc giảm 75 tiêu chí gốc.

## 1. Những gì đã có và giới hạn bằng chứng

| Thành phần thực tế | Đã có | Chưa chứng minh |
|---|---|---|
| `supabase/drafts/v2-isolated-schema.sql` | 13 bảng V2, khóa/FK/CHECK, dữ liệu editorial, FORCE RLS và deny-all; kết thúc `ROLLBACK` | Không có deployment entry point, operation/grant runtime, policy hoạt động, migration ledger, Auth/Storage provisioning |
| `src/lib/postgres-transactions.ts` | Mô hình publish, hide/trash/restore và submit/replay contact, inject một connection độc quyền; statement timeout 5s, lock timeout 2s, idle-in-transaction timeout 5s | Không tự kết nối, xác thực, gắn session/quyền; chưa có create/save, bảo toàn slug hoàn chỉnh, contact-admin operation hoặc runtime adapter |
| `tests/unit/sql-schema.test.ts` | 5 ca PGlite: DDL rollback, constraint/editorial round-trip, FK, deny browser roles và sentinel V1 local | Không đại diện project live hoặc toàn bộ effective privileges |
| `tests/unit/postgres-transactions.test.ts` | 11 ca PGlite: publish độc lập, stale version, media-ready gate, rollback lỗi giữa chừng, snapshot/replay/revision và lifecycle | Một connection, không chứng minh cạnh tranh nhiều session, process crash hoặc kết quả COMMIT không rõ |
| `src/lib/runtime.ts`, `store.ts`, `session.ts`, `media.ts` | Runtime mock fail-closed; domain/session trong bộ nhớ; ảnh local | Chưa có runtime Supabase/Auth/Storage bền vững, chưa thể chuyển sang live bằng đổi biến môi trường |
| [R01](supabase-inventory.md), 09/11 | Metadata PostgreSQL 17.11; role `contact_writer`; fingerprint rút gọn `bcfd609e681801d3`; V1 contact bảy cột, trạng thái `new` | Chưa có kiểm tra live mới trong đợt này; column grants, Auth, Storage và lịch sử migration thực thi chưa đủ; timeout server từng không khớp yêu cầu client |

Các con số test ở đây mô tả bộ kiểm thử và evidence đã lưu, không tuyên bố đã chạy lại trong tác vụ soạn đề xuất. Xem [readiness](b2-readiness.md) và [checkpoint M2](../evidence/m2-core-2026-11-16.md). Approval sản phẩm, số test xanh và schema namespace không thay thế kiểm chứng live.

SHA-256 của artifact đã đọc, cập nhật transaction model/tests ngày 17/11, phục vụ đối chiếu hiện trạng, **không phải manifest cho phép apply**:

| Tệp | SHA-256 |
|---|---|
| `supabase/drafts/v2-isolated-schema.sql` | `79B2197B52C373E56850B6C075462A703B3B7AD4680AE93BE68BF349A9586BC0` |
| `src/lib/postgres-transactions.ts` | `B1A33C73636911989C45786B260EAB996371063631C9453264A4A21D8A85E39B` |
| `tests/unit/sql-schema.test.ts` | `6BC5791638842ABF6EADA90574BA0A3FF735E8FFB064E0AE1C5B09F4AB0B46D0` |
| `tests/unit/postgres-transactions.test.ts` | `F4A95F25E809B0B127F7E01AD7EE509C62BDD7B82F9B64526D92F6B514941FF1` |

## 2. Phạm vi B2 đề nghị và các ranh giới

Đề nghị một đợt cấp quyền **có điều kiện, theo manifest đã review** cho schema V2 riêng, ưu tiên project hiện hữu theo baseline nếu fresh preflight đạt: cấu trúc, operation/ACL, một admin V2, phiên bền vững, private bucket V2, seed minh họa và kiểm thử canary. Được thực hiện liên tục giữa các pha khi gate đạt; chỉ dừng phần phụ thuộc khi gate không đạt hoặc cần quyền ngoài manifest. Không hỏi lại từng câu lệnh đã nằm trong phạm vi được duyệt. Nếu target khác baseline hoặc ảnh hưởng V1 không thể cô lập, mới trình Owner quyết định thay đổi.

- Không sửa/di chuyển/import `public.contact_requests`, tài khoản, bucket, guard, migration hoặc dữ liệu khách hàng V1.
- Không global grant/default privilege, không thay cấu hình Auth dùng chung, không thêm schema vào Data API chỉ để tránh thiếu quyền. Nếu cần thay các cấu hình này phải trình tác động riêng.
- Không dùng owner/migration credential hoặc `service_role` làm runtime biểu mẫu công khai. Browser không nhận database credential hay provider token.
- B2 không cấp B3 hosting, B4 API trả phí/nạp tiền hoặc B5 xóa tài nguyên/dữ liệu. Chatbot vẫn mock; ngân sách AI không được tự bật.
- M2 được duyệt local/mock. **Chưa suy ra bắt buộc chuyển bài viết lên Supabase trong đợt B2 cốt lõi**. Nếu Owner muốn nghiệm thu M2 live, cần bổ sung article persistence và kiểm thử tương đương vào manifest; không âm thầm để một phần CMS trên memory rồi gọi toàn hệ thống là live.

## 3. Pha 0 — preflight chỉ đọc, chưa ghi

Pha này có thể tiến hành theo B1 bằng authority hợp lệ đã được Owner cung cấp/cấu hình, không tìm hoặc thử credential khác khi thiếu quyền. Tác vụ soạn tài liệu này chưa mở kết nối live.

1. So sánh kín project reference từ cấu hình với target Owner chỉ định, xác minh TLS/CA, database, current/session role và server version. Evidence chỉ ghi fingerprint SHA-256, kết quả khớp và phạm vi; không ghi endpoint, DSN, key hoặc token. Fingerprint R01 chỉ là mốc so sánh cũ, cần Owner attestation target qua kênh quản trị và quan sát mới.
2. Mở `BEGIN READ ONLY`; đặt và **đọc lại** `SET LOCAL statement_timeout`, `lock_timeout`, `idle_in_transaction_session_timeout`; client có timeout/cancel và connection được đóng khi lỗi. Nếu timeout không áp dụng hoặc không thể xác minh thì dừng preflight thay vì chạy survey không giới hạn.
3. Inventory metadata có giới hạn: schema `v2`, object/owner, effective membership, role flags, table/column/sequence/function ACL, default ACL theo creator/schema, event trigger, RLS/policy, search path, exposed schema và thông tin kết nối/pooler. Không đọc contact rows, Auth user records, file contents hoặc chạy business function.
4. Chụp baseline V1 bằng định nghĩa schema/constraint/index/policy/grant/ownership/guard được phép đọc; ghi hash canonical của metadata, không kèm dữ liệu khách. Migration history chỉ đã biết tên bảng không đủ chứng minh lịch sử; nếu cần đọc ledger nghiệp vụ ngoài B1, xin đúng quyền metadata/ledger đó, không tự query hàng tùy ý.
5. Owner xác nhận có thể tạo authority provisioning và runtime tách biệt; provider Auth/bucket cần quyền quản trị nào phải xác minh qua kênh được cấp. Catalog SQL không chứng minh được dashboard ownership, Auth settings hoặc Storage permission.

**Halt:** target không khớp, `v2` đã tồn tại ngoài ledger đã biết, object/role name collision, metadata bị cắt/truncated, thiếu visibility quan trọng, grant thừa, V1 baseline drift hoặc không xác định được authority hợp lệ. Không dùng `IF NOT EXISTS` để chiếm tài nguyên chưa biết; không nâng quyền tự động.

## 4. Pha 1 — hoàn thiện local trước manifest apply

Các đầu ra dưới đây **chưa có đủ**, tiếp tục làm dưới A trước thao tác live tương ứng:

| Đầu ra bắt buộc | Điều kiện đóng gate |
|---|---|
| Migration apply có version, checksum, expected predecessor, target/schema guard và ledger V2 | Local apply một lần thành công; rerun cùng version không chạy lại; checksum drift/unknown predecessor fail; schema hiện có không rõ nguồn fail |
| Recovery script chỉ disable/revoke tài nguyên V2 đã biết | Từ từng trạng thái partial install đều về fail-closed; không xóa rows/object, không chạm V1 |
| Operation CMS đủ lifecycle + slug claim | Cùng contract tests với memory; save độc lập publication; restore Draft; revision đơn điệu; slug của draft và publication được giữ đúng qua hide/trash/restore |
| Repository/DAL runtime + rights manifest | Client độc quyền cho mỗi transaction; quyền tối thiểu; public projection không private fields; mọi admin operation kiểm tra session/epoch trong boundary tin cậy |
| Auth/session adapter + shared limiter/refresh fencing | Provider fake boundary tests, encryption/key version, expiry/logout/restart và race tests; không giữ transaction khi gọi HTTP provider |
| Storage adapter/upload-finalize/public eligibility | Decode/normalize ảnh, size/checksum, immutable keys; signed capability semantics rõ; chưa ready không publish; hide/trash chặn truy xuất mới |
| PostgreSQL nhiều connection độc lập | Chạy ma trận ở mục 7 trên database disposable tương thích major target, lưu observation; PGlite không thay thế |
| Test seed/mapping | UUID mapping rõ từ fixture `service-1`/`project-1`; chỉ nội dung mẫu; quan hệ revision/media/contact đúng, không nhập V1 |

Không biến draft thành migration bằng cách chỉ thay `ROLLBACK` thành `COMMIT`. Bản thay trong test PGlite chỉ nằm trong memory test. Không tạo auto-run hook chạy migration khi khởi động Next.

Manifest cuối phải chứa: commit, đường dẫn và SHA-256 từng migration/recovery/seed, object list, connection authority, tác động Auth/Storage, expected preflight fingerprint, gate report, phạm vi canary, cách disable và người chịu quyền provisioning. Thay bytes sau freeze làm mất hiệu lực approval artifact tương ứng; sửa local được tiếp tục, apply bản mới cần manifest được duyệt.

## 5. Pha 2 — migration và phân quyền live, chỉ sau B2

Trình tự dự kiến: baseline/preflight → provisioning identity được duyệt → schema/ledger deny-all trong transaction → operation/ACL → verify actual role → Auth/session → private Storage → synthetic seed → canary → mở runtime có điều kiện. Không public-enable khi cài dở. Không chạy migration V1 hoặc dùng CLI reset/push toàn bộ project.

**Quyền:** ưu tiên server gọi operation được allowlist; role runtime không owner, superuser, BYPASSRLS hoặc khả năng DDL/role switching ngoài phạm vi. Tên role là hạ tầng, không thêm phân quyền sản phẩm. Manifest phải ghi từng `USAGE`/`EXECUTE`/quyền cần thiết theo object/signature; cấm `GRANT ALL` hoặc schema-wide CRUD để chạy nhanh.

| Boundary | Được phép | Bị cấm |
|---|---|---|
| Public read | Projection publication còn hợp lệ của service/work, media eligibility | Draft, session/provider secrets, contacts, lịch sử private |
| Public submit/replay | Operation validation + snapshot + idempotency, trả receipt tối thiểu | SELECT bảng contact/idempotency, tự chọn snapshot, sửa contact/status/CMS |
| Admin CMS/contact | Operation bound với session/admin active/epoch; mutate có CSRF + expected version | Tin admin ID/GUC do client tự khai, sửa bảng tùy ý, sửa nội dung contact đã gửi |
| Session/limiter | Operation hash-token và counter/refresh theo đúng trách nhiệm server | Browser/table read, plaintext credential hoặc quyền owner |
| Provisioning | Chỉ manifest đã duyệt, tách khỏi process runtime | Lưu credential vào app runtime, V1 DDL, global grant |

Lựa chọn operation `SECURITY DEFINER` hay cơ chế quyền khác phải được review và kiểm thử trước manifest, không coi đã triển khai. Nếu dùng definer: owner chuyên trách không login/no BYPASSRLS, policy tối thiểu tương ứng, fixed trusted `search_path`, fully-qualified names, thu hồi EXECUTE mặc định từ PUBLIC trong cùng transaction tạo function và chỉ cấp đúng signature. Không nhận arbitrary SQL hoặc authority từ caller; phải có identity/session binding server đáng tin cậy. Caller-supplied GUC hoặc direct PostgreSQL role không tự trở thành `auth.uid()`. FORCE RLS không khống chế superuser/BYPASSRLS; ownership/DDL authority vẫn là ranh giới phải bảo vệ. [PostgreSQL RLS](https://www.postgresql.org/docs/17/ddl-rowsecurity.html), [CREATE FUNCTION](https://www.postgresql.org/docs/17/sql-createfunction.html).

Sau mỗi phase kiểm tra effective role memberships, table/column/function privileges, default ACL mới, deny tests và V1 baseline. Không sửa global default privileges để khắc phục một grant thừa; điều chỉnh V2-scoped creator/object ACL trong manifest.

## 6. Auth và Storage

**Auth:** Owner chỉ định một subject V2 qua kênh riêng; tạo mới hoặc liên kết đúng account nếu được cấp. Không sửa account V1, không public signup trong ứng dụng, không đổi project-wide signup/session config. Nếu shared Auth không thể đáp ứng mà không tác động V1 thì dừng phần phụ thuộc và trình phương án; không lặng lẽ nới yêu cầu.

Provider xác minh server-side, match designated-admin active/epoch rồi cấp app cookie opaque. Chỉ lưu hash app token, envelope AEAD của provider credentials và CSRF material, versioned keys nằm ngoài database/source/evidence. Idle 30 phút, absolute 8 giờ và 10 lần/15 phút là thông số khởi điểm đã duyệt, cần thử với provider thực. Shared limiter unavailable → từ chối login; provider failure → admin fail-closed, form công khai độc lập tiếp tục nếu persistence an toàn.

Refresh có lease/generation/fencing bền vững: không giữ transaction mở qua HTTP; kết quả cũ không ghi đè token mới hoặc hồi sinh session logout. Test reuse/rotation/timeout/restart và provider revocation. Logout V2 không tự dùng global revoke gây ảnh hưởng V1. Recovery/khóa mất thì deny, không fallback plaintext; cơ chế owner reset chỉ account V2 cần quyền đã duyệt. Supabase có session/refresh lifecycle riêng, cần đối chiếu chứ không đồng nhất với app-cookie expiry. [Supabase sessions](https://supabase.com/docs/guides/auth/sessions).

**Storage:** bucket mới private, key mới bất biến `v2/<uuid>.webp`, không upsert/overwrite. Scope Storage policy trên bucket/key V2 và subject hợp lệ; không sửa policy hiện hữu V1 hoặc cấp runtime quyền toàn Storage. Nếu một phương án cần service credential quyền rộng để đọc private object, không coi là mặc nhiên được baseline cho phép: phải chứng minh isolation hoặc chọn phương án hẹp trước manifest.

Giữ giới hạn ảnh đã duyệt: JPEG/PNG/WebP ≤2MiB, tối đa 8192px mỗi chiều và 20MP, normalize metadata-free WebP ≤1800px, checksum; public-read chỉ khi asset ready và được current publication hợp lệ tham chiếu. Reauthorize finalize; expiry/logout không tự thu hồi signed upload capability đã phát, nên finalize còn phải kiểm quyền/session. Không phát signed download URL lâu hạn bỏ qua hide/trash; public gateway no-store kiểm eligibility mỗi request, draft-preview kiểm app session. Không tuyên bố thu hồi bytes đã tải. Upload/finalize bất định để asset ineligible, không tự xóa object vì chưa có B5. [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control).

## 7. Transaction và ma trận concurrency

Cập nhật17/11: đã có lease/role guard (`postgres-runtime.ts`), Auth/Storage I/O boundary (`provider-adapters.ts`) và migration ledger/containment rehearsal (`migration-rehearsal.ts`) với unit tests. Chưa wired runtime, chưa có durable session/refresh fencing hoặc exact app migration/ACL. Đã chạy native PG17.12, ba backend độc lập: **C01/C04/C05-hide/C06/C07 PASS**. Các phần khác của ma trận vẫn pending. [Evidence mới](../evidence/b2-adapters-native-2026-11-17.md) thay thế phát biểu “tất cả pending” ở mô tả lịch sử bên dưới, không nâng kết quả disposable-owner thành bằng chứng quyền live.

Quy tắc: một transaction dùng cùng một connection thuê độc quyền, mọi truy vấn parameterized; không transaction quanh HTTP/Auth/Storage. Save/publish/hide/trash/restore cùng khóa identity theo thứ tự thống nhất. Publish khóa identity, kiểm version, validate draft/media và quyền slug, insert immutable revision và đổi pointer/version nguyên tử. Submit claim key bằng unique constraint, khóa claim, kiểm canonical fingerprint, rồi khóa service cùng quy ước để snapshot revision do server chọn. Replay trả receipt đã commit trước khi xét service hiện tại. Không auto retry một COMMIT mất phản hồi; reconcile operation/version/key đã có trước khi quyết định retry.

Theo [PostgreSQL Read Committed](https://www.postgresql.org/docs/17/transaction-iso.html), statement sau có snapshot mới; mô hình contact hiện dùng INSERT ON CONFLICT rồi SELECT FOR UPDATE riêng để quan sát winner. Đây là cơ sở thiết kế, chưa phải evidence race thực.

Mỗi ca dưới cần **ít nhất hai connection/session DB độc lập**, barrier có điều khiển, synthetic IDs và giới hạn thời gian. Không dùng `Promise.all` trên một client làm bằng chứng. Với mỗi ca lưu: engine/version, role, mã scenario, lịch A/B, lock wait đo được, outcome/SQLSTATE đã sanitize, invariant sau commit, target fingerprint và commit/test hash. Không ghi query bindings chứa PII/token. Đã có bằng chứng local cho C01/C04/C05-hide/C06/C07; những ca/phần còn lại vẫn pending multi-session.

| Ca | Lịch cạnh tranh / lỗi | Kết quả bắt buộc |
|---|---|---|
| C01 | Hai publish cùng expected version | Một commit, một conflict; đúng một revision mới, không lost update |
| C02 | Save đối đầu publish | Publication chứa đúng draft đã khóa; stale writer conflict, không bản nửa cũ/nửa mới |
| C03 | Hai content tranh cùng slug; publication cũ giữ slug | Một owner; không cướp slug của active/retained publication; rollback trả claim nguyên trạng |
| C04 | Submit đối đầu publish service revision mới | Snapshot đúng revision tại điểm serialize hoặc SERVICE_CHANGED + recheck; không âm thầm đổi service |
| C05 | Submit đối đầu hide/trash | Submit commit trước lifecycle hoặc bị từ chối sau lifecycle; không snapshot của dịch vụ không hợp lệ tại điểm quyết định |
| C06 | Hai submit cùng key/payload | Một request/claim, cả hai cùng receipt; nếu timeout thì replay, không request thứ hai |
| C07 | Cùng key/payload khác; loser transaction rollback | Conflict, winner giữ nguyên; loser không để orphan key/request |
| C08 | Mất connection trước commit / mất ACK sau commit | Trước commit không partial rows; sau commit reconcile cùng key/version, không blindly retry publish |
| C09 | Hai admin status updates | Expected-version conflict; customer fields/snapshot không đổi |
| C10 | Refresh song song / logout thắng refresh / session expiry khi mutate | Một generation hợp lệ; không hồi sinh quyền; mutate sau revoke/expiry bị từ chối |
| C11 | Shared login-counter ở hai worker/restart | Atomic attempt reservation; không vượt cửa sổ do lost update hoặc restart |
| C12 | Publish đối đầu asset finalize; hide đối đầu media GET | Chỉ ready được publish; new media request sau hide bị chặn; object không overwrite |
| C13 | Deadlock/lock timeout và connection reuse | Transaction rollback hoàn chỉnh; client lỗi bị dispose/clean; không trạng thái quyền/session rò giữa request |

Budget concurrency (reserve/settle/restart/unknown usage) vẫn là gate trước B4; không gọi OpenAI trong test B2. Những scenario operation chưa có phải được thực hiện local trước, không đưa vào canary như thể đã sẵn sàng.

## 8. Canary, bảo toàn V1 và rollback

Canary chỉ sau manifest apply/ACL/Auth/Storage đạt: admin V2 → draft service → publish → public/chat mock đọc nguồn đúng → khách mẫu kiểm/sửa form và chủ động gửi → admin xem/filter/update năm trạng thái → edit/hide/trash/restore → snapshot và replay vẫn đúng. Thử unauthenticated/direct API, wrong role, CSRF, expired session, draft/media private và URL cũ. Dữ liệu là synthetic; giữ record IDs nội bộ để đối chiếu, report chỉ receipt/kết quả tổng hợp, không dùng contact V1 thật.

Trước và sau từng pha so sánh metadata V1 với baseline. Khác biệt ngoài allowlist → **dừng mở traffic V2**, ghi evidence sanitized, không tự sửa V1. Metadata hash và sentinel local không chứng minh mọi row V1 nguyên vẹn; vì vậy script phải không có DML target V1 và kiểm scope statement trước apply. V1 write smoke test không được tự chạy bằng khách thật hoặc ghi dữ liệu ngoài approval. Nếu cần test row-level V1 riêng, đề nghị đúng quyền/scenario riêng; không làm dưới B1.

Recovery cần đủ cho ba thời điểm:

1. **Chưa commit migration:** rollback transaction, xác minh ledger/object không partial và V1 metadata không đổi. Auth/Storage HTTP không nằm cùng transaction PostgreSQL, cần journal thao tác và trạng thái riêng.
2. **Đã commit, chưa mở runtime/canary lỗi:** giữ guard live đóng; revoke đúng EXECUTE/USAGE của V2 runtime đã cấp, vô hiệu V2 admin/session nếu được recovery manifest cho phép; giữ schema, ledger, rows, bucket và objects để điều tra. Không drop/reset project hoặc tác động shared provider session V1.
3. **Đã nhận dữ liệu:** chặn entry point/mutation V2 trước, vô hiệu app sessions/epoch theo manifest, giữ contact/snapshot/idempotency/media/revisions và ledger. Trả chế độ unavailable có chỉ dẫn, không silently đổi sang memory mock làm người dùng tưởng dữ liệu bền vững. Không giảm/reset budget hoặc đánh mất uncertain attempt. Chỉ mở lại sau kiểm chứng/reconciliation.

Không `DROP ... CASCADE`, hard delete, purge canary/object, thu hồi role dùng chung, restore đè shared database hoặc xóa migration history. B5 chưa cấp; dữ liệu test cũng không tự cleanup. Backups/restore toàn project cần quyền và tác động V1 riêng; không dùng làm rollback mặc định. Nếu sau này restore backup, phải thu hồi session/đối chiếu budget trước mở lại, không coi snapshot cũ còn đúng quyền/chi phí.

## 9. Những gì thực sự cần Owner quyết định/cung cấp

| Mục cần Owner | Yêu cầu cụ thể, không gửi secrets trong chat | Có thể tiếp tục local khi chờ |
|---|---|---|
| Target gắn với quyền B2 | Gắn approval với fingerprint project hiện hữu và schema V2 cô lập sau preflight; chỉ trình lựa chọn target khác nếu preflight không đạt hoặc Owner muốn đổi | Có |
| Quyền B2 theo manifest | Cho phép đúng migration/role-operation grants, một admin V2, private bucket/policy V2, synthetic seed/canary và recovery disable/revoke; không kèm B3–B5 | Có; chưa apply khi manifest/gate thiếu |
| Provisioning / runtime access | Owner tự chạy artifact đã review hoặc cấp quyền tạm hợp lệ qua kênh riêng; runtime credential riêng không owner/no BYPASSRLS. `contact_writer` V1 không đủ và không được tự nâng | Có |
| Admin / recovery | Chỉ định account/subject V2 và kênh khôi phục; tạo hoặc liên kết account nào phải rõ; không cung cấp password/token trong evidence | Có, provider mock vẫn riêng |
| Quyền quản trị Auth/Storage | Authority có thể tạo scoped bucket/policy/account mà không sửa V1; phương án reader cần cho phép tạo/link một identity máy riêng, không phải admin sản phẩm, chỉ sau negative tests V1 và gate quyền đạt. Nếu không thể cô lập, trình phương án khác trước | Có |
| M2 live | Chỉ cần quyết định nếu muốn nghiệm thu cả bài viết bằng persistence thật trong đợt này; local/mock đã được chấp thuận giữ nguyên | Có, không ngầm đổi yêu cầu |

Không hỏi lại stack, phiên opaque server, private media, snapshot/recheck, năm trạng thái, hạn hoặc ngân sách đã chốt. Cơ chế rights cụ thể, migration file và timeout phù hợp môi trường là công việc kỹ thuật cần hoàn thiện/kiểm chứng; không đẩy từng chi tiết nhỏ thành quyết định Owner. B2 approval không xác nhận những file chưa tồn tại hoặc cấp quyền ghi bất kỳ target nào.

## 10. Mốc 19/11 và báo cáo rủi ro

Tính ngày **17/11**, còn **hai ngày lịch** đến 19/11/2026. **Chưa đủ căn cứ cam kết hoàn tất live**: runtime persistence, Auth/Storage, operation đầy đủ và multi-connection concurrency còn là công việc thực chứ không chỉ thiếu credential. Quyền được cấp sớm là điều kiện cần, không đủ để nghiệm thu ngay.

Ưu tiên liên tục: (1) chốt preflight/manifest và local core contracts; (2) persistence slice publish → submit → admin với rights thực; (3) Auth/session và private media gates; (4) canary/regression/V1 comparison; song song báo cáo, slide, bài nói và rehearsal 10–15 phút. Không phát triển chức năng mới hoặc làm UI ngoài scope trong đường găng.

Trước hạn có thể tiếp tục hoàn thiện regression local, evidence/gap list, báo cáo/slide/script demo và gói B2 có artifact rõ mà không cần B2. Nghiệm thu Supabase persistence/Auth/Storage phụ thuộc hoàn thiện adapters, quyền đúng target và kết quả kiểm thử; hosting vẫn B3, OpenAI thật vẫn B4. Nếu gate không qua đúng hạn, báo Owner chính xác phần chưa đạt và trình diễn local có nhãn/evidence trung thực; không tự coi đó thay thế nghiệm thu live, cắt tiêu chí hoặc gia hạn.

Tài liệu này được đối chiếu với [ADR-0001](../decisions/0001-architecture.md), [data draft](v2-data-draft.md), [Auth](../specs/admin-auth.md), [CMS](../specs/content-cms.md), [Contact](../specs/contact-requests.md), [75 tiêu chí gốc](../acceptance-matrix.md) và hướng dẫn documentation/security cài trong project. Tác vụ soạn đề xuất không đọc secrets, không kết nối Supabase và không thay đổi tài nguyên live.
