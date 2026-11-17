# B2 local adapters và PostgreSQL native — 17/11/2026

## Phạm vi

Gói A, không Supabase/Auth/Storage live, không hosting hoặc API trả phí. Không ra lệnh restart/stop server3000, không sửa state singleton đang giữ mock của Owner. Không đổi 75 tiêu chí hoặc tự mở live mode.

## Các lát cắt mới

- `postgres-runtime.ts`: thuê connection độc quyền, kiểm tra current/session role, từ chối superuser/BYPASSRLS/CREATEROLE/CREATEDB/replication và membership owner được cấu hình; dispose khi lỗi, không retry/fallback, không lộ lỗi DB thô. Đây là lớp lease, chưa phải DAL/ACL đầy đủ; caller phải có TLS/timeout/pool và operation authorization đúng.
- [Migration rehearsal](../infrastructure/migration-rehearsal.md): checksum/version/predecessor, ledger, schema collision guard, atomic apply/exact replay; containment disable/revoke giữ rows/ledger/V1. Chỉ nhận artifact SQL tin cậy, không SQL sandbox hoặc live runner.
- [Provider adapters](../infrastructure/provider-adapters-local.md): Auth verify qua getUser, designated subject, local signout; private Storage immutable UUID key/no-upsert, authenticated download. Chưa durable session/AEAD/refresh fencing/limiter/stream cap hoặc Storage authority thật.

## Engine native

Nguồn archive: EDB Windows17.12 x64 được PostgreSQL official download page dẫn tới, fileid1260667. Tải bằng HTTPS vào `.cache/postgres-download`, SHA256 archive hoàn chỉnh:

`a2cd8a774389347b70be7748ac4a37ef43cb6ee539c5fc3e85ae264b15e4a04c`

Kích thước386263884bytes. Chỉ extract1600entries thuộc bin/lib/share sau kiểm tra resolved path trong `.cache/postgresql-17.12`. `postgres --version`: PostgreSQL17.12. Hash xác định artifact đã dùng, không phải chữ ký nhà phát hành.

Cluster `.artifacts/native-pg/data`, chỉ127.0.0.1:15432, database `v2_local_rehearsal`, SCRAM và credential ngẫu nhiên trong ignored artifact, không in password. Không cài global/service. Initdb báo restricted-token warning trong sandbox nhưng exit0; startup và SQL thực xác nhận engine hoạt động. Cluster đã shutdown sạch bằng pg_ctl sau kiểm thử.

Suite riêng `npx vitest run --config vitest.postgres.config.mts` không đọc env/DSN; host/port/database cố định cho cluster disposable. Ba pg.Client có backend PID khác nhau; observer kiểm tra pg_stat_activity wait_event_type=Lock trước mở commit barrier. Barrier có timeout, theo dõi failure và cleanup. Database dùng một lần được tạo lại giữa các lần chạy; roles thử chỉ ở cluster disposable. Không đụng state server3000 hoặc Supabase.

## Kết quả concurrency

| Ca | Quan sát/invariant | Kết quả |
|---|---|---|
| C01 | Hai publish cùng version: một revision, writer sau VERSION_CONFLICT | PASS |
| C04 | Submit đợi publication mới: SERVICE_CHANGED revision2, không contact | PASS sau sửa |
| C05-hide | Submit đợi hide commit: SERVICE_UNAVAILABLE, không contact; sentinel V1 local nguyên | PASS |
| C06 | Hai submit cùng key/payload: đúng một contact, cùng receipt | PASS |
| C07 | Key trùng/payload khác: loser conflict, winner/snapshot không đổi | PASS |

Lần đầu **3PASS/1FAIL**, C04 trả SERVICE_UNAVAILABLE thay vì SERVICE_CHANGED: publication JOIN giữ snapshot statement cũ khi chờ identity lock. Sửa transaction: khóa identity FOR SHARE trước, đọc publication bằng statement READ COMMITTED tiếp theo; share lock giữ revision/lifecycle ổn định đến COMMIT. Không giảm assertion. Sau sửa4/4PASS; bổ sung C07 và chạy lại database mới: **5/5PASS**,2.68s. Một lượt setup trung gian fail vì role cluster tồn tại sau recreate database; fixture nay kiểm tra/tạo role riêng trong cluster disposable. Không tính lượt setup lỗi thành PASS.

Reviewer độc lập b2_core_package xác nhận SQL ordering/replay và barrier không còn blocker trong phạm vi review. Chưa có authority runtime trong native suite: bootstrap owner phục vụ mô hình transaction, **không chứng minh least privilege/RLS live**.

Unit local: **157/157,22files PASS**, lint/typecheck PASS sau SQL fix; lượt full regression hoàn tất cùng đợt chạy5native. Các gate C02/C03/C08–C13, C05-trash/reverse ordering, COMMIT mất ACK/process crash và runtime permission vẫn chưa đóng. Chưa chạy production build/toàn bộ E2E lần này để tránh thay build output của server đang giữ dữ liệu Owner; không thay đổi route app hoặc bật live mode.

## Đường găng còn lại

Create/save/slug reconciliation/contact-admin SQL; durable session/AEAD/refresh fencing/shared limiter; private media permission/streaming/finalize recovery; exact application migration/ACL/recovery manifest; fresh B1 metadata và kiểm chứng target/provider. Rehearsal không thay migration application, SDK-compatible fake boundary không thay provider thật.

Chưa trình manifest B2 cuối như thể đã sẵn sàng. Khi các gate local đạt mới freeze danh sách operation/object/target/hash/recovery và trình đúng quyền cần thiết. Không cần Owner xác nhận lại kiến trúc; chưa xin thêm quyền ghi ở checkpoint này. Mốc19/11 giữ nguyên; live còn phụ thuộc cả code và quyền, không chỉ credential.
