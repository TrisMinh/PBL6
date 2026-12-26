# 2.2.5. Khuyến mãi, đánh giá và thông báo

[Tổng quan](README.md) · [Tác nhân](actors.md) · [Danh mục UC](use-cases-by-actor.md) · [Tuần tự](../02-03-sequence-diagrams/05-promotion-review-notification.md)

UC-PROMO-01 có hai mục tiêu theo vai trò. [Booking](../../../src/services/booking/BusTicketPlatform.Booking.Api/BookingEndpoints.cs) hỗ trợ lưu mã bởi quản trị viên và tính ưu đãi cho khách qua [bảng coupons](../../database/booking/002_coupons.sql). Không suy rộng quyền tạo mã cho mọi nhà xe.

[Notification](../../../src/services/notification/BusTicketPlatform.Notification.Api/Program.cs) cung cấp thao tác đọc thông báo. [Identity](../../../src/services/identity/BusTicketPlatform.Identity.Api/CustomerPreferencesEndpoints.cs) quản lý tùy chọn hành trình, nhắc nhở và ưu đãi. Dịch vụ gửi chỉ tham gia khâu chuyển tin, không tham gia khi người dùng xem hộp thư.

```mermaid
flowchart LR
    A["◯<br/>╱│╲<br/>╱ ╲<br/>Nhân sự nền tảng"]
    C["◯<br/>╱│╲<br/>╱ ╲<br/>Khách hàng"]
    O["◯<br/>╱│╲<br/>╱ ╲<br/>Nhân viên nhà xe"]
    U["◯<br/>╱│╲<br/>╱ ╲<br/>Người có tài khoản"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X21(["UC-PROMO-01<br/>Quản lý mã giảm giá"])
        X22(["UC-REVIEW-01<br/>Gửi và cập nhật đánh giá<br/>(mở rộng)"])
        X23(["UC-REVIEW-02<br/>Kiểm duyệt đánh giá<br/>(mở rộng)"])
        X24(["UC-NOTIF-01<br/>Xem và cấu hình thông báo"])
        APPLY(["Áp dụng mã giảm giá"])
        ORDER(["Tạo đơn đặt vé"])
        VALID(["Kiểm tra điều kiện mã"])
        ELIGIBLE(["Kiểm tra vé đã sử dụng"])
        MOD(["Lưu quyết định kiểm duyệt"])
        READ(["Đánh dấu đã đọc"])
        APPLY -. "«include»" .-> VALID
        APPLY -. "«extend» khi khách nhập mã" .-> ORDER
        X22 -. "«include»" .-> ELIGIBLE
        X23 -. "«include»" .-> MOD
        READ -. "«extend» khi chọn thông báo" .-> X24
    end
    A --- X21
    C --- X22
    A --- X23
    O --- X23
    U --- X24
    C --- APPLY
    C --- ORDER
    U --- READ
    classDef actor fill:transparent,stroke:transparent
    class A,C,O,U actor
    style SYS fill:transparent
```

## Đặc tả nghiệp vụ

### UC-PROMO-01

**Quản lý và áp dụng mã giảm giá** · SHOULD · Nhân sự nền tảng, Khách hàng

- **Điều kiện.** Quản trị viên quản lý mã. Khách chọn mã khi đặt vé.
- **Luồng chính.** Lưu điều kiện mã. Khi khách nhập mã, tính lại ưu đãi theo chuyến và giá trị đơn.
- **Hậu điều kiện.** Mã được lưu bởi quản trị viên hoặc khách nhận giá sau giảm. Hệ thống kiểm tra lại khi tạo đơn.
- **Ngoại lệ và giới hạn.** Mã hết hạn hoặc không đủ điều kiện thì không giảm giá. Khách có thể bỏ mã.

### UC-REVIEW-01

**Gửi và cập nhật đánh giá** · SHOULD · Khách hàng

- **Điều kiện.** Thiết kế mở rộng. Khách có vé đã sử dụng.
- **Luồng chính.** Chọn hành trình, nhập điểm và nhận xét rồi gửi đánh giá.
- **Hậu điều kiện.** Theo thiết kế, đánh giá gắn với hành trình đã sử dụng.
- **Ngoại lệ và giới hạn.** Không chấp nhận đánh giá ngoài quyền sở hữu.

### UC-REVIEW-02

**Kiểm duyệt đánh giá** · SHOULD · Nhân sự nền tảng, Nhân viên nhà xe

- **Điều kiện.** Thiết kế mở rộng. Có quyền kiểm duyệt.
- **Luồng chính.** Xem nội dung, quyết định hiển thị hoặc ẩn và lưu lý do.
- **Hậu điều kiện.** Theo thiết kế, trạng thái hiển thị và lý do kiểm duyệt được lưu.
- **Ngoại lệ và giới hạn.** Không cho phép xử lý nội dung ngoài phạm vi được giao.

### UC-NOTIF-01

**Xem và cấu hình thông báo** · MUST · Người có tài khoản

- **Điều kiện.** Có phiên hợp lệ.
- **Luồng chính.** Xem danh sách của mình, đánh dấu đã đọc. Khách hàng có thể điều chỉnh tùy chọn cá nhân.
- **Hậu điều kiện.** Trạng thái đã đọc hoặc tùy chọn cá nhân được lưu cho đúng người dùng.
- **Ngoại lệ và giới hạn.** Không được cập nhật thông báo của người khác. Tùy chọn theo nhóm chưa chứng minh có đủ kênh gửi.
