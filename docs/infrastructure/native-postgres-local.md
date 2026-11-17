# PostgreSQL native dùng một lần cho kiểm thử local — 17/11/2026

**Cập nhật sau khảo sát:** main đã tải portable17.12 vào workspace, kiểm tra version, tạo cluster disposable SCRAM trên loopback15432, chạy5ca native và shutdown sạch bằng pg_ctl. [Evidence](../evidence/b2-adapters-native-2026-11-17.md). Các dòng “chưa thực hiện” bên dưới ghi đúng thời điểm khảo sát ban đầu, không còn là trạng thái hiện hành. Không cài service hoặc kết nối Supabase.

**Chỉ khảo sát và đề xuất; chưa tải binary, init cluster, khởi động server hoặc chạy kiểm thử native trong công việc này.** Không đọc `.env.local`, không kết nối Supabase, không cài global/Windows service hoặc sửa cấu hình hệ thống. Gói A cho phép kiểm thử local; B2 vẫn chưa cấp và không cần dùng Supabase thật để kiểm thử nhiều connection local.

## Kết quả kiểm tra thực tế

| Phạm vi đã kiểm tra | Kết quả |
| --- | --- |
| `Get-Command postgres,psql,pg_ctl,initdb,docker` | Không tìm thấy cả5 executable trong PATH phiên này |
| Danh sách file trong `.cache/` và `.artifacts/`, kể cả ignored/hidden | Không tìm thấy executable5 tên trên hoặc archive `postgresql*.zip/.exe` |
| `C:\Program Files\PostgreSQL` và `C:\Program Files\Docker\Docker\resources\bin\docker.exe` | Không có kết quả ở các vị trí cụ thể này; không chứng minh mọi vị trí khác đều không có |
| `.artifacts/pg-downloads.html` | Có cached HTML EDB; trích riêng mục17.12, Windows x86-64, không dump toàn trang |
| PGlite hiện có | Engine nhúng phục vụ test SQL hiện tại; không thay native PostgreSQL nhiều session |

Không kết luận máy hoàn toàn không có PostgreSQL/Docker. Chưa quét toàn bộ ổ đĩa, registry, tài khoản khác hoặc chương trình cài ở đường dẫn riêng.

## Nguồn binary khả thi

[Trang Windows chính thức của PostgreSQL](https://www.postgresql.org/download/windows/) dẫn tới EDB và cho biết có archive binary không cần installer. [Trang EDB binaries](https://www.enterprisedb.com/download-postgresql-binaries) hiện liệt kê17.12; cached HTML có liên kết Windows x86-64: [EDB file1260667](https://sbp.enterprisedb.com/getfile.jsp?fileid=1260667). Đã đối chiếu trang nguồn ngày17/11/2026, **chưa kiểm tra response/redirect/hash/chữ ký của file tải**. Không dùng các archive9.x xuất hiện ở phần legacy.

Chọn major17 để gần inventory Supabase17.11; patch17.12 không tự chứng minh mọi extension/cấu hình/provider giống Supabase. Phải ghi phiên bản thực từ `postgres --version`, nguồn/redirect và SHA-256 sau tải; hash tự tính chỉ giúp cố định artifact, không thay checksum/chữ ký được nhà phát hành xác minh.

## Đường đi local ngắn nhất — chưa thực hiện

1. Tải archive đã rà nguồn vào `.cache/`, giải nén trong `.cache/postgresql-17.12/`. Kiểm tra archive entry không thoát thư mục đích, đối chiếu hash/chữ ký khi nhà phát hành có; không chạy installer/StackBuilder. Gọi binary bằng absolute path, không sửa PATH toàn hệ thống. Nếu thiếu Visual C++ runtime/DLL hoặc Windows từ chối chạy, ghi lỗi và dừng phần phụ thuộc; không tự cài runtime global.
2. Tạo cluster mới ở `.artifacts/native-pg/data/`, log ở `.artifacts/native-pg/`. Xác minh đường dẫn nằm trong V2 và thư mục data chưa chứa cluster khác. Dùng user Windows hiện tại, không elevation. Bootstrap role local chỉ dùng dựng fixture/test; không đưa quyền bootstrap vào runtime ứng dụng. Chỉ dữ liệu tổng hợp và tên schema/role local, không copy credential V1 hoặc dữ liệu thật.
3. Tạo mật khẩu ngẫu nhiên cho cluster thử bằng helper local, giữ trong file ignored chỉ user hiện tại truy cập, không log/in command argument/in Git. Theo [initdb17](https://www.postgresql.org/docs/17/app-initdb.html), dùng `--pwfile` và `--auth-host=scram-sha-256`; xác định local auth phù hợp Windows thay vì mặc định `trust`. Không đưa mật khẩu mẫu cố định vào hướng dẫn.
4. Kiểm tra một cổng trống, đề xuất15432; không kill process đang giữ cổng. Chỉ bind `127.0.0.1`, `max_connections` đủ cho test, timeouts hữu hạn. Ví dụ options server: `-h 127.0.0.1 -p 15432 -c max_connections=12`; cấu hình HBA chỉ cho loopback và cơ chế xác thực đã chọn. Xác minh địa chỉ listener sau start, không dùng `0.0.0.0`/`*`. [Tài liệu listen_addresses/port](https://www.postgresql.org/docs/17/runtime-config-connection.html) mô tả phạm vi lắng nghe.
5. Dùng [pg_ctl17](https://www.postgresql.org/docs/17/app-pg-ctl.html) với `-D` đúng cluster, `-l` log ignored, `-w -t 30` và options trên; không `register` service. Nếu dùng `Start-Process`, đặt `-WindowStyle Hidden`. Quản lý vòng đời bằng đúng data directory/PID do runner tạo, không dừng PostgreSQL khác.
6. Runner Node dùng gói `pg` đã có, hard-code allowlist loopback/customport/database thử; nhận mật khẩu qua boundary không in/log. Không đọc biến kết nối Supabase hay `.env.local` và không cho fallback tới remote. Tạo ít nhất hai `pg.Client` độc lập; assert `pg_backend_pid()` khác nhau trước khi tuyên bố test concurrency.
7. Dựng schema/fixture/role cần thiết trong database disposable. SQL draft hiện có vẫn được giữ nguyên tính chất draft `ROLLBACK`; test có thể tạo bản sao chuỗi local để kiểm tra, không tự chuyển thành migration live. Dùng role không owner cho ca quyền/negative tests; bootstrap role chỉ dựng môi trường. Rà transaction helper hiện có trước tái sử dụng để không bỏ validation/authority của ứng dụng.
8. Kết thúc bằng `pg_ctl stop -D <đúng data directory> -m fast -w -t 30`, kiểm tra process/listener đã đóng. Có thể giữ cluster/artifact ignored để điều tra, không cần xóa. Nếu dọn local sau đó, xác minh lại absolute target nằm trong V2 trước thao tác recursive; B5 live không bị mở rộng bởi việc dừng cluster thử.

## Bộ bằng chứng cần tạo sau khi thực hiện

- Version/source/hash binary, OS/kiến trúc thực, bind loopback/port, hai backend PID, lệnh test và thời điểm; không có secret hay dữ liệu cá nhân.
- Hai publish cùng expected version: chỉ một commit, một conflict; revision/pointer/draft không bị ghi đè ngoài ý muốn.
- Publish/hide/trash tranh chấp với submit: snapshot chỉ lấy revision hợp lệ trong transaction, hoặc yêu cầu recheck; không tạo snapshot trộn phiên bản.
- Hai submit cùng idempotency key/payload: một yêu cầu, cùng receipt; key khác payload bị conflict. Bounded wait/timeout và rollback không để trạng thái dở dang.
- Kiểm tra session/refresh fencing và budget reservation đồng thời khi đã có operation thực; không báo PASS cho helper chưa được viết. Không gọi provider hoặc OpenAI thật.
- Mô phỏng mất phản hồi sau commit và replay; crash/restart cần testcase riêng nếu muốn chứng minh recovery, không suy từ clean stop.
- Sentinel V1 giả trong database thử không đổi. Sentinel này **không** thay metadata/grants/default privileges/V1 regression thật trên project đã được cấp B2.

PostgreSQL local nhiều connection có thể đóng gate locking/transaction local. Nó vẫn không xác minh Supabase Auth, Storage, RLS/grants dự án thật, pooler, serverless hosting hoặc chi phí OpenAI. Không thay đổi75 tiêu chí gốc hoặc20 tiêu chí M2.

**Hành động tiếp theo ngắn nhất:** rà response/redirect của archive17.12 Windows x86-64 từ nguồn EDB trên, tải/kiểm tra vào cache workspace rồi chạy thử `postgres --version`. Chỉ sau khi binary chạy được mới dựng disposable cluster và multi-connection runner; không cần cài hệ thống hoặc chờ B2 cho bước local này.
