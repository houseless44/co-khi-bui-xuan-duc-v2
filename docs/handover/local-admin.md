# Đăng nhập quản trị local

Tài khoản hiện tại là tài khoản giả lập của riêng bản chạy local, không phải tài khoản Supabase Auth. Cấu hình đã kiểm tra: mock được bật, email/mật khẩu đã có và `.env.local` được Git bỏ qua. Không thay đổi mật khẩu hiện tại khi thực hiện đợt cải thiện giao diện này.

## Đăng nhập

1. Trong VS Code, dùng **Ctrl+P**, nhập `.env.local` và mở file tại thư mục gốc V2 trên máy của bạn.
2. Lấy email ở `LOCAL_ADMIN_EMAIL` và mật khẩu ở `LOCAL_ADMIN_PASSWORD`. Chỉ nhập hai giá trị này trực tiếp tại `http://127.0.0.1:3000/admin/login`.
3. Không chụp màn hình file cấu hình, gửi giá trị vào chat, thêm vào báo cáo hoặc commit Git. Không dùng tài khoản/mật khẩu Supabase thật ở đây.

## Nếu cần tạo lại mật khẩu local

Tại thư mục gốc V2:

```powershell
# Dừng server local bằng Ctrl+C trong terminal đang chạy server.
npm run local:reset
# Mở lại .env.local trong editor để lấy mật khẩu mới; không in file ra terminal.
npm start
```

Lệnh reset chỉ thay mật khẩu khi file đã có `APP_MODE=mock`, `ALLOW_LOCAL_MOCK=1` và email quản trị local. Các cấu hình khác được giữ nguyên. Mật khẩu được tạo ngẫu nhiên, không in ra terminal. Script từ chối môi trường không phải mock; không kết nối hoặc chỉnh sửa Supabase.

Nếu chưa có `.env.local`, chạy `npm run local:setup`. Lệnh này không ghi đè file có sẵn. Nếu bạn tự sửa mật khẩu trong editor, dùng giá trị riêng dài 16–256 ký tự và giữ file ở trạng thái bị Git bỏ qua.

**Phải khởi động lại server sau khi đổi mật khẩu.** Phiên và dữ liệu CMS/yêu cầu local nằm trong bộ nhớ: restart thu hồi các phiên cũ và khởi tạo lại dữ liệu mẫu. Ảnh local đã upload có thể còn trong `.artifacts/local-media`; đây không phải Storage thật.

Không có chức năng đặt lại mật khẩu công khai trên website. Đăng nhập sai liên tục có thể bị giới hạn; không dùng thử hàng loạt mật khẩu.
