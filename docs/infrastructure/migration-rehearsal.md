# Migration rehearsal local — 17/11/2026

Trạng thái: **mô hình thực thi offline đã kiểm thử, chưa phải migration live**. Phạm vi Gói A; không kết nối Supabase, đọc environment/secrets, thay draft hoặc cấp thêm quyền B2. Không tích hợp vào startup, route hoặc runtime.

## Hợp đồng đang có

`src/lib/migration-rehearsal.ts` nhận `TransactionClient` do caller inject và thuê độc quyền. Caller phải sở hữu database disposable; module không tạo connection/pool, tự tìm credential hoặc xác minh target live.

`applyRehearsalMigration(client, manifest)` nhận:

- `version`: bốn chữ số, tăng theo thứ tự lexical khi thêm migration.
- `statements`: 1–64 câu SQL **tin cậy, đã review**, mỗi câu không quá 65.536 ký tự; không phải input HTTP hoặc SQL khách hàng.
- `checksum`: SHA-256 lowercase của UTF-8 `JSON.stringify(statements)` sau khi các câu đã trim; không thay newline hoặc chuẩn hóa SQL thêm.
- `predecessor`: `null` cho lần bootstrap; các lần sau là `{ version, checksum }` đúng migration cuối trong ledger.

Transaction đặt search path `pg_catalog` và timeout 5s/2s/5s theo thứ tự statement/lock/idle-in-transaction. Bootstrap chỉ tạo schema `v2` khi chưa tồn tại, marker rehearsal riêng, bảng `v2.rehearsal_migrations` và `v2.rehearsal_control` mặc định disabled. Schema đã tồn tại nhưng không mang marker rehearsal bị từ chối; không `IF NOT EXISTS` takeover.

Migration được chạy và ghi ledger trong cùng transaction. Ledger khóa EXCLUSIVE khi đọc/quyết định/ghi; điều này là thiết kế khóa, chưa được race-test trên hai session. Replay đúng version/checksum/predecessor trả `applied: false` trước khi chạy SQL; replay migration cũ đúng vẫn hợp lệ khi đã có migration mới hơn. Version đã dùng với nội dung/predecessor khác bị từ chối; migration mới thiếu/sai predecessor hoặc version lùi cũng bị từ chối. SQL lỗi làm rollback cả DDL và ledger, kể cả schema bootstrap.

Module chặn các fragment transaction control hiển nhiên để tránh vô ý đóng transaction đang quản lý. **Regex này không phải parser hoặc SQL sandbox**, không chứng minh SQL bất kỳ chỉ chạm V2. Một artifact độc hại hoặc SQL gọi function có side effect vẫn nguy hiểm; vì thế caller không được nhận SQL từ người dùng và manifest live tương lai vẫn cần object/statement review riêng. Marker cũng chỉ nhận diện rehearsal, không chứng minh ownership/nguồn gốc trước một DB actor có quyền sửa metadata. Không dùng nó thay fresh preflight, target attestation hoặc migration ledger được review cho B2.

Không có thao tác thay `ROLLBACK` thành `COMMIT` từ `supabase/drafts/v2-isolated-schema.sql`: rehearsal dùng SQL test minh họa riêng, không đọc hoặc chuyển đổi draft đó.

## Containment giữ dữ liệu

`containRehearsal(client, runtimeRoles)` chỉ chạy trên schema rehearsal đã biết:

1. Khóa ledger; đặt control `enabled=false`, tăng containment generation.
2. Thu hồi schema privilege khỏi PUBLIC và danh sách **role V2 riêng đã review**; thu hồi EXECUTE các function trong schema V2 khỏi các role đó.
3. Commit cùng transaction; không DROP, DELETE, TRUNCATE, xóa account/object, sửa schema PUBLIC hoặc thao tác V1.

Role input giới hạn tên `v2_` + ASCII lowercase/digit/underscore, tối đa 8 tên; kiểm tra tên ngăn identifier injection và vô ý chọn `contact_writer`, nhưng **không chứng minh role đó chưa được dùng chung với V1**. Role được cấp qua membership khác, owner/BYPASSRLS, authority có thể regrant hoặc connection đang chạy cần kiểm kê/containment riêng trước live. Revoke ở đây không hứa chặn owner, hủy query đang chạy hoặc thay mọi quyền kế thừa. Control flag chưa được app đọc, nên chưa phải nút tắt runtime thật.

Giữ nguyên business rows, ledger và V1 sentinel trong test; không có rollback phá hủy schema hoặc cleanup B5. Nếu COMMIT mất phản hồi, caller phải reconcile ledger/control bằng connection mới đã xác minh; không tự retry hoặc coi ROLLBACK tiếp theo chứng minh chưa commit. Module không có retry loop.

## Bằng chứng và giới hạn

Đã quan sát RED: suite thiếu module, sau đó **6 ca behavior đều fail** khi module chỉ có stub. Sau implementation, chạy:

```text
npm.cmd test -- tests/unit/migration-rehearsal.test.ts
1 file passed, 6 tests passed
```

Đã format hai tệp TypeScript bằng Prettier; ESLint riêng hai tệp và `npm.cmd run typecheck` đều kết thúc exit 0. Full regression toàn repo do main agent tích hợp và chạy chung, không suy từ sáu ca này.

Các ca: exact replay không chạy lại SQL và giữ V1; checksum/predecessor drift; collision schema có sẵn; rollback bootstrap/DDL/ledger; manifest/transaction control không hợp lệ; containment giữ rows/ledger/V1 và thực sự từ chối SELECT của role thử nghiệm sau revoke schema usage.

PGlite 0.5.16 in-memory tạo database riêng mỗi ca; không cần PostgreSQL service hoặc Supabase. Đây là SQL execution thật trên PostgreSQL WASM **một connection**, không chứng minh concurrent bootstrap/ledger race, role/grants live, migration authority, Auth, Storage hoặc V1 thật. Không chạy nguyên schema/application migration; không có artifact apply/recovery live được phê duyệt từ kết quả này. Cả 75 tiêu chí gốc và các gate B2 còn mở giữ nguyên trạng thái evidence.

Tiếp tục theo [B2 execution proposal](b2-execution-proposal.md): hoàn thiện exact apply/recovery manifest, scoped rights/operations và native multi-connection tests; chỉ ghi target thật sau Owner cấp B2 đúng phạm vi và các gate đạt.
