# 2.2.3. Thanh toán, hủy và đổi vé

[Tổng quan](README.md) · [Tác nhân](actors.md) · [Danh mục UC](use-cases-by-actor.md) · [Tuần tự](../02-03-sequence-diagrams/03-payment-cancellation-change.md)

Chỉ đơn trả trước đi qua SePay. [API Payment](../../../src/services/payment/BusTicketPlatform.Payment.Api/PaymentEndpoints.cs) xử lý IPN riêng với chuyển hướng trình duyệt. [BookingService](../../../src/services/booking/BusTicketPlatform.Booking.Application/BookingService.cs) kiểm tra số tiền, tiền tệ và trạng thái trước khi ghi nhận thanh toán.

Với hủy vé của khách, [BookingRepository](../../../src/services/booking/BusTicketPlatform.Booking.Infrastructure/Persistence/BookingRepository.cs) ghi đơn trả trước ở `REFUND_PENDING` và đơn trả sau ở `CANCELLED`. Việc gửi yêu cầu hoàn phụ thuộc số tiền. Không mặc định SePay tự thực hiện mọi khoản hoàn.

```mermaid
flowchart LR
    C["◯<br/>╱│╲<br/>╱ ╲<br/>Khách hàng"]
    P["«hệ thống ngoài»<br/>SePay"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X10(["UC-PAY-01<br/>Thanh toán và nhận vé"])
        X11(["UC-CANCEL-01<br/>Hủy vé và hoàn tiền"])
        X12(["UC-CHANGE-01<br/>Đổi vé<br/>(mở rộng)"])
        VERIFY(["Xác minh kết quả giao dịch"])
        PREVIEW(["Tính phí và số tiền hoàn"])
        REFUND(["Yêu cầu hoàn tiền"])
        NEWSEAT(["Giữ ghế mới"])
        X10 -. "«include»" .-> VERIFY
        X11 -. "«include»" .-> PREVIEW
        REFUND -. "«extend» nếu tiền hoàn lớn hơn 0" .-> X11
        X12 -. "«include»" .-> NEWSEAT
    end
    C --- X10
    C --- X11
    C --- X12
    X10 --- P
    C ~~~ REFUND
    classDef actor fill:transparent,stroke:transparent
    class C actor
    style SYS fill:transparent
```

## Đặc tả nghiệp vụ

### UC-PAY-01

**Thanh toán và nhận vé** · MUST · Khách hàng

- **Điều kiện.** Đơn trả trước đang chờ thanh toán.
- **Luồng chính.** Khởi tạo thanh toán, xác minh kết quả từ SePay, đối chiếu đơn và phát vé khi đủ điều kiện.
- **Hậu điều kiện.** Khi Booking ghi nhận khoản thu hợp lệ, đơn chuyển sang `PAID`, ghế sang `BOOKED` và vé sang `ISSUED`.
- **Ngoại lệ và giới hạn.** Thông báo lặp không cấp vé lần hai. Nếu đơn đã đóng, kiểm tra khoản tiền cần hoàn.

### UC-CANCEL-01

**Hủy vé và hoàn tiền** · MUST · Khách hàng

- **Điều kiện.** Vé thuộc đơn của khách và còn được phép hủy.
- **Luồng chính.** Chọn vé, xem phí và số tiền hoàn, xác nhận hủy. Hệ thống cập nhật vé, giải phóng ghế và ghi nhận yêu cầu hoàn nếu có.
- **Hậu điều kiện.** Các vé được chọn chuyển sang `CANCELLED`. Khoản cần hoàn được theo dõi độc lập với trạng thái vé.
- **Ngoại lệ và giới hạn.** Bản tính phí hết hạn phải tính lại. Hủy vé chưa đồng nghĩa đã nhận tiền.

### UC-CHANGE-01

**Đổi vé** · SHOULD · Khách hàng

- **Điều kiện.** Thiết kế mở rộng. Vé còn đủ điều kiện đổi.
- **Luồng chính.** Chọn chuyến mới, giữ ghế, tính chênh lệch và xác nhận thay đổi.
- **Hậu điều kiện.** Theo thiết kế, vé thay thế chỉ có hiệu lực sau khi xử lý xong chênh lệch.
- **Ngoại lệ và giới hạn.** Nếu giữ chỗ mới thất bại, bảo toàn vé cũ.
