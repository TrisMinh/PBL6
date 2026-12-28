# Web khách hàng

## 1. Quản lý tài khoản

- Sử dụng Gmail SMTP để gửi mã OTP xác minh email khi đăng ký.
- Băm mật khẩu bằng Argon2id trước khi lưu vào cơ sở dữ liệu.
- Dùng Access Token dạng JWT để xác thực yêu cầu và Refresh Token để duy trì phiên đăng nhập.
- Identity Service cấp JWT. Mỗi microservice tự xác minh JWT, kiểm tra quyền theo vai trò (RBAC) và giới hạn dữ liệu người dùng được xem hoặc chỉnh sửa.

## 2. Tìm kiếm chuyến xe

- Backend dùng SQL trên PostgreSQL để tìm chuyến và đếm ghế trống. Chỉ mục (Index) giúp tìm chuyến nhanh hơn.
- Web dùng `filter()` để lọc và `sort()` để sắp xếp kết quả.
- Dùng Redis để lưu tạm danh sách tuyến và thông tin chuyến xe, giúp giảm số lần truy vấn cơ sở dữ liệu.

## 3. Đặt vé và thanh toán

### 3.1. Giữ ghế

- PostgreSQL dùng `SELECT FOR UPDATE` để khóa từng ghế trong lúc xử lý, tránh hai khách đặt trùng.
- Khách có 10 phút để hoàn tất đặt vé và thanh toán. Quá hạn, ghế được mở lại.

### 3.2. Áp dụng mã giảm giá

- Khi khách áp mã, Backend tính tiền giảm để web hiển thị. Khi đặt vé, Backend kiểm tra lại mã, tự tính và lưu số tiền phải trả để tránh gian lận bằng cách sửa giá trên trình duyệt.

### 3.3. Thanh toán

- SePay gửi kết quả thanh toán qua Webhook (IPN). Hệ thống đối chiếu mã đơn và số tiền trước khi xác nhận.
- Khách có thể chọn thanh toán sau nếu nhà xe cho phép.

### 3.4. Xử lý sau thanh toán

- SePay báo thanh toán thành công → Payment ghi nhận giao dịch và lưu sự kiện vào Outbox → Dispatcher gửi qua RabbitMQ → Booking chốt ghế, phát hành vé → Notification nhận sự kiện qua RabbitMQ và thông báo cho khách.
- Nếu RabbitMQ gặp lỗi, sự kiện vẫn nằm trong Outbox để Dispatcher gửi lại.

### 3.5. Tranh chấp ghế và xử lý giao dịch

- **Hai khách cùng thấy A01 trống:** PostgreSQL dùng `SELECT FOR UPDATE` để khóa dòng ghế. Nếu A giữ thành công, khi B chọn A01, API trả lỗi `409 Conflict`. Web báo ghế đã có người giữ và tải lại sơ đồ, không cần qua RabbitMQ.
- **Rollback khi giữ nhiều ghế:** Nếu khách yêu cầu giữ A01 và A02 cùng lúc nhưng A02 đã có người giữ, hệ thống hủy cả lần giữ này, không giữ riêng A01.
- **Tiền về sau khi đơn hết hạn:** Hệ thống không phát hành vé. Rollback trong database không thể trả lại tiền đã chuyển qua ngân hàng, nên hệ thống tạo yêu cầu hoàn tiền để Admin xử lý.

## 4. Quản lý vé

### 4.2. Tạo mã QR

- Backend dùng ID vé và khóa bí mật để tạo mã xác thực HMAC-SHA256. Web dùng thư viện `qrcode` để hiển thị QR gồm phiên bản, ID vé và mã xác thực.

### 4.3. Chống giả mạo QR

- Khi tài xế quét vé, Backend dùng ID trong QR và khóa bí mật của hệ thống để tính lại mã xác thực. Nếu hai mã không khớp, hệ thống từ chối vé. Khóa bí mật không nằm trong QR.

### 4.4. Chống quét vé trùng

- Dùng Optimistic Locking (`row_version`). Khi tài xế xác nhận khách lên xe, hệ thống đổi trạng thái vé và tăng số phiên bản. Nếu hai thiết bị cùng xác nhận, chỉ lần đầu thành công.

## 5. Hủy vé và hoàn tiền

### 5.4. Quy trình hoàn tiền

- Khách xem phí hủy, nhập tài khoản ngân hàng và xác nhận hủy → Booking hủy vé, trả ghế và ghi yêu cầu hoàn vào Outbox → Dispatcher gửi qua RabbitMQ → Payment tạo hồ sơ hoàn tiền.
- **Rollback khi hủy vé:** Booking thực hiện ba thao tác trong cùng một giao dịch khi khách được hoàn tiền.
  1. Chuyển trạng thái vé từ `ISSUED` sang `CANCELLED`.
  2. Trả ghế về trạng thái `AVAILABLE` để mở bán lại.
  3. Ghi sự kiện `RefundRequested` vào Outbox để yêu cầu hoàn tiền.

  Nếu một bước lỗi trước khi giao dịch hoàn tất, Booking hoàn tác cả ba bước. Vé vẫn có hiệu lực, ghế vẫn thuộc về khách và không có yêu cầu hoàn tiền mới.
- Admin duyệt thông tin, chuyển khoản thủ công và nhập mã giao dịch để xác nhận đã hoàn. Khách theo dõi kết quả trên web.

### 5.5. Chống hủy và ghi nhận hoàn tiền trùng

- **Khách bấm hủy nhiều lần:** Hệ thống nhận diện yêu cầu gửi lại bằng `Idempotency Key`. Mỗi bản tính phí chỉ được dùng để xác nhận hủy một lần.
- **Hai Admin cùng xác nhận:** `SELECT FOR UPDATE` khóa hồ sơ khi cập nhật. Hệ thống kiểm tra trạng thái và không cho ghi trùng mã giao dịch. Admin vẫn phải đối chiếu trước khi chuyển khoản thủ công.

## 6. Thông báo và hỗ trợ

### 6.1. Thông báo trên web

- Notification Service nhận sự kiện qua RabbitMQ và lưu thông báo vào PostgreSQL.
- Web kiểm tra thông báo mới mỗi 60 giây (Polling) và khi khách mở chuông. Bấm vào thông báo để đánh dấu đã đọc và mở trang liên quan.

### 6.2. Gửi email

- BLUE gửi email qua Gmail SMTP. Identity Service gửi trực tiếp mã OTP khi đăng ký hoặc quên mật khẩu.
- Booking Service lưu yêu cầu gửi email vào Email Outbox. Tiến trình chạy nền (Background Worker) gửi xác nhận thanh toán, vé QR và thông báo hủy vé, hoàn tiền.

### 6.3. Khi gửi email thất bại

- Với Email Outbox, hệ thống thử gửi lại với thời gian chờ tăng gấp đôi (Exponential Backoff), từ 30 giây đến 8 phút. Nếu cả 6 lần gửi đều lỗi, hệ thống đánh dấu thất bại.
