# B2 — operation, session, media và migration candidate local

Ngày 17/11/2026, working tree sau `5468bea`. Đây là bằng chứng local trong A; không phải quyền B2 hoặc nghiệm thu Supabase live. Server mock 3000 và dữ liệu Owner được giữ nguyên, không chạy browser mutation trên server này.

## Phần đã triển khai

- DAL server-only gọi operation SQL có tham số: create/save, publication, reconciliation slug, hide/trash/restore, contact list/detail/status, submit snapshot/idempotency và media init/finalize. Runtime không được CRUD bảng nghiệp vụ; phiên/CSRF được kiểm tra trong transaction operation.
- Role owner schema tách khỏi owner operation và ba runtime public/admin/session. Broker session có quyền cột cần thiết để giữ encrypted token; không mô tả broker này là chỉ EXECUTE hoặc không thể đọc envelope.
- AES-256-GCM, nonce ngẫu nhiên, AAD gắn digest phiên/admin/key version; phiên opaque, expiry theo wall clock sau khi khóa, refresh lease/generation fencing và shared limiter.
- Streaming media có giới hạn byte/timeout/cancel, immutable identity, no-store; finalize chỉ nhận receipt do bước xác minh server tạo. Chưa có Storage provider RLS hoặc reader identity thật.
- Cấu hình PostgreSQL thuần kiểm tra target fingerprint/host/role, TLS verify, timeout và pool nhỏ; không đọc env, tạo pool hoặc tự mở kết nối.
- Generator offline ghép đúng năm SQL draft vào transaction có ledger/checksum, replay/drift guard và containment giữ dữ liệu. Candidate chưa phải manifest live cuối cùng.

## Phản biện và ca hồi quy

1. Review phát hiện mutation có thể hết phiên trong lúc chờ business lock nhưng vẫn trả thành công. Bảy test mới RED trước sửa, GREEN sau khi thêm kiểm tra `require_admin` cuối mutation; lỗi làm rollback toàn bộ thay đổi, không chỉ response.
2. Review phát hiện refresh có kết quả chưa biết và revoke thất bại có thể để lease hết hạn vẫn được dùng. Test app verify và SQL authority đều RED trước sửa; cả hai nay từ chối lease hết hạn trước khi có thao tác reclaim. Không replay provider token mơ hồ.
3. Storage HTTP reader từ chối token elevated/anon hoặc subject khác identity reader đã cấu hình. Test RED trước sửa, bốn test reader GREEN sau sửa. Decode claim chỉ là rejection guard; provider vẫn phải xác minh chữ ký/expiry/RLS.
4. DAL media từ chối object key không khớp asset ID; test RED trước sửa và GREEN sau sửa.

## Native PostgreSQL local — chạy lại sau sửa SQL

PostgreSQL 17.12 portable, loopback 15432, cluster `v2-disposable-native`. Fixture `v2_local_operations` được reset có guard cluster/database/role và không có connection đang dùng; không liên quan Supabase/V1 hoặc mock 3000. Không dùng `.env`/`DATABASE_URL`. Dữ liệu fixture tổng hợp.

| Lệnh | Kết quả | Phạm vi |
|---|---|---|
| `npx vitest run --config vitest.operations.config.mts` | 7/7 PASS, 20:07:38 | C02, hai biến thể C03, C08 trước commit/mất ACK giả lập sau commit, C09, C13 timeout; runtime login thật, nhiều backend |
| `npx vitest run --config vitest.session.config.mts` | 5/5 PASS, 20:07:50 | Refresh/logout/expiry, limiter 11 connection và reconnect; session broker ACL local |
| `npx vitest run --config vitest.media.config.mts` | 4/4 PASS, 20:07:58 | Finalize/publish, hide/trash/public eligibility, asset chưa ready và deadlock thật `40P01` |

Năm ca native cũ ở checkpoint `5468bea` là bằng chứng lịch sử riêng, không gộp thành chứng nhận mọi biến thể C01–C13 trên SQL hiện tại. Mất ACK sau commit là injection ở tầng ứng dụng, không phải đo mạng thật. Reconnect không chứng minh engine crash/backup restore. Native mới kiểm chứng runtime SQL local; không chứng minh Supavisor, Auth/Storage provider hoặc V1 live.

## Điều kiện chưa đạt

- B1 mới nhất chỉ kết nối tới target đã pin, thất bại `XX000` trước truy vấn metadata: [receipt](../infrastructure/b2-readonly-2026-11-17T07-56-27-367Z.json). Không biết nguyên nhân từ evidence đã lưu; không thử credential/role/endpoint khác hoặc tự nâng quyền.
- Routes website vẫn dùng store/session mock. DAL và các adapter mới chưa ghép thành runtime end-to-end; không tự chuyển cấu hình sang live.
- Chưa xác minh account binding, quyền provisioning, pooler/TLS thực tế, Storage policy/reader, existing-policy OR bypass, migration/Auth/Storage canary và đối chiếu metadata V1 trước/sau.
- Chưa có B2/B3/B4/B5. Không migration live, tạo account/bucket, upload, hosting hoặc gọi AI có phí. Original 75 tiêu chí và M2 riêng giữ nguyên.

Các kết quả lint/typecheck/unit/build bổ sung chỉ được ghi sau khi lệnh kết thúc thành công. Tài liệu/demo không được dùng bản mock để mô tả là persistence live.

## Cập nhật 18/11 — adapter integration và browser runner

Lượt cuối `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test -- --maxWorkers=1`: **PASS, 262/262 unit,40files**, bắt đầu01:32:41, duration180.28s. Không skip hoặc giảm assertion/timeout. Các con số234/240 bên dưới là snapshot lịch sử riêng, không cộng dồn.

Ba ca `postgres-dal-integration.test.ts` dùng real DAL/Auth service và cả năm SQL draft trong PGlite. Pool fixture chuyển **SESSION AUTHORIZATION** đúng role và reset giữa lease; xác minh provider giả không chạy khi đang giữ connection/transaction. Luồng login → publish → public DTO → snapshot/idempotency → admin status → draft isolation/revision recheck → hide/trash/restore → logout đạt; forged CSRF, outsider, direct CRUD và owner-pool đều bị từ chối. Đây không phải nhiều backend, Next route integration hoặc Auth/Storage thật.

Sau thay đổi quyền provisioning cuối cùng, native đã chạy lại **7/7 operation lúc20:31:34,5/5 session lúc20:31:58,4/4 media lúc20:32:18 ngày17/11**. Native candidate riêng **1/1** kiểm apply/replay/containment bằng non-superuser đã đạt. Tổng17 ca này có phạm vi khác nhau; không gọi tất cả là concurrency hoặc gộp với5ca cũ để chứng nhận artifact mới.

- Thêm Auth orchestration có 12 ca hành vi: HTTP ngoài connection lease, refresh fencing, đối chiếu subject và kiểm tra quyền/CSRF sau HTTP; logout revoke app-session trước provider cleanup. Bộ tập trung service + primitive **25/25 PASS**. Source review độc lập không còn phát hiện cụ thể trong phạm vi đã đọc.
- Thêm Storage policy template tách khỏi candidate năm nguồn: **4/4 PGlite PASS**, dùng auth/Storage helpers mô phỏng, không chứng minh provider thật hoặc triệt tiêu permissive policy V1. Source review không có finding cụ thể; template vẫn BLOCKED.
- Thêm pool factory lazy, không đọc env/kết nối trên import, dùng cấu hình target/role/TLS đã pin, telemetry chỉ mã cố định và không fallback. **3/3 test PASS**, source review độc lập không có finding cụ thể.
- `npm run test:e2e` nay build source copy trong `.artifacts`, dùng credential fixture ngẫu nhiên chỉ trong environment của tiến trình con, rồi chạy hai shard trên server loopback riêng. Lượt runner thực tế đạt build + **23/23 và17/17 =40/40**, JSON có `unexpected=0`, `skipped=0`. Artifact: `.artifacts/e2e-isolated-1794922658901-0e28cb2d/shard-1.json` và `shard-2.json`.
- Trước sửa test isolation, lượt browser dùng chung một tiến trình đạt39/40 và gặp429 ở lần login vượt10/15phút. Không giảm giới hạn hoặc bỏ test; mỗi shard mới có state độc lập. Reviewer phát hiện thiếu signal cleanup; đã thêm SIGINT/SIGTERM và dọn đúng tracked child PID/tree trên Windows. Lượt bình thường đã kiểm chứng teardown; cancellation/hard-kill chưa được mô phỏng, không khẳng định đã kiểm thử.
- Tất cả URL browser test dùng origin chỉ-loopback cấu hình qua `V2_E2E_PORT`; direct runner mặc định3002, không3000. Server cũ3002/3003/3004 do đợt test tạo đã dừng theo đúng PID. Kiểm tra listener sau đó không thấy3000; **không xác định nguyên nhân và không khởi động/reset Owner server**, không khẳng định đã sao lưu được dữ liệu in-memory.
- Còn một ngày tới19/11, không có gia hạn. Candidate hiện tại vẫn BLOCKED vì fresh B1 lỗiXX000 và target/Auth/Storage bindings chưa xác minh. Không dùng kết quả local để tự cấp B2 hoặc coi đủ75AC.

## Kiểm tra bổ sung thực tế

- Full lint/typecheck đạt; unit chạy4worker có233PASS/1hook-timeout khi đồng thời build. Ca lỗi riêng6/6PASS; chạy lại toàn bộ1worker **234/234PASS,34files**, không tăng timeout/tắt test. Các test bổ sung sau snapshot được ghi riêng trước lượt full cuối.
- Build production trong bản sao source ở `.artifacts/b2-build-20261117` đạt; không chép `.env.local` hoặc ghi `.next` của server3000. Có warning nhiều lockfile do snapshot nằm trong workspace; đây là build local, không hosting.
- Native candidate loopback15433: **1/1PASS** apply/replay/containment bằng provisioner không superuser/BYPASSRLS. RED thực tế do thiếu SET ROLE trước ownership; sửa membership trước transfer và quyền CREATE schema tạm/revoke. SQL hash trước sửa chỉ là lịch sử, xem [candidate hiện tại](../infrastructure/b2-manifest-candidate.md).
- Auth HTTP adapter mới: **5/5PASS** với fetch giả lập; request target pin, getUser xác minh subject, refresh không retry, logout scope local và output/error giới hạn. Chưa gọi Auth thật.
