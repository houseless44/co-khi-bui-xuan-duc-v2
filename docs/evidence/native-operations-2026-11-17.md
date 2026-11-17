# Native PostgreSQL stored-operation concurrency — 17/11/2026

Phạm vi **local Gói A**, không Supabase live hoặc tài nguyên V1 thật. Suite mới: `tests/integration/native-operations.test.ts`; cấu hình riêng `vitest.operations.config.mts`, không chạy ngầm trong unit suite.

## Target và authority

- Chỉ loopback `127.0.0.1:15432`; không đọc `.env`/`DATABASE_URL` hoặc nhận tùy chọn host.
- Kiểm `cluster_name='v2-disposable-native'`, database/role trước DDL. Tạo strict database `v2_local_operations`: database có sẵn thì fail, không adopt/reset. Cluster local do main quản lý; suite không khởi động/dừng server và không tác động cổng 3000.
- Bootstrap owner chỉ cài các bản sao test của base/authority/content-operation draft và seed synthetic. Ba draft nguyên bản vẫn kết thúc `ROLLBACK`; test-only copy được commit vào database disposable. V2 role name collision phải fail; chỉ các role fixture `anon`/`authenticated`/`service_role` được chấp nhận đã có trong cluster local.
- Hai client A/B login thật bằng `v2_admin_runtime`, password ngẫu nhiên mới chỉ trong memory. Xác minh current/session role, không superuser/BYPASSRLS/create-role/create-db, không membership function/table owner; raw business table và V1 sentinel SELECT bị từ chối. Observer thứ ba có PID riêng để kiểm lock/invariants. Ca C08b dùng `v2_public_runtime` login với password khác, không SELECT contact table.
- Bootstrap secret chỉ được đọc từ file ignored thuộc cluster local để xác thực owner; không in/copy giá trị vào report/file/source. SQL ALTER ROLE fixture có chứa password trong memory nên setup lỗi chỉ ghi mã đã sanitize, không driver context.

Đây là database/role thật nhưng fixture Auth vẫn synthetic, không Supabase Auth hoặc trình duyệt. Owner observer không được dùng làm authority cho các operation concurrency A/B.

## Ca kiểm thử và quan sát

| Ca | Lịch thực thi | Kết quả bắt buộc | Bằng chứng hiện tại |
|---|---|---|---|
| C02 | A save trong transaction giữ identity lock; B publish stale version chờ | B `40001`; draft đã sửa chưa public; publish lại đúng version tạo publication nhất quán | Native PASS, đợt 7 ca |
| C03a | A create chưa commit giữ slug claim; B create cùng slug | Một identity/claim commit; B `23505`, không draft/orphan thứ hai | Native PASS, đợt 7 ca |
| C03b | Service đã publish; A save slug mới chưa commit; B create trùng slug mới | B `23505`; draft mới và publication cũ đều giữ quyền slug cần thiết | Native PASS, đợt 7 ca |
| C09 | A cập nhật trạng thái contact giữ row lock; B cập nhật cùng expected version | B `40001`; chỉ status/version đổi, snapshot/receipt/customer content giữ nguyên | Native PASS, đợt 7 ca |
| C13 | A giữ identity; B save với `lock_timeout=350ms` | Quan sát lock wait thật rồi B `55P03`; rollback; cùng connection B tiếp tục save đúng version | Native PASS, đợt 7 ca |
| C08a | Terminate PID admin connection thật khi create chưa COMMIT | Không identity/claim tentative còn lại; connection mới dùng lại slug được | Native PASS: backend termination thật |
| C08b | Public submit COMMIT thật; sau đó inject lỗi ACK ở app test | Replay cùng key/payload trả cùng receipt, đúng một request/claim | Native PASS: lỗi ACK tầng app được inject |

A/B transaction mở rõ ràng sau khi operation A đã giữ khóa; B được gắn outcome handler ngay khi tạo promise. Observer thấy `pg_stat_activity.wait_event_type='Lock'` trước khi A commit. Poll lock tối đa 1.5s; query/connect timeout riêng và `afterEach` rollback, `afterAll` đóng mọi client bằng allSettled. Không dùng Promise.all trên một connection để gọi đây là concurrency.

C08a dùng `pg_terminate_backend` thật chỉ trên PID được lấy từ connection fixture; listener xử lý connection error dự kiến. C08b **không tuyên bố mất ACK trên wire thực**: test nhận COMMIT từ PostgreSQL rồi cố ý bỏ kết quả ở tầng app để kiểm replay sau kết quả không được giao cho caller. Không gộp injection này với bằng chứng crash/transport thực.

## Lệnh và kết quả

```text
npx.cmd vitest run --config vitest.operations.config.mts
```

Đợt chạy đầu: **1 file, 5/5 PASS**, duration 5.95s, gồm C02/C03a/C03b/C09/C13. Mã SQL tiếp tục được main hoàn thiện trong cùng đợt nên kết quả này không tự xác nhận mọi byte của artifact cuối. Suite mở rộng in duy nhất SHA-256 ba SQL artifact tại thời điểm load để đối chiếu bản rerun cuối; không in password/session bindings hoặc contact contents.

Đợt chạy mở rộng ngày 17/11 do main thực hiện sau khi kiểm cluster guard và reset đúng fixture local: **1 file, 7/7 PASS**, gồm thêm C08a/C08b. Kết quả được main cung cấp để cập nhật bản ghi này; không có lần chạy live hoặc lần chạy native bổ sung trong tác vụ cập nhật tài liệu. Không suy việc COMMIT thật + ACK injection thành bằng chứng mất ACK trên transport thật.

Rerun cần database mới và V2 fixture roles không collision. **Không tự xóa/nhận một database đã tồn tại**. Main phải kiểm cluster guard và chỉ reset fixture local chính xác do đợt test này tạo, rồi mới chạy lại. Không dùng live B5 cleanup cho tác vụ local này.

## Chưa được chứng minh

Native tests không chứng minh Supabase live grants/default policies, provider Auth/refresh, Storage identity/policy, V1 khách thật, hosting hoặc AI trả phí. C08a mới chấm dứt một backend trước COMMIT, không phải crash/restart toàn cluster; C08b là injection tầng app. Các ca C10/C11/C12 và toàn bộ migration manifest live còn gate riêng. Không đóng 75 tiêu chí gốc hoặc nghiệm thu live chỉ dựa trên suite này.
