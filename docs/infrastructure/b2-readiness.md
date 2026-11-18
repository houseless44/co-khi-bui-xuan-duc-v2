# Chuẩn bị tích hợp Supabase B2 — cập nhật 17/11/2026

**Runtime update18/11:** [293 unit/40 E2E, route SQL integration và native migration/race](../evidence/b2-runtime-integration-2026-11-18.md). Adapter đã nối vào routes qua opt-in Supabase profile, bao gồm M2; cấu hình thực tế vẫn mock, chưa live. Các khoảng trống runtime trong bảng lịch sử bên dưới cần đọc cùng cập nhật này. Provisioning/binding/manifest approval vẫn BLOCKED.

**Trạng thái mới nhất 18/11:** [B1 sau Resume](../evidence/b1-resume-2026-11-18.md) đã kết nối và kiểm kê metadata/quyền thành công. Các mô tả lỗi XX000 bên dưới là lịch sử, đã được thay thế. Role `contact_writer` không đủ provisioning; candidate vẫn BLOCKED, chưa có quyền B2 hoặc bằng chứng provider Auth/Storage.

Cập nhật 18/11: phần kiểm kê bên dưới là lịch sử, đã được bổ sung bằng [operation/session/media evidence](../evidence/b2-operations-session-media-2026-11-17.md), [Auth orchestration](auth-runtime-local.md), [Storage policy template](storage-policy-contract.md) và [migration candidate có checksum](b2-manifest-candidate.md). Native runtime-role và non-superuser provisioning local đã có kết quả; fresh B1 lỗi XX000 trước metadata. Candidate còn BLOCKED, routes chưa nối live; không apply hoặc tự fallback.

Gói chi tiết hiện hành: [migration/quyền/concurrency/V1/rollback](b2-execution-proposal.md), [Auth/Storage và capability còn mở](b2-auth-storage.md). [Checkpoint 17/11](../evidence/b2-preparation-2026-11-17.md) phân biệt kết quả local mới với gate live còn thiếu. Những mô tả lịch sử chưa có lifecycle bên dưới đã được cập nhật một phần bằng model hide/trash/restore local; chưa có đủ runtime hoặc operation được phân quyền.

**Trạng thái: đang chuẩn bị local, chưa sẵn sàng chạy B2.** Owner cho phép Gói A và B1; chưa cấp B2. Tài liệu này không phải migration, không cho phép tạo tài nguyên hay thay đổi Supabase. M2 được phép local/mock nhưng không được chặn đường găng nghiệp vụ cốt lõi. Không thay đổi 75 tiêu chí nghiệm thu gốc.

## Bằng chứng đã kiểm tra

- Đã đọc [ADR-0001](../decisions/0001-architecture.md), đặc tả Auth/CMS/Contact/Chat, [R01](supabase-inventory.md), [hợp đồng dữ liệu dự thảo](v2-data-draft.md), [SQL dự thảo](../../supabase/drafts/v2-isolated-schema.sql), cùng `domain.ts`, `session.ts`, `store.ts`, `runtime.ts`, `media.ts`, `budget.ts` và kiểm thử liên quan.
- Ngày 10/11/2026 chạy `npm.cmd test -- tests/unit/domain.test.ts tests/unit/session.test.ts tests/unit/validation.test.ts tests/unit/media.test.ts tests/unit/chat-budget.test.ts tests/unit/runtime.test.ts tests/unit/http.test.ts tests/unit/editorial.test.ts`: **8 tệp, 82 kiểm thử đạt**. Đây là kiểm thử domain/môi trường local, không phải bằng chứng Supabase hay PostgreSQL.
- `Get-Command psql,postgres,docker -ErrorAction SilentlyContinue` không tìm thấy executable trong PATH của phiên này. Không suy ra rằng máy hoàn toàn không có các phần mềm đó ở vị trí khác.
- `getStore()` và `getSessions()` hiện vẫn yêu cầu `assertLocalMode()`; domain/session lưu trong bộ nhớ tiến trình. Không có runtime Supabase hoạt động từ việc đã cài SDK.
- SQL dự thảo chỉ tạo cấu trúc trong transaction rồi `ROLLBACK`, bật FORCE RLS và thu hồi các quyền đã liệt kê. Không có operation function, policy hoặc runtime grant. Không được chạy nguyên tệp đó trên project thật dưới A/B1.
- Ngày 16/11/2026 đã chạy `npm.cmd test -- tests/unit/sql-schema.test.ts`: **1 tệp, 5 kiểm thử đạt** trên PGlite 0.5.16 in-memory. SQL draft nay có `sections`/`faqs` với shape CHECK; kiểm thử round-trip, draft độc lập, quyền bị từ chối, FK và rollback. Artifact vẫn kết thúc bằng `ROLLBACK`; chỉ bản sao chuỗi trong test dùng `COMMIT` để kiểm tra cấu trúc. Không mở `.env.local`, không kết nối Supabase, không đọc khách hàng hoặc tạo tài khoản live.

R01 là bằng chứng metadata đã lưu từ ngày 09/11, không phải một lần xác minh live mới: role `contact_writer`, PostgreSQL 17.11, bảng V1 bảy cột và trạng thái `new`; column grant, Auth, Storage, lịch sử migration thực thi và quyền của authority provisioning chưa được xác minh đầy đủ.

## Những khoảng trống phải xử lý trước khi đề nghị chạy B2

| Ưu tiên | Khoảng trống thực tế | Hậu quả nếu bỏ qua | Lát cắt kiểm chứng tiếp theo |
|---|---|---|---|
| P0 — cấu trúc đã kiểm tra local | SQL nay có `sections`/`faqs`, shape CHECK và test round-trip draft → publication | Chưa có adapter/operation nên chưa chứng minh toàn bộ đường ghi/đọc ứng dụng | Khi xây adapter, chạy cùng contract tests để bắt mất trường; kiểm chứng lại trên target được phép |
| P0 | Chưa có entry point và quyền thực thi cho CMS, submit/replay contact, session | Tạo bảng xong vẫn chưa phục vụ được ứng dụng; cấp CRUD rộng có thể lộ dữ liệu hoặc phá bất biến | Chốt authority không owner/BYPASSRLS, operation cụ thể, identity binding và kiểm thử vai trò bị từ chối |
| P0 | Atomic publication/snapshot/idempotency mới là hợp đồng và synchronous memory implementation | Không chứng minh được rollback, hai transaction cạnh tranh, lost commit response hoặc snapshot đúng revision | Thực thi SQL thật trong môi trường dùng một lần; race test phải dùng các session PostgreSQL độc lập |
| P0 | Chưa có adapter Auth provider + phiên server bền vững, refresh fencing, khóa mã hóa và shared login limiter | Restart/multi-instance có thể mất phiên hoặc phá giới hạn; mock login không chứng minh Auth thật | Kiểm thử provider giả ở boundary, encryption/auth epoch/refresh fencing local trước; provider/permission thật chỉ khi B2 cho phép |
| P0 | Runtime `assertLocalMode()` cố ý chặn môi trường hosted; chưa có chế độ live đủ điều kiện | Không thể coi kết quả build local là ứng dụng đã tích hợp database hoặc sẵn sàng deploy | Thêm chế độ adapter theo điều kiện được kiểm thử, fail closed khi cấu hình thiếu; không bỏ guard hoặc tự bật live |
| P1 | Fixture dùng `service-1`/`project-1`, SQL dùng UUID | Không thể seed fixture bằng cách copy ID; mapping sai phá liên kết service/revision/prefill | Import dữ liệu mẫu có mapping UUID rõ ràng, kiểm tra FK; không di chuyển yêu cầu V1 hoặc dữ liệu khách thật |
| P1 | Private Storage mới có metadata dự thảo; media hiện là filesystem local | Chưa chứng minh upload/finalize, quyền object, signed capability, public reference gate trên Storage | Adapter qua boundary giả có kiểm thử; bucket/private ACL/quyền thực tế là gate B2 riêng |
| P1 | Role `contact_writer` quan sát được không có quyền tạo schema; quyền creator/default/inherited/event-trigger chưa đủ bằng chứng | Provisioning thất bại hoặc tài nguyên mới thừa hưởng quyền ngoài dự kiến | Metadata preflight tối thiểu bằng authority Owner cung cấp; thiếu quyền thì dừng phần phụ thuộc, không nâng quyền |
| P1 | Ledger AI mới có bản tham chiếu single-process; không có provider/model/pricing hoặc reconciliation thật | Không thể bảo đảm ngân sách khi gọi thật hoặc phục hồi bản backup | Chuẩn bị persistence/reservation transaction local; vẫn disabled, không gọi API; B4 tách riêng khỏi B2 |

Kiểm thử hiện có đã chứng minh các hành vi local như lưu nháp độc lập, phiên bản tăng sau restore, stale-version conflict, snapshot giữ sau sửa/xóa mềm, replay trước kiểm tra visibility, từ chối CSRF và ảnh không hợp lệ. Các kết quả đó không thay thế các gate trong bảng.

## Thứ tự đường găng được đề nghị

1. **SQL local có thể thực thi:** rà dependency thử nghiệm, chạy nguyên bản DDL trong database dùng một lần, kiểm tra rollback/constraint/FK/RLS khai báo; thêm test hồi quy cho `sections`/`faqs` trước khi sửa draft. Không tạo migration live tự chạy.
2. **Lát cắt CMS → contact:** create/save/publish/hide/trash/restore có optimistic version; submit/replay có canonical fingerprint và snapshot server-selected. Cùng bộ test contract chạy với memory và database local để bắt drift. Trước khi gọi “concurrency verified”, cần PostgreSQL có các session độc lập.
3. **Boundary Auth/quyền:** one designated admin, server session, limiter, CSRF, expiry/logout/refresh fencing; operation không thể tin admin ID do client gửi. Tách runtime authority khỏi migration authority. Không chạy transaction quanh HTTP provider hoặc xử lý ảnh.
4. **Media/private reads và adapter application:** public eligibility mỗi request; kiểm thử hide/trash chặn cả URL/data/media. Thử lỗi storage/commit và không báo thành công trước khi xác nhận lưu.
5. **Gói B2 có thể duyệt:** đóng băng đúng tệp/hash/operation/recovery và các gate local đã có bằng chứng. Sau Owner cấp quyền mới preflight/live canary bằng dữ liệu giả; B3/B4/B5 vẫn không đi kèm.

M2 có thể tiến hành song song ở lát cắt độc lập như đặc tả, fixture bài viết, validation và UI đọc local. M2 không được làm core adapter phụ thuộc vào article schema hoặc thay đổi nguồn kiến thức chatbot. Bài viết không tự được đưa vào nguồn chatbot.

### Phương án PostgreSQL local

PGlite 0.5.16 đã được main agent rà metadata và cài như dev dependency với `--ignore-scripts`; không có install/postinstall script, audit tại thời điểm cài báo 0 lỗ hổng. Engine đã chạy bộ kiểm thử SQL local nêu trên. Nó **không** chứng minh Supabase Auth/Storage/API, cấu hình project, quyền pooler hoặc các race giữa nhiều session PostgreSQL: engine chỉ cung cấp một connection. Không gắn nhãn multi-session concurrency chỉ vì dùng `Promise.all` với một connection.

Nếu cần race/lock/deadlock/recovery process thật, chuẩn bị PostgreSQL dùng một lần tương thích major 17 với kết nối độc lập trong workspace hoặc môi trường thử được cho phép. Không tự cài global, mở cổng ra mạng, đổi cấu hình hệ thống hay dùng live Supabase làm test database. PGlite in-memory đã chạy; chưa có bằng chứng engine native nhiều connection độc lập hoặc kiểm thử crash/restart thật.

## Gói cấp quyền B2 dự kiến — chưa phải đề nghị chạy ngay

Gói cuối phải có danh sách tệp/hash thực tế sau các kiểm chứng trên. **Hiện có** `supabase/drafts/v2-isolated-schema.sql`, hợp đồng `docs/infrastructure/v2-data-draft.md` và bộ kiểm thử PGlite; chúng chưa chứa operation/grant/adapter đủ để thực hiện. Không có migration triển khai được phê duyệt.

| Thành phần | Việc đề nghị Owner cho phép trong B2 cuối | Giới hạn bắt buộc |
|---|---|---|
| Target/preflight | Xác nhận project fingerprint bằng kênh quản trị hợp lệ; đọc metadata privilege, exposed schemas, migration state, object ownership và baseline V1 | Không in credentials/project endpoint bí mật, không đọc customer rows; schema `v2` đã có ngoài dự kiến thì dừng |
| Schema/migration | Tạo riêng schema/tables/index/constraint/operation đã review, migration ledger V2 và quyền runtime tối thiểu | Không sửa `public.contact_requests`, guard/migration V1, global/default privileges hay V1 policy; không chạy lại migration V1 |
| Authority | Cấp một authority provisioning tạm thời và runtime authority riêng theo thiết kế đã review | Không runtime owner/migration/BYPASSRLS/service_role cho public form; không thử role khác nếu bị từ chối |
| Auth | Tạo hoặc liên kết đúng một tài khoản admin V2 chỉ định; secret nhập bằng kênh riêng; xác minh quyền/phiên/recovery | Không signup công khai, không sửa global Auth settings hoặc tài khoản V1; không email/password trong tài liệu |
| Storage | Tạo bucket private V2 và quyền object-scoped; upload ảnh mẫu được cấp phép để kiểm thử | Không truy cập/đổi bucket/object V1, không overwrite key, không cleanup physical; signed capability cần kiểm chứng riêng |
| Canary | Seed chỉ nội dung/dữ liệu giả, thử publish → public → submit → admin status với role thật | Không import contact V1, không data khách thật; báo cáo chỉ receipt tổng hợp/kết quả, không PII/token |
| Recovery | Tắt entry point V2, revoke quyền V2 đã xác định, trả runtime về trạng thái từ chối an toàn; bảo toàn dữ liệu/evidence | Không `DROP ... CASCADE`, purge, restore đè shared DB hoặc rollback V1; cleanup live cần B5 riêng |

### Điều kiện hoàn tất trước khi trình Owner phê duyệt B2

- Có migration apply/recovery cụ thể cùng hash, test report và giới hạn tác động; draft `ROLLBACK` không được biến thành migration bằng cách xóa guard rồi chạy.
- Đã có SQL round-trip/publication/rollback/idempotency tests và quyền cross-role bằng role thật trên target thử phù hợp. Mọi race chưa thử ghi rõ pending.
- Đã rà quyền creator mặc định/kế thừa, FUNCTION EXECUTE, fixed search_path, ownership và exposed schema. Không đồng nhất FORCE RLS với an toàn trước owner/superuser.
- Có kế hoạch bootstrap admin/keys qua kênh riêng và xác minh không ảnh hưởng Auth V1; shared-session refresh/failure chưa chứng minh thì chưa bật.
- Có baseline metadata V1 trước/sau, test V1 không ghi dữ liệu ngoài quyền, và tiêu chí dừng cụ thể: V1 metadata thay đổi ngoài phạm vi, quyền rộng hơn dự kiến, unknown schema/object, timeout không được áp dụng, hay canary lỗi.
- Đã phân biệt B2 với B3 hosting, B4 real AI/payment và B5 live cleanup. Tạo database resources không tự cấp quyền deploy/gọi AI.

## Tác động tiến độ

Mục tiêu vẫn là 19/11/2026; chưa có gia hạn. Rủi ro chính là core persistence/Auth/ACL/Storage chưa được chứng minh live, không phải tốc độ làm thêm trang đọc bài viết. Không có căn cứ tuyên bố một số giờ hoàn thành chính xác từ số unit tests. Checkpoint tiếp theo nên báo số lát cắt core đã kiểm chứng, gate nào cần quyền ngoài A, và M2 đã dùng bao nhiêu công sức thực tế. Nếu M2 tranh tài nguyên với đường găng này, báo Owner lựa chọn thứ tự/thời gian; không tự bỏ M2 hoặc giảm 75 tiêu chí.

## Lát cắt core tiếp theo

Ngày 16/11 đã bổ sung `src/lib/postgres-transactions.ts` như **mô hình publish local được inject connection**, không tự đọc env, kết nối database hoặc kích hoạt runtime. `tests/unit/postgres-transactions.test.ts` có 4 kiểm thử; đã quan sát RED với ba hành vi chưa triển khai, sau đó GREEN trên PostgreSQL WASM. Nó kiểm tra publish draft được lưu, revision/version tăng, stale version bị từ chối, bản công bố độc lập, rollback revision khi lỗi bước UPDATE, từ chối trash/unknown/media ngoài allowlist và chỉ chấp nhận metadata ảnh upload ở trạng thái ready. Metadata ready giả không chứng minh upload/decoding/Storage thật. Chạy chung hai tệp SQL: **9/9 kiểm thử đạt**. Lỗi được chèn giữa hai câu SQL chứng minh rollback SQL thực, không chứng minh crash process hoặc mất phản hồi COMMIT.

Mô hình này dùng một connection riêng được caller thuê độc quyền, transaction timeout, khóa identity và dữ liệu draft được validation lại trước insert. Caller tương lai bắt buộc xác minh admin/session và dùng cùng khóa identity cho mọi save/lifecycle; module chưa tự thực thi các điều kiện đó. Chưa có runtime grant/identity binding, create/save/hide/restore operation hoặc adapter hoàn chỉnh. Không gắn mô hình này vào route trước khi các gate đó được kiểm chứng. Lỗi COMMIT mất kết nối vẫn có thể mơ hồ và cần reconcile, không được retry mù.

Lát cắt contact local cũng đã được bổ sung trong cùng module: validation/canonicalization bộ trường hiện hành, SHA-256 digest của idempotency key, HMAC fingerprint với phiên bản key/canonicalization, claim bằng `ON CONFLICT DO NOTHING` rồi `SELECT FOR UPDATE` riêng, snapshot từ service revision server chọn và request/claim commit cùng nhau. Replay chỉ trả receipt/time trước khi xét trạng thái dịch vụ hiện tại; payload khác bị từ chối, key version không tương thích fail closed. Key supplied từ caller test, không đọc env hoặc tạo secret vào file. Chưa có bộ điều phối rotation nhiều key; môi trường thật phải giữ key cũ hoặc từ chối replay an toàn.

Ba test contact ban đầu đã RED trước triển khai rồi GREEN; thêm coverage unavailable service. Tổng hai tệp SQL hiện **13/13 đạt** (8 transaction + 5 schema): bao gồm replay sau hidden/trash, chuẩn hóa phone tương đương, same-key/different-payload, key rotation không tương thích, revision thay đổi có latest service trong lỗi, rollback tentative claim, rollback insert request và snapshot. Đây là execution tuần tự trên một connection, không phải concurrency proof. Mô hình theo [Read Committed](https://www.postgresql.org/docs/17/transaction-iso.html) và [row locking](https://www.postgresql.org/docs/17/explicit-locking.html) của PostgreSQL 17, kiểm tra tài liệu chính thức ngày 16/11.

Lát cắt tiếp theo: kiểm thử nhiều connection độc lập, create/save/lifecycle với slug ownership (bao gồm giữ claim của publication cũ), permission/session binding và scoped runtime authority. SQL hiện có FK cho draft slug claim nhưng chưa đủ operation để chứng minh mọi active publication giữ đúng quyền sở hữu slug; không coi publish model là hoàn chỉnh. Không đưa M2 vào nguồn chatbot hoặc làm core phụ thuộc schema bài viết.
