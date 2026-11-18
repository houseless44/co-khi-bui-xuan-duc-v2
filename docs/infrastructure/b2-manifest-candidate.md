# B2 manifest candidate — chưa phải lệnh apply được phê duyệt

Trạng thái **BLOCKED**, cập nhật 18/11/2026. A/B1 vẫn là quyền hiện hành; không có B2 write. Hồ sơ này ghi artifact cụ thể và kết quả local, không thay thế target preflight hoặc approval cuối.

Đợt runtime/M2 mới: [bằng chứng](../evidence/b2-runtime-integration-2026-11-18.md), [manifest máy sáu nguồn + Storage](b2-candidate-manifest-2026-11-18.json), [binding còn thiếu](b2-runtime-handoff.md). Routes đã được nối vào bộ chọn mock/Supabase; chưa kích hoạt hoặc kiểm thử Supabase live.

## Artifact có thể tái tạo

Chạy offline `node scripts/build-b2-candidate.mjs`. Không đọc env, tạo kết nối, provision hoặc apply. Kết quả ở `.artifacts/b2-candidate/`: `apply.sql`, `containment.sql`, `manifest.json`.

| Binding | Giá trị |
|---|---|
| Target fingerprint cấu hình | `bcfd609e681801d3`, B1 sau Resume xác minh ngày 18/11; chưa đối chiếu độc lập Dashboard ID |
| Database / schema | `postgres` / `v2` |
| Version / predecessor | `0001` / `null`, chỉ initial installation, không phải engine upgrade tổng quát |
| Provisioner | `v2_provisioner_pending`; phải bind authority thật rồi sinh lại hash và review |
| Contract SHA-256 | `3940d8b81f4dc5594ac7a7d46915de3f427dd5bfee6915e85a73ad95abf1a4b0` |
| Apply SHA-256 | `d123306e8679e239f6bb881dd5a2553a035f180c40c9e196e80b992f3820f120` |
| Containment SHA-256 | `f91b4bb92e1386cf18ed566e60a3320ab23dc3aea423f00641a81dcc58c5b5e6` |

Nguồn theo thứ tự: `v2-isolated-schema.sql` → `v2-authority-contract.sql` → `v2-content-operations.sql` → `v2-session-operations.sql` → `v2-media-operations.sql` trong `supabase/drafts/`. Manifest máy ghi SHA từng nguồn. Đổi byte nguồn/binding phải sinh lại toàn bộ; không sử dụng checksum trong tài liệu này cho bản khác.

Nguồn thứ sáu hiện hành là `v2-editorial-operations.sql`. Storage policy và Storage containment là artifact riêng có checksum trong manifest máy; phải gỡ policy V2 trước core containment để tránh policy gọi helper đã bị revoke. Những mô tả bundle năm nguồn bên dưới là lịch sử và đã được bổ sung như trên.

## Transaction và quyền

Apply kiểm current/session role, database và receipt fingerprint do operator đã kiểm chứng cung cấp; receipt GUC **không tự chứng minh project identity**. Dùng transaction/advisory lock; collision schema/role/ledger không rõ nguồn, checksum drift, predecessor khác hoặc default ACL ngoài allowlist đều dừng. Exact replay không chạy lại DDL hoặc tự bật tài nguyên đã containment.

Tạo năm role mới NOLOGIN, không superuser/BYPASSRLS/CREATEROLE/CREATEDB/REPLICATION. Hai owner role tách khỏi ba runtime. Provisioner được membership đúng hai owner role **trước** ownership transfer. Operation owner chỉ có CREATE trên schema tạm thời trong transaction để chuyển ownership function, bị revoke trước khi kết thúc mỗi draft; runtime không có CREATE hay membership owner. Không thay default privileges toàn project hoặc tự sửa quyền V1.

Local non-superuser rehearsal thực sự phát hiện và sửa lỗi `must be able to SET ROLE v2_schema_owner`: kiểm thử superuser trước đó không chứng minh bước chuyển ownership. Bộ `vitest.candidate.config.mts` trên cluster loopback riêng 15433 dùng provisioner CREATEROLE + CREATE database schema, **không superuser/BYPASSRLS/CREATEDB**; apply/replay/containment đạt, V1 sentinel tổng hợp giữ nguyên và operation owner không còn CREATE. Điều này chưa chứng minh quyền hạn của Supabase provisioner thật.

Business runtime chỉ EXECUTE operation đã liệt kê; session broker có quyền cột session/encrypted envelope/counter được chỉ định. Không dùng owner/migration/service_role làm public runtime. Apply chưa seed admin, mở bucket, tạo Auth account hoặc cấp mật khẩu LOGIN runtime; những bước đó phải là journal provisioning riêng có binding và approval.

## Recovery

- Trước COMMIT: lỗi bất kỳ rollback cả schema/role/grant/ledger của bundle. PGlite có ca fault ở nguồn cuối và giữ nguyên sentinel V1.
- Sau COMMIT: đóng entry point, quiesce/drain runtime trước, xác minh target+ledger/checksum rồi chạy containment tương ứng. Revoke không tự hủy query đã chạy, vì vậy receipt quiescence là điều kiện vận hành phải kiểm chứng.
- Containment vô hiệu admin/session/media/AI V2 và revoke entry-point/schema grants V2. Giữ mọi rows, revisions, contact snapshot/idempotency, ledger và media metadata. Không DROP/DELETE/TRUNCATE/purge, không sửa V1; không tự fallback mock.
- Auth/Storage HTTP không nằm trong transaction PostgreSQL này. Chưa có artifact đầy đủ cho binding account/bucket/policy/provider recovery; không gọi bundle SQL là toàn bộ B2 cuối.

## Gate còn thiếu để trình gói cuối

1. B1 sau Resume đã thành công: [kết quả và giới hạn](../evidence/b1-resume-2026-11-18.md). Không có namespace/role V2 dự kiến; role hiện tại không đủ provisioning. Còn đánh giá default ACL/event trigger và quyền authority thực tế; chưa đọc lịch sử migration theo hàng. Không đổi credential hoặc nâng quyền.
2. Ghép runtime website với các adapter đã có, không fallback; các adapter local riêng và kiểm thử hợp đồng chưa phải route end-to-end persistence trên target thật. Auth orchestration đã kiểm chứng HTTP ngoài connection lease và recheck quyền sau HTTP.
3. [Storage operation-aware policy template](storage-policy-contract.md) đã có kiểm thử predicate/ACL mô phỏng và source review, nhưng tách khỏi bundle năm nguồn. Private bucket, helper/provider semantics, reader identity/mint-renewal và negative tests existing V1 policies còn cần xác minh target; chưa seed account/bucket/policy.
4. Bind một admin chỉ định, authority provisioning thực tế và runtime credentials tối thiểu qua kênh riêng; khóa AEAD/HMAC không vào manifest/chat/Git.
5. Target-specific Auth/Storage provisioning journal, synthetic canary, quyền recovery và so sánh V1 trước/sau. Chỉ chạy sau Owner phê duyệt đúng manifest/hash/binding; B3–B5 vẫn tách riêng.

Owner không cần quyết định lại kiến trúc, lifecycle, snapshot hoặc từng timeout local. Quyết định thực sự cần cho B2 cuối là authority/target hợp lệ, account link/create, identity hạ tầng media nếu qua gate, và cấp quyền đúng artifact đã review. Chưa yêu cầu thực thi bundle chưa đủ điều kiện này.
