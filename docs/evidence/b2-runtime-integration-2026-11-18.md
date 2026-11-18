# B2 runtime integration — 18/11/2026

Tiếp tục từ `1c5a5ca`, theo yêu cầu Owner hoàn thiện B2 end-to-end nhưng chỉ ghi Supabase sau khi duyệt manifest cụ thể. Lượt này **không gọi Supabase**, không đổi `.env.local`, không tạo tài khoản/bucket hoặc apply live. Email admin Owner đã chỉ định; manifest lưu SHA-256 để đối chiếu, không kèm mật khẩu hoặc token.

## Đã triển khai local

- Runtime chọn rõ `mock` hoặc `supabase`; Supabase cần `V2_LIVE_APPROVED=1` và cấu hình đầy đủ. Đây là công tắc vận hành, không phải bằng chứng Owner đã phê duyệt. Vẫn giới hạn loopback; chưa có quyền B3. Không thay thế global mock state của Owner, không tự fallback khi lỗi live.
- Ghép DAL vào route CMS dịch vụ/công trình, quản lý liên hệ, biểu mẫu và nguồn dịch vụ công khai/chatbot. Pagination DAL được gom theo hợp đồng CMS hiện tại. Auth login/session/logout và `requireAdmin` dùng durable service khi chọn Supabase; backend vẫn kiểm tra quyền/CSRF cho operation SQL.
- Persistence M2: thêm ba bảng bài viết/revision/slug, validation SQL, operation-only grants, nguồn công khai theo publication và vòng đời nháp/xuất bản/ẩn/trash/restore. Public projection loại bằng chứng nội bộ. Danh sách/detail/latest/related và admin routes dùng chung boundary async, không còn nhánh M2 bắt buộc memory trong Supabase profile.
- Storage: normalize → reservation → upload bất biến → đọc lại kiểm chứng → finalize; proxy stream có giới hạn và no-store. Preview dùng JWT admin được giữ phía server; public proxy dùng danh tính reader riêng, không admin/service_role. Reader đăng nhập lại bằng credential riêng sau restart/expiry và gộp renewal trong cùng process, không chia sẻ refresh token giữa worker. Account/policy/provider thực tế vẫn chưa provisioning/kiểm thử.
- Bổ sung eligibility media bài viết vào cả application và SQL Storage policy. Default mock vẫn giữ nguyên; `.env.local.example` chỉ bổ sung placeholder/comment cho profile tương lai.

## Kiểm chứng thực sự

| Kiểm tra | Kết quả | Giới hạn |
|---|---|---|
| Full unit, `npm test -- --maxWorkers=2` | **293/293 PASS**, 48 files | PGlite/provider boundary giả lập, không Supabase live |
| Lượt full trước đó | Timeout hook PGlite khi chạy nhiều worker | Không tăng timeout, không skip; chạy lại giảm worker đạt |
| Typecheck / lint | **PASS** | Không thay kiểm tra quyền thật |
| `npm run test:e2e` | **40/40 PASS**, hai shard 23+17 | Mock browser; build production riêng đạt, desktop/mobile/axe/reduced-motion và nghiệp vụ hồi quy |
| Route → durable Auth → DAL → SQL | **PASS**, ca thứ tư trong `postgres-dal-integration.test.ts` | Next route handlers trực tiếp, PGlite + provider giả; không HTTP server live |
| Native PG 17.12 candidate | **1/1 PASS**, gồm apply/replay/containment và hai race bài viết | Provisioner không superuser; hai LOGIN connection runtime độc lập, quan sát `pg_blocking_pids`; không provider/live |
| Storage predicate/recovery | **6/6 PASS** | Storage/Auth helper mô phỏng trong PGlite |

Native race: save thắng publish stale-version → `40001`, draft không rò ra publication; hai create tranh slug → một owner, loser `23505`. Không coi một test chứa nhiều assertions là nhiều test riêng. Các ca native operation/session/media trước đây là bằng chứng lịch sử; không tuyên bố đã chạy lại toàn bộ trong lượt này.

Browser artifact: `.artifacts/e2e-isolated-1794969471268-09b7ef06/shard-1.json` và `shard-2.json`. Build/browser snapshot trước thay đổi SQL-only cuối về timestamp/recovery; những thay đổi SQL cuối đã được unit/native kiểm chứng. Không có UI thay đổi sau snapshot. Cụm native mới tại `.artifacts/native-pg-b2-final-20261118/data`, loopback15433, đã dừng sau test; dữ liệu giữ lại. Không restart/reset cổng3000; không thấy listener3000 ở lần kiểm tra, chưa xác minh được nguyên nhân hay trạng thái memory cũ.

## Review và lỗi đã sửa

Main tích hợp, sub-agent sở hữu Auth, Storage và M2 riêng; reviewer Auth đọc lại phạm vi mới bằng context riêng. Agent M2 bị giới hạn phiên sau khi đã trả code và focused tests; main tiếp tục tích hợp và kiểm chứng.

1. Candidate ACL guard chưa biết operation bài viết → cập nhật allowlist chính xác, không bỏ guard.
2. Preview GET truyền CSRF rỗng và promise lỗi không qua `errorResponse` → sửa phân biệt read/mutation và `return await` trong try.
3. Timestamp bài viết được lấy trước chờ lock → lấy sau lock/version check.
4. Core containment có thể thu hồi helper mà policy Storage còn tham chiếu → thêm [Storage containment](../../supabase/drafts/v2-storage-containment.sql), gỡ đúng hai policy V2 trước core; test chứng minh policy/object fixture V1 còn đọc được sau revoke helper.

## Chưa thể đóng gate B2

Commits local: `d4d13b0` (Auth/DAL routes), `61a380c` (M2 persistence/routing/native races), `388a900` (Storage runtime/recovery). Không push.

[Manifest candidate có checksum](../infrastructure/b2-candidate-manifest-2026-11-18.json) đã gồm M2 và hai artifact Storage; **BLOCKED**, provisioner vẫn placeholder. Không coi đây là manifest apply cuối. [Danh sách binding/quyền cần thiết](../infrastructure/b2-runtime-handoff.md) chỉ yêu cầu dữ liệu truy cập và provisioning chưa có, không xin lại kiến trúc/nghiệp vụ.

Chưa có bằng chứng website chạy qua Supabase thật, Auth/provider logout/refresh, Storage API/RLS/collision, runtime pooler/TLS, V1 regression trước/sau ghi, canary hoặc recovery live. B2 phải chờ manifest/binding được duyệt; B3/B4/B5 chưa được cấp. Chatbot vẫn không gọi OpenAI. Giữ nguyên 75 tiêu chí gốc và 20 tiêu chí M2; không tự nghiệm thu live hoặc đổi deadline19/11.

Nguồn chính thức đã đối chiếu: [Next.js server authentication/DAL](https://nextjs.org/docs/app/guides/authentication), [request-time connection](https://nextjs.org/docs/app/api-reference/functions/connection), [Supabase Storage access control và operation allowlist](https://supabase.com/docs/guides/storage/security/access-control). Path/method upload được đối chiếu thêm mã storage-js đang cài; provider compatibility thực tế vẫn pending.
