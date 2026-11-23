# B3 — Phương án để Owner quyết định

Khảo sát 19/11/2026; **chỉ planning, chưa có quyền deployment/mua dịch vụ/DNS**. Không kích hoạt paid OpenAI. Baseline source `085c2c3`, B2 hoàn tất trong phạm vi loopback với Supabase thật.

## Quyết định mới của Owner — supersede đề xuất 25 USD bên dưới

Owner chọn Render, ưu tiên Singapore; mục tiêu **0 USD/tháng**. Chỉ cấp B3-01–04 cho code/config/test/resource/security review. Starter khoảng 7 USD chỉ được cân nhắc; **chưa có khoản thanh toán nào được duyệt**, không tạo service/deploy Internet/đặt hosting secrets/DNS. Đề xuất 25 USD bên dưới là lịch sử, không còn là lựa chọn được đề nghị thực thi. Xem [kết quả chuẩn bị và các gate B3-05](../evidence/b3-preparation-2026-11-19.md).

[Kết quả hiện tại 23/11](../evidence/b3-preparation-2026-11-23.md): resource local/mock khoảng 209 MiB peak RSS, chưa chứng minh Linux 512 MB/0,1 CPU; chưa GO B3-05 và chưa có URL Internet.

| Candidate hiện tại | CPU/RAM niêm yết | Điều kiện demo / quyết định |
|---|---|---|
| Render Free | 0,1 CPU / 512 MB | Chỉ candidate demo. Cần chấp nhận ngủ/wake, quota và khả năng bị suspend do traffic DB/Storage ngoài Render; chưa chứng minh fit 512 MB trên Linux |
| Starter (`0.5c-512mb`) | 0,5 CPU / 512 MB | Khoảng 7 USD compute/tháng cộng usage/thuế nếu có; giải quyết sleep/CPU, **không tăng RAM**; chỉ chọn sau approval thanh toán riêng |

[Compute hiện hành](https://render.com/docs/compute-plans), [Free limits](https://render.com/docs/free), [giá compute](https://render.com/hosting/docker). Với mục tiêu 0 USD, trước B3-05 cần kiểm tra workspace/quota/payment-method và cơ chế tránh overage; Free không đồng nghĩa mọi usage trên tài khoản luôn miễn phí. Không thêm thẻ hoặc tự nâng gói; hết quota thì chấp nhận dừng. Không dùng ping/cron để né idle sleep. Các giới hạn Free là điều kiện demo Owner cần duyệt, không phải SLA production.

## So sánh và khuyến nghị

| Nền tảng | Chạy ứng dụng | Bảo mật và ràng buộc | Chi phí tham khảo USD/tháng | Bảo trì |
|---|---|---|---|---|
| **Render trả phí — đề xuất** | Full Next.js Node server, Node 24; một instance Singapore | HTTPS quản lý; phải kiểm chứng proxy/origin/cookie, limiter và pool budget | 1 CPU/2 GB (`1c-2g`, tên cũ Standard) 25 compute; workspace Hobby 0 cộng compute/usage nếu phù hợp tài khoản | Node thường trực, dễ giới hạn ba pool hiện có; vẫn cần patch/review/monitoring |
| **Vercel Pro** | Tích hợp Next.js, Node 24; chọn function region gần DB sau xác minh | WAF/CDN; serverless cần quản lý pool lifecycle/concurrency; function request/response tối đa 4,5 MB | Từ 20, có 20 usage credit; seats/usage có thể cộng thêm, không phải trần | Ít vận hành framework; thêm kiểm chứng cold start, Auth reader, media và tổng kết nối |
| **Railway Pro** | Node/container thường trực; có Singapore; pin Node/build, một replica | Kiểm chứng TLS/proxy/secrets, health/rollback và cost control | Tối thiểu 20 có credit 20, vượt theo CPU/RAM/egress; không phải trần | Gần mô hình hiện tại; bill phụ thuộc tài nguyên thực dùng |

Nguồn chính thức: [Render compute/workspace](https://render.com/hosting/docker), [Next.js trên Render](https://render.com/docs/deploy-nextjs-app), [Render regions](https://render.com/docs/regions), [Node Render](https://render.com/docs/node-version); [Vercel pricing](https://vercel.com/pricing), [Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [function limits](https://vercel.com/docs/functions/limitations), [pool lifecycle](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package); [Railway pricing](https://railway.com/pricing), [regions](https://docs.railway.com/deployments/regions), [cost control](https://docs.railway.com/pricing/cost-control). Kiểm tra lại giá/tính năng khi Owner duyệt; chưa kiểm kê billing/quota tài khoản hosting thực tế.

Main Agent đề xuất **Render 1 CPU/2 GB, một instance Singapore, URL HTTPS `onrender.com`**, chưa mua domain. Đây là nhận định kỹ thuật, chưa benchmark: Node thường trực phù hợp ba pool `pg`, Auth reader và xử lý ảnh hiện tại. 2 GB là dự phòng đề xuất, chưa chứng minh đủ RAM dưới tải. Supabase đang ở Tokyo; cần đo latency Singapore–Tokyo, không suy ra từ bản đồ. Không tạo Render Postgres/Redis/disk: dữ liệu và private media tiếp tục ở Supabase.

Ngân sách đề nghị: **25 USD compute/tháng; mục tiêu tổng hosting ≤30 USD/tháng trước thuế**, cảnh báo dự kiến ở 25/28 USD. Mốc 30 là giới hạn Owner cần quyết định, **không phải hard cap Render được bảo đảm**. Trước provisioning phải kiểm chứng cách theo dõi/dừng usage và Owner chấp nhận rủi ro phát sinh; không đạt thì quay lại quyết định, không tự mua thêm. Workspace, build/bandwidth/phụ phí có thể cộng thêm. Supabase, thuế, domain và OpenAI không nằm trong 25 USD. [Cách tính phí Render](https://render.com/pricing).

Render có mức 7 USD/0,5 CPU/512 MB, nhưng chưa chọn vì chưa đo RAM. Render Free ngủ sau 15 phút không traffic, wake khoảng một phút nên không đề xuất cho demo ổn định. Vercel Hobby giới hạn personal/non-commercial; không tự kết luận website doanh nghiệp đủ điều kiện chỉ vì là demo. Static export không đáp ứng API/CMS/session server hiện có. [Render Free](https://render.com/docs/free), [Vercel terms](https://vercel.com/legal/terms), [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting).

## Những việc phải hoàn thiện trước deployment

Các phát hiện từ source hiện tại không phải lỗi của B2 loopback:

1. `src/lib/runtime.ts` chặn `VERCEL/NETLIFY/RENDER` và Host/origin ngoài loopback. Cần hosted opt-in riêng, exact canonical HTTPS origin; không xóa guard hoặc giấu biến platform để vượt chặn, không wildcard preview domains.
2. `src/lib/auth-runtime.ts` dùng trustedClient `loopback`. Cần policy IP/proxy của host có tài liệu và test chống spoof X-Forwarded-For; limiter login/account/contact/chat dùng đúng scope, không gom toàn Internet vào literal loopback. Thiếu client identity đáng tin phải có hành vi fail-closed rõ ràng.
3. Login/logout đặt Secure theo protocol request URL. Phải chứng minh cookie HttpOnly/Secure/SameSite qua reverse proxy HTTPS, CSRF/Origin ở API và Server Actions nếu dùng, private cache đúng. CORS không thay xác thực.
4. `package.json` start bind `127.0.0.1`; cần script hosted riêng bind `0.0.0.0:$PORT`, giữ local profile. `npm ci` + build theo lockfile, pin patch Node 24 đã kiểm thử. Review patch/security dependency trước release, không tự nâng latest. [Render bind/port](https://render.com/docs/web-services).
5. Ba pool `max: 2` = **6 kết nối client/tiến trình**, không phải toàn website. Hai release overlap có thể 12, cộng loopback/probe và backend overhead. Kiểm kê cả pooler client limit và server pool size/quota đúng project, giữ một instance/no autoscale tới khi có số đo. Giữ Session pooler 5432/TLS/CA đã kiểm chứng; không tự đổi transaction 6543. [Supabase modes](https://supabase.com/docs/guides/database/connecting-to-postgres).
6. Media `sharp` + Storage verify/finalize cần thử ảnh sát 2 MiB cộng multipart, RAM và timeout toàn luồng. Receipt memory không phải cơ chế phân tán: không tách upload/finalize sang worker khác rồi giả định receipt còn. Không dùng disk ephemeral lưu nghiệp vụ. Test cache không trả draft/hidden/trash hoặc private preview.
7. Thêm health/readiness không lộ config/PII, không ghi DB hoặc gây dồn probe Auth/DB; phải có đường đi hợp lệ qua origin guard. Quan sát 5xx, latency, RAM, pool waits và provider errors qua sanitized logs. Giữ noindex; noindex không phải access control. [Render health](https://render.com/docs/health-checks).

## Secrets — chỉ tên biến, không giá trị

Sau khi có quyền B3, đưa từng runtime secret cần thiết qua secret manager/dashboard/API chính thức từ máy; không upload `.env.local`, không gửi chat hoặc commit/image. Không đọc credentials trong đợt planning. Nếu host cấp secrets cả build/runtime, chỉ build code đã review; PR/preview không tin cậy không nhận secrets live. Kiểm tra leak ở build logs, bundle, source map, error và CLI output.

| Nhóm | Tên biến hiện tại | Yêu cầu |
|---|---|---|
| Profile/target | `APP_MODE`, `V2_LIVE_APPROVED`, `V2_TARGET_FINGERPRINT`, `V2_DATABASE_HOST`, `V2_SUPABASE_URL`, `V2_MEDIA_BUCKET` | Supabase thật, fingerprint `bcfd609e681801d3`, private `v2-media`; hosted origin/opt-in sẽ được thiết kế, chưa có config giả được coi đã chạy |
| DB | `V2_PUBLIC_DATABASE_URL`, `V2_ADMIN_DATABASE_URL`, `V2_SESSION_DATABASE_URL`, `V2_DATABASE_CA` | Ba runtime role tối thiểu, TLS rejectUnauthorized/CA; không owner/postgres/provisioning/service_role |
| Session/limiter | `V2_SESSION_ACTIVE_KEY_VERSION`, `V2_SESSION_KEYS_JSON`, `V2_LIMITER_KEYS_JSON` | Khóa ổn định, khác nhau, versioned, tương thích release cũ/mới; không sinh lại lúc deploy |
| Contact | `V2_CONTACT_HMAC_VERSION`, `V2_CONTACT_HMAC_KEY` | Không xoay tùy tiện làm mất nhận diện replay cũ |
| Auth/media | `V2_SUPABASE_PUBLISHABLE_KEY`, `V2_ADMIN_SUBJECT`, `V2_MEDIA_READER_SUBJECT`, `V2_MEDIA_READER_EMAIL`, `V2_MEDIA_READER_PASSWORD` | Chỉ server; reader riêng, admin subject allowlist; không admin password runtime |

Không chuyển CLI token, `.env.b2-provisioning.local`, admin Auth password, provisioning DSN, service_role, OpenAI key lên host. `V2_ADMIN_EMAIL` không thay subject binding. Không đổi Auth settings dùng chung V1/bật signup. Preview dùng mock/local hoặc target test được duyệt riêng; không tự tạo Supabase project hay cấp production secrets cho PR.

## Postdeployment và rollback

Theo [kế hoạch B3](../../tasks/b3.md): HTTPS/browser/Auth/CSRF/quyền, CMS M2, contact concurrency, media/cache, restart và rollback rehearsal; URL trả 200 chưa đủ nghiệm thu. Canary synthetic có nhãn, giữ evidence; không hard-delete/B5 hoặc sửa V1.

Rollback về **release B3 đã tốt trên host**, không commit B2 đang chặn hosting. Ghi release ID/commit/checksum artifact/lockfile, config version, tên/version secret (không giá trị), health path/runtime. Render rollback dùng artifact còn retention; env trực tiếp có thể theo deploy cũ, env group dùng giá trị hiện tại, platform runtime có thể thay đổi. Phải đối chiếu actual config, không giả định rollback chỉ đổi code. [Render rollback](https://render.com/docs/rollbacks).

Rò quyền/secret/dữ liệu: đóng ingress hoặc maintenance không truy cập nghiệp vụ, chặn mutations và báo Owner; compromise cần containment/rotation đúng quyền, code rollback không chữa lộ khóa. Lỗi chức năng: tắt auto-deploy, chọn known-good artifact với keyring tương thích, smoke/readback. Lần deploy đầu chưa có known-good Internet release: đóng ingress/maintenance, dùng demo loopback có nhãn; không fallback mock trên production URL. Không down-migrate/reset/restore đè DB hoặc xóa V1.

## Quyết định cần Owner

Chọn host/gói/budget/region và cấp quyền B3 cho provisioning một service V2, runtime secrets, deployment/test/rollback theo kế hoạch; chưa bao gồm domain/DNS, nâng gói/quyền DB, B4/B5. Hiện chưa có account/service ID/URL cấp thật hay artifact B3 đã kiểm thử, không bịa target/checksum. Khi được duyệt, chuẩn bị release, vượt gate, ghi execution record bind artifact/config/target trước thao tác host. Thiếu quyền hoặc còn blocker thì dừng đúng phần phụ thuộc.
