# B3 Render — kết quả chuẩn bị trình Owner, 23/11/2026

**Superseded về authority:** Owner sau đó duyệt triển khai một demo Render Free, giảm các gate nâng cao. [Quyền mới và checklist tối thiểu](../infrastructure/b3-academic-demo-authorization-2026-11-23.md). Các kết quả và nhận xét dưới đây giữ làm checkpoint lịch sử; không còn coi independent review/Linux benchmark trước deploy là gate bắt buộc của demo. Login Render và repository nguồn vẫn là điều kiện access cần có.

**Trạng thái: candidate local đã chuẩn bị; chưa GO B3-05, chưa có URL Internet.** Owner chỉ cấp B3-01–04: code/config/tests/resource/security review. Chọn Render, ưu tiên Singapore, mục tiêu 0 USD; Starter 7 USD chỉ cân nhắc, chưa thanh toán; không duyệt 25 USD. Không tạo service kể cả Free, đặt hosting secrets, deployment, DNS hoặc paid OpenAI trong đợt này.

## Kết quả và giới hạn tài nguyên

Lệnh `node scripts/measure-b3-resources.mjs --requests=24 --concurrency=1` dựng production build trong bản copy cô lập không `.env`, chạy Node Next.js + native sharp cùng một process, HTTP loopback và workload ảnh. Receipt gốc: `.artifacts/b3-resources-1795413162926-6b833dac/report.json` (23/11, 05:52:42–05:54:33 UTC). [Receipt đã khử thông tin máy](../infrastructure/b3-resource-assessment-2026-11-23.json) giữ số đo và giới hạn.

| Chỉ số đã đo                          | Kết quả                                                                                             |
| ------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Môi trường                            | Windows, Node 24.8.0, mock isolated; không live provider                                            |
| RSS peak sampled / process high-water | 219.250.688 / 219.291.648 bytes, khoảng 209,09 / 209,13 MiB                                         |
| HTTP `/`, 24 request, một luồng       | p50 75,69 ms; p95 187,13 ms; max 1.135,24 ms                                                        |
| Ảnh                                   | PNG đúng 2 MiB, 5.000×4.000 px/20MP với metadata padding; thêm JPEG entropy cao 3MP/1.451.304 bytes |
| Hai lần decode/resize/WebP            | 846,51 và 1.333,71 ms; đây là hai mẫu, không phải percentile tin cậy cho tải thực                   |
| Enforced Linux memory/CPU             | Chưa đo; không Docker CLI/Linux cgroup trong môi trường hiện tại                                    |

**Kết luận tài nguyên của Main:** số đo Windows/mock cho thấy Free đáng thử nghiệm demo; chưa chứng nhận fit 512 MB. RSS không phải tổng container memory; không gồm build, OS, sampler, DB/TLS pool live, Auth/Storage latency hoặc release overlap. Workload ảnh chạy pipeline trực tiếp, không phải end-to-end upload route. Chưa đo cold wake hoặc giới hạn 0,1 CPU. Không dùng 24 mẫu này để đóng điều kiện live 100 mẫu/10 phút của kế hoạch.

Nguồn Render kiểm tra lại 23/11: [Free 0,1 CPU/512 MB và Starter 0,5 CPU/512 MB](https://render.com/docs/compute-plans), [Singapore](https://render.com/docs/regions), [Free limits](https://render.com/docs/free). Starter **không tăng RAM**: chỉ cân nhắc nếu CPU/sleep là nút thắt, sau approval thanh toán. Nếu 512 MB không đủ thì cả hai chưa phù hợp, không tự nâng 25 USD.

Free có idle sleep sau 15 phút, wake khoảng một phút; quota 750 giờ chung workspace, bandwidth/build quota và khả năng suspend do outbound DB/API/Storage. Điều kiện mục tiêu 0 USD: kiểm kê billing/payment method/usage trước provisioning, không thêm thẻ/nâng gói, chấp nhận dừng khi quota hết; không ping/cron né sleep. Không bảo đảm mọi usage của một workspace có payment method đều miễn phí. Đây là demo có điều kiện, không production SLA.

## Mã/cấu hình đã chuẩn bị

Xem [chi tiết lát cắt 19/11](b3-preparation-2026-11-19.md). Hosted runtime chỉ kích hoạt khi service ID/hostname/canonical HTTPS origin khớp cùng explicit opt-in; không suy quyền từ biến `RENDER`, không hosted mock. Raw Host/Origin guard không tin forwarded headers; cookie Secure ngay cả sau TLS termination. Body bytes/deadline 10 giây, fixed admission contact/chat/media, không unbounded map theo header.

Policy `global-demo` là **candidate cần quyết định**: durable service-wide login 10 attempts/15 phút cộng account budget, không dùng IP chưa được chứng minh chống spoof. Nó chặn bypass bằng header nhưng có thể cho người ngoài làm cạn budget chung, ảnh hưởng admin. Không coi policy này tương đương gate per-IP của ADR. Admission contact/chat/media là in-memory mỗi process, reset khi restart; không distributed, không cho autoscale. Cần Owner chấp nhận rõ giới hạn demo hoặc hoàn tất policy proxy/per-IP trước B3-05.

Health readiness chỉ kiểm tra config, không probe DB/Auth/Storage hoặc ghi dữ liệu trên mỗi request; no-store và lỗi không lộ config. `start:hosted` có activation/PORT/service guard, bind 0.0.0.0, forward signals đến đúng child; Linux drain/transactions chưa chứng minh. [Blueprint Free](../infrastructure/render-free.blueprint.yaml) đặt ở docs, auto deploy off, một instance Singapore, không tạo DB/disk/DNS, chỉ tên biến secrets. Pin Node 24.8.0 hiện phản ánh môi trường Windows đã thử, **không thay thế review/pin patch Linux bảo mật trước release**.

## Quality/evidence

| Gate                      | Kết quả thực tế                                                                                                                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full unit                 | `npm test -- --maxWorkers=1`: **351/351**, 55/55 files, 231,67 giây, không skip                                                                                                                   |
| TDD                       | Hosted guard RED 4 failures trước code → GREEN; admission/body test trước implementation → GREEN; toàn bộ có trong full suite                                                                     |
| Typecheck/lint            | Đạt sau sửa annotation ArrayBuffer của bytes media; mã lỗi media cũ được giữ                                                                                                                      |
| Production build/resource | Đạt trong isolated measurement run nêu trên                                                                                                                                                       |
| Production audit 23/11    | 0 vulnerability ở tất cả severity; không upgrade dependency/lockfile                                                                                                                              |
| Client boundary scan      | Không thấy sáu tên biến DB/session/reader/provisioning được kiểm tra trong `.next/static`; isolated app không có `.env*`. Đây là kiểm tra giới hạn, không tuyên bố phát hiện mọi secret có thể có |
| Browser regression | **40/40** (23+17), no retries/skips/flaky; isolated production build; `.artifacts/e2e-isolated-1795413320165-e30ef73d/shard-{1,2}.json` |
| Review                    | Main tự rà soát origin/authority/cookie/body/admission, tooling isolation và config; independent review **chưa có kết quả** do usage limit của sub-agent Nash                                     |

Các lần thất bại được giữ: full suite default workers và maxWorkers=2 có hook timeouts; focused migration có một hook timeout rồi đạt 6/6 khi chạy riêng, không đổi timeout/assertions. Chưa có bằng chứng đủ để khẳng định nguyên nhân OS cụ thể. Full suite tuần tự cuối đạt toàn bộ. Resource run `.artifacts/b3-resources-1795413050475-66672b27/report.json` thất bại trong bản copy trước khi sửa annotation; không dùng kết quả đó làm số đo. Hai resource receipt lịch sử 19/11 gồm một measured/one failed cũng giữ nguyên, không thay cho receipt 23/11.

Sub-agent Kuhn tạo tooling nhưng dừng usage limit trước handoff; Main tiếp quản, đọc source, chạy kiểm thử và đo thực tế. Nash không trả review, không ghi là đã approved. Không đọc/đưa runtime credentials thật vào report hoặc Git; Playwright config đã tránh đọc `.env.local` khi runner cung cấp đủ hai synthetic credentials. Server/build/state thuộc ignored `.artifacts`, không dùng hoặc stop server Owner.

## Phương án B3-05 để quyết định sau gate

Kiểm tra cuối: 49 liên kết nội bộ trong bảy file tài liệu/task đều tồn tại; original matrix vẫn đúng 75 ID duy nhất. Free YAML parse bằng `js-yaml` đạt, đúng Free/Singapore/auto deploy off, 26 env keys không trùng; đây không phải provider API/schema validation hoặc apply. [Source/authority receipt](../infrastructure/b3-preparation-receipt-2026-11-23.json) lưu checksum canonical LF của 23 file source/test/config và trạng thái gate, không phải deployment manifest đã duyệt. Các file Owner thay đổi trước phiên (`next-env.d.ts`, M2 evidence, skills) giữ nguyên ngoài commit này.

Candidate cuối cho lần thử: **một Render Free Web Service tại Singapore**, platform HTTPS subdomain, auto-deploy off, Supabase B2 hiện tại, không domain/DNS/disk/DB mới, không payment. Không tự chọn Starter khi Free lỗi. Tạo service có thể bắt đầu deployment ngay dù auto deploy off: trước thao tác đó cần quyền B3-05 phù hợp, workspace/repo/name/release cụ thể và kiểm tra billing. Service ID/hostname do provider cấp phải đối chiếu và bind trước activation; không giả đã có target thật.

Execution order: gate code/review/Linux/quota → Owner B3-05 quyết định → ghi release/artifact/config inventory → tạo service Free fail-closed nếu chưa bind → bind target/secret versions qua kênh an toàn → health config + HTTPS/provider smoke → canary matrix/restart/rollback → nghiệm thu. Không dùng owner/provisioning/service_role/CLI/admin password/OpenAI key làm runtime. Giữ keyring/HMAC cũ tương thích; không generate lại lúc deploy.

**Còn chặn GO:** independent security review, Linux 512 MB/CPU và drain test, policy client được chấp nhận/kiểm chứng, account/billing/quota và target binding đúng quyền. Mỗi process tối đa sáu client DB; overlap hai release có thể 12 cộng loopback/probe, cần cả client limit lẫn backend pool capacity. Không suy quota từ max2 mỗi pool.

Sau khi có quyền và đạt gate, kiểm thử HTTPS/cookie/CSRF/Auth/RLS/media-cache/contact concurrency/durability theo [matrix](../../tasks/b3.md). Rollback về B3 artifact known-good còn retention và config/key versions tương thích; lần đầu chưa có release tốt thì maintenance/đóng ingress. Free giữ ít artifact rollback hơn paid; xác minh retention và env behavior, không reset/down-migrate/restore đè Supabase, xóa V1 hoặc B5 cleanup.
