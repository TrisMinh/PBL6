# 2.2.2. Tìm chuyến, đặt chỗ và vé

[Tổng quan](README.md) · [Tác nhân](actors.md) · [Danh mục UC](use-cases-by-actor.md) · [Tuần tự](../02-03-sequence-diagrams/02-search-booking-ticket.md)

SRS giới hạn khách vãng lai ở tìm và xem chuyến. [API tra cứu](../../../src/services/booking/BusTicketPlatform.Booking.Api/BookingEndpoints.cs) còn cho phép tra cứu vé có xác minh ngoài phiên. Đây là khác biệt cần cập nhật vào yêu cầu khi chốt phạm vi. Không cấp cho người tra cứu quyền quản lý đơn.

[BookingService](../../../src/services/booking/BusTicketPlatform.Booking.Application/BookingService.cs) đặt thời hạn giữ ghế 10 phút và quyền tra cứu tạm thời 14 phút. Đơn trả trước bắt đầu ở `PENDING_PAYMENT`. Nếu chuyến cho phép trả sau, đơn được xác nhận ở `CONFIRMED`, vé ở `ISSUED` và kênh thanh toán là `PAY_LATER`. Xem [quy tắc giảm giá](05-promotion-review-notification.md#uc-promo-01).

```mermaid
flowchart LR
    G["◯<br/>╱│╲<br/>╱ ╲<br/>Khách vãng lai"]
    C["◯<br/>╱│╲<br/>╱ ╲<br/>Khách hàng"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X6(["UC-SEARCH-01<br/>Tìm và xem chuyến"])
        X7(["UC-BOOK-01<br/>Giữ ghế và tạo đơn"])
        X8(["UC-BOOK-02<br/>Xem đơn và vé của tôi"])
        X9(["UC-TICKET-01<br/>Xem và sử dụng vé điện tử"])
        HOLD(["Giữ toàn bộ ghế đã chọn"])
        PRICE(["Tính tổng tiền"])
        DISCOUNT(["Áp dụng mã giảm giá"])
        LOOKUP(["Tra cứu bằng mã"])
        VERIFY(["Xác minh thông tin liên hệ"])
        X7 -. "«include»" .-> HOLD
        X7 -. "«include»" .-> PRICE
        DISCOUNT -. "«extend» khi nhập mã" .-> X7
        LOOKUP -. "«include»" .-> VERIFY
        LOOKUP -. "«include»" .-> X9
    end
    G --- X6
    C --- X6
    C --- X7
    C --- X8
    C --- X9
    G --- LOOKUP
    C --- LOOKUP
    C --- DISCOUNT
    classDef actor fill:transparent,stroke:transparent
    class G,C actor
    style SYS fill:transparent
```

## Đặc tả nghiệp vụ

### UC-SEARCH-01

**Tìm và xem chuyến** · MUST · Khách vãng lai, Khách hàng

- **Điều kiện.** Có điểm đi, điểm đến và ngày đi.
- **Luồng chính.** Tìm chuyến, so sánh giá, giờ chạy, chỗ trống và xem chi tiết.
- **Hậu điều kiện.** Khách có danh sách chuyến phù hợp hoặc kết quả rỗng. Chưa phát sinh lượt giữ ghế.
- **Ngoại lệ và giới hạn.** Không có chuyến thì đổi tiêu chí. Số ghế hiển thị chưa bảo đảm giữ chỗ.

### UC-BOOK-01

**Giữ ghế và tạo đơn** · MUST · Khách hàng

- **Điều kiện.** Đã đăng nhập, chuyến còn bán.
- **Luồng chính.** Chọn ghế, giữ toàn bộ nhóm ghế, nhập hành khách, kiểm tra giá và xác nhận đơn.
- **Hậu điều kiện.** Đơn trả trước ở `PENDING_PAYMENT`. Đơn trả sau hợp lệ ở `CONFIRMED` và có vé được cấp.
- **Ngoại lệ và giới hạn.** Xung đột thì không giữ lẻ. Hết hạn giữ hoặc giá thay đổi thì phải kiểm tra lại.

### UC-BOOK-02

**Xem đơn và vé của tôi** · MUST · Khách hàng

- **Điều kiện.** Có phiên khách hàng.
- **Luồng chính.** Lọc đơn theo tài khoản, chọn một đơn và xem vé đã cấp.
- **Hậu điều kiện.** Khách thấy trạng thái đơn và từng vé thuộc tài khoản.
- **Ngoại lệ và giới hạn.** Không trả thông tin đơn ngoài quyền sở hữu.

### UC-TICKET-01

**Xem và sử dụng vé điện tử** · MUST · Khách hàng, Khách vãng lai

- **Điều kiện.** Có quyền sở hữu hoặc thông tin xác minh hợp lệ.
- **Luồng chính.** Mở vé từ tài khoản hoặc tra cứu bằng mã và thông tin liên hệ. Xuất trình mã vé khi lên xe.
- **Hậu điều kiện.** Người yêu cầu nhận được thông tin vé trong phạm vi được phép. Tra cứu không đánh dấu hành khách đã lên xe.
- **Ngoại lệ và giới hạn.** Sai thông tin không trả chi tiết. Xem được vé không có nghĩa vé còn đủ điều kiện lên xe.
