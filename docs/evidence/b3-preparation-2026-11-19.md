# B3-01–04 — chuẩn bị Render demo, 19/11/2026

Authority: Owner chọn Render/Singapore, mục tiêu 0 USD, cho phép chuẩn bị code/config/tests/đo tài nguyên/review. **Không tạo service (kể cả Free), deploy Internet, hosting secrets, thanh toán hoặc DNS.** Starter 7 USD chưa duyệt; 25 USD không duyệt. Không thay V1, Supabase schema/quyền hoặc B2 runtime credentials.

Đây là checkpoint lịch sử. [Kết quả tiếp tục 23/11](b3-preparation-2026-11-23.md) đã có full351unit,40browser, build/lint/typecheck/audit và resource receipt; vẫn chưa đóng Linux/review độc lập/B3-05.

## Thay đổi đã chuẩn bị, chưa activate

- Render opt-in bắt buộc `V2_HOSTED_APPROVED=1`, service ID binding (`V2_RENDER_SERVICE_ID` khớp `RENDER_SERVICE_ID`), hostname nền tảng exact và `V2_PUBLIC_ORIGIN` canonical HTTPS; platform detection không tự cấp quyền. Chỉ Supabase mode, không hosted mock.
- Raw Host exact; Origin bắt buộc cho write, cross-site/same-site từ chối, forwarded headers không cấp authority. Cookie Secure cho hosted kể cả khi Next thấy URL loopback HTTP; HttpOnly/SameSite Strict vẫn giữ.
- Policy candidate `V2_HOSTED_CLIENT_POLICY=global-demo`: login dùng **durable service-wide 10 attempts/15 phút cộng account budget** thay vì tin IP header. Không ghi raw IP, không gọi đây là per-IP. Khách tấn công có thể làm cạn budget chung và tạm chặn admin. Policy này chưa thay ADR per-IP được nghiệm thu; Owner phải chấp nhận rõ cho demo hoặc phải hoàn tất trust-proxy policy trước B3-05. Không tự hạ gate để deploy.
- Hosted single-process admission: contact 2 đồng thời/30 mỗi phút, chat 2/60, media 1/10; fixed global buckets, không tạo map từ header tùy ý. Đây là guard in-memory, reset khi restart và không global giữa hai release/instance; không thay durable login limiter. Không cho autoscale; release overlap cần budget riêng.
- Body read bounded theo bytes thực, deadline 10 giây, cancel stream khi timeout/oversize. Ảnh vẫn có giới hạn 2 MiB + multipart envelope, pixel/decoder validation và quyền finalize.
- `/api/health/live`: process liveness; `/api/health/ready`: **configuration-only**, no-store, sanitized 503 khi config thiếu. Không gọi provider/ghi DB trên probe. Provider readiness vẫn cần actual smoke sau approval; health 200 không chứng minh Auth/RLS/Storage.
- `start:hosted` bind 0.0.0.0/PORT chỉ khi có activation/service binding; local `start` giữ loopback. Forward signals đến đúng child Next để drain; pool termination/transaction behavior trên Linux vẫn cần kiểm chứng. Template [Free Blueprint](../infrastructure/render-free.blueprint.yaml) ở docs, không phải root auto-detected deployment config; `plan: free`, Singapore, auto deploy off, không DB/disk/DNS/secret values. Tạo service vẫn khởi động deployment đầu tiên dù auto deploy off.

## Kiểm chứng — đang tổng hợp

RED: hosted boundary trước code có 4 failures/13 tests; body/admission test trước implementation chưa import được module mới. GREEN tập trung: runtime/local/Auth 21/21; body/admission/HTTP 7/7; health response 2/2. Cookie route, tooling, full unit/typecheck/lint/build/browser và resource results ghi sau khi thực sự hoàn tất.

Lần full unit đầu dùng default workers phát sinh hook timeouts khi nhiều nhóm PGlite chạy song song; đã dừng owned test run, không coi tests skipped do hook failure là đạt. Chạy lại `npm test -- --maxWorkers=2`, không đổi timeout/assertion hoặc xóa tests. Không dùng sự cố runner này làm kết luận RAM production.

Sub-agent Kuhn tạo resource tooling nhưng dừng usage limit trước handoff; Main tiếp quản kiểm tra/run kết quả. Sub-agent Nash review bảo mật dừng usage limit, không trả review; **independent review chưa đạt**. Không tuyên bố B3-04 complete khi gate này còn thiếu.

## Gate trước B3-05

1. Local quality/tests/resource report đầy đủ; independent security review có kết quả, sửa findings nếu có.
2. Kiểm chứng Linux runtime/build, memory ceiling/OOM với 512 MB và CPU quota thực; Windows RSS chỉ là tham khảo. Starter cùng RAM nên không giải quyết thiếu RAM. Không kết luận host fit từ benchmark mock thiếu DB/Auth/Storage.
3. Owner quyết định demo Free có chấp nhận sleep/wake, quota/suspension và policy global login hay cần per-IP trước mở Internet. Không có payment authorization.
4. Sau quyền phù hợp: bind workspace/repo/release/hostname/service ID thật, kiểm tra billing/no overage và quota DB cả overlap. Không dùng placeholders hoặc giả đã kiểm kê account.
5. Stable keyring/HMAC/runtime secrets qua kênh an toàn; không owner/migration/service_role/CLI/admin password/OpenAI key trên host. Chưa thực hiện.
6. HTTPS actual cookie/origin/negative spoof, provider smoke, cache/media/contact concurrency, restart/rollback và RTO theo [B3 matrix](../../tasks/b3.md). Không từ local pass suy ra live pass.

## Phương án trình Owner

Candidate: một Free web service Singapore, giữ Supabase B2 hiện có, platform HTTPS subdomain, auto deploy off, không domain/disk/DB mới. Chỉ cân nhắc Starter nếu RAM đủ và CPU/sleep của Free là nút thắt; cần approval thanh toán rõ trước nâng. Nếu 512 MB không đủ thì báo không fit cả hai, không tự chuyển 25 USD.

Trước đủ gate, kết luận là **preparation candidate, chưa GO B3-05**. Dữ liệu loopback B2 giữ nguyên, không fallback mock trên URL production. Rollback về B3 host-compatible artifact còn retention với config/key versions tương thích; lần deploy đầu chưa có known-good thì đóng ingress/maintenance. Không reset/down migration/restore đè DB hoặc B5 cleanup.
