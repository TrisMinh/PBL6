# 2.2.4. Vận hành nhà xe và kiểm vé

[Tổng quan](README.md) · [Tác nhân](actors.md) · [Danh mục UC](use-cases-by-actor.md) · [Tuần tự](../02-03-sequence-diagrams/04-operator-trip-checkin.md)

[TransportService](../../../src/services/transport/BusTicketPlatform.Transport.Application/TransportService.cs) giới hạn hủy chuyến ở quản trị hoặc điều hành nhà xe. SRS còn nêu quản trị viên nền tảng. Hình phản ánh quyền trong mã hiện tại. [BookingService](../../../src/services/booking/BusTicketPlatform.Booking.Application/BookingService.cs) cho quản trị viên nền tảng xem danh sách khách và kiểm vé, không vì vậy mà có quyền điều hành chuyến.

Khi nhận `TripCancelled`, [Booking](../../../src/services/booking/BusTicketPlatform.Booking.Infrastructure/Persistence/BookingRepository.cs) dừng bán, giải phóng lượt giữ và xử lý vé. Đơn trả trước đã thanh toán chuyển sang chờ hoàn toàn bộ. Những đơn đang chờ thanh toán hoặc trả sau đã xác nhận được hủy với tiền hoàn bằng 0.

```mermaid
flowchart LR
    O["◯<br/>╱│╲<br/>╱ ╲<br/>Nhân viên nhà xe"]
    D["◯<br/>╱│╲<br/>╱ ╲<br/>Tài xế"]
    A["◯<br/>╱│╲<br/>╱ ╲<br/>Nhân sự nền tảng"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X13(["UC-OPS-01<br/>Quản lý thông tin nhà xe"])
        X14(["UC-OPS-02<br/>Quản lý xe và sơ đồ ghế"])
        X15(["UC-OPS-03<br/>Quản lý tài xế"])
        X16(["UC-OPS-04<br/>Quản lý tuyến và điểm dừng"])
        X17(["UC-OPS-05<br/>Tạo và mở bán chuyến"])
        X18(["UC-OPS-06<br/>Vận hành chuyến"])
        X19(["UC-DRIVER-01<br/>Kiểm vé hành khách"])
        X20(["UC-TRIP-01<br/>Hủy chuyến đã bán vé"])
        PLAN(["Kiểm tra xe, tài xế và lịch"])
        MANIFEST(["Xem danh sách hành khách"])
        VERIFY(["Xác minh vé và quyền trên chuyến"])
        AFFECTED(["Xác định đơn và vé bị ảnh hưởng"])
        REFUND(["Ghi nhận khoản cần hoàn"])
        X17 -. "«include»" .-> PLAN
        X18 -. "«include»" .-> MANIFEST
        X19 -. "«include»" .-> VERIFY
        X20 -. "«include»" .-> AFFECTED
        REFUND -. "«extend» với đơn trả trước đã thanh toán" .-> X20
    end
    O --- X13
    O --- X14
    O --- X15
    O --- X16
    O --- X17
    O --- X18
    D --- X18
    D --- X19
    O --- X19
    X19 --- A
    O --- X20
    O --- MANIFEST
    D --- MANIFEST
    MANIFEST --- A
    O ~~~ REFUND
    classDef actor fill:transparent,stroke:transparent
    class O,D,A actor
    style SYS fill:transparent
```

**Giới hạn cần lưu ý.** Quản trị viên nền tảng chỉ tham gia bước xem danh sách trong UC-OPS-06. Phương thức `CancelTripAsync` kiểm tra quyền, tổ chức và phiên bản nhưng chưa thấy điều kiện chặn chuyến đã hoàn thành trong chính phương thức này. Cần kiểm thử trước khi khẳng định hệ thống chặn trường hợp đó.

## Đặc tả nghiệp vụ

### UC-OPS-01

**Quản lý thông tin nhà xe** · MUST · Nhân viên nhà xe

- **Điều kiện.** Có quyền quản trị nhà xe.
- **Luồng chính.** Cập nhật hồ sơ tổ chức và quản lý thành viên thuộc nhà xe.
- **Hậu điều kiện.** Thông tin và quyền thành viên thay đổi trong phạm vi tổ chức đã chọn.
- **Ngoại lệ và giới hạn.** Từ chối cập nhật ngoài tổ chức hoặc khi không đủ quyền.

### UC-OPS-02

**Quản lý xe và sơ đồ ghế** · MUST · Nhân viên nhà xe

- **Điều kiện.** Có quyền quản trị hoặc lập lịch.
- **Luồng chính.** Khai báo phương tiện, cấu hình tầng, hàng, cột, mã ghế và loại ghế.
- **Hậu điều kiện.** Sơ đồ ghế được lưu theo xe. Tồn ghế bán cho khách được quản lý riêng theo chuyến.
- **Ngoại lệ và giới hạn.** Thông tin phương tiện hoặc sơ đồ không hợp lệ phải được sửa trước khi lưu.

### UC-OPS-03

**Quản lý tài xế** · MUST · Nhân viên nhà xe

- **Điều kiện.** Có quyền quản trị hoặc lập lịch.
- **Luồng chính.** Tạo, cập nhật hồ sơ, giấy phép và trạng thái làm việc của tài xế.
- **Hậu điều kiện.** Hồ sơ tài xế được lưu để phục vụ phân công.
- **Ngoại lệ và giới hạn.** Phân biệt cập nhật hồ sơ với cấp tài khoản và quyền đăng nhập.

### UC-OPS-04

**Quản lý tuyến và điểm dừng** · MUST · Nhân viên nhà xe

- **Điều kiện.** Có quyền quản trị hoặc lập lịch.
- **Luồng chính.** Khai báo tuyến, sắp xếp điểm đón trả và lưu hành trình.
- **Hậu điều kiện.** Tuyến và thứ tự điểm dừng sẵn sàng cho việc lập lịch.
- **Ngoại lệ và giới hạn.** Từ chối dữ liệu ngoài nhà xe hoặc hành trình không hợp lệ.

### UC-OPS-05

**Tạo và mở bán chuyến** · MUST · Nhân viên nhà xe

- **Điều kiện.** Có tuyến, phương tiện và tài xế phù hợp.
- **Luồng chính.** Lập lịch, kiểm tra phân công và xung đột, công bố chuyến rồi đồng bộ sơ đồ ghế sang Booking.
- **Hậu điều kiện.** Chuyến được công bố. Booking chỉ cho giữ ghế khi đã có dữ liệu chuyến và ghế hợp lệ.
- **Ngoại lệ và giới hạn.** Nếu trùng lịch hoặc tài nguyên không hợp lệ, không công bố chuyến.

### UC-OPS-06

**Vận hành chuyến và xem danh sách khách** · MUST · Nhân viên nhà xe, Tài xế

- **Điều kiện.** Đúng tổ chức hoặc đúng chuyến được giao.
- **Luồng chính.** Xem danh sách khách, bắt đầu đón, cập nhật trạng thái theo tiến trình chuyến.
- **Hậu điều kiện.** Người dùng xem được danh sách đúng phạm vi hoặc trạng thái chuyến được cập nhật theo thao tác.
- **Ngoại lệ và giới hạn.** Từ chối chuyển trạng thái sai hoặc yêu cầu của tài xế không được phân công.

### UC-DRIVER-01

**Kiểm vé hành khách** · MUST · Tài xế, Nhân viên nhà xe, Nhân sự nền tảng

- **Điều kiện.** Có quyền kiểm vé trên chuyến.
- **Luồng chính.** Quét QR hoặc nhập mã, xác minh vé và chuyến, xác nhận khách lên xe.
- **Hậu điều kiện.** Sau khi xác nhận hợp lệ, vé chuyển từ `ISSUED` sang `CHECKED_IN`. Thao tác chỉ kiểm tra không đổi trạng thái vé.
- **Ngoại lệ và giới hạn.** Vé sai chuyến, đã hủy hoặc không hợp lệ không được ghi nhận. Không kiểm hai lần.

### UC-TRIP-01

**Hủy chuyến đã bán vé** · MUST · Nhân viên nhà xe

- **Điều kiện.** Quản trị hoặc điều hành đúng nhà xe.
- **Luồng chính.** Xác nhận lý do, ngừng bán, xử lý các lượt giữ và vé bị ảnh hưởng. Đối chiếu nghĩa vụ hoàn tiền.
- **Hậu điều kiện.** Chuyến ngừng bán. Đơn đã trả trước và thanh toán thành công chuyển sang `REFUND_PENDING`, các đơn còn chờ thanh toán hoặc trả sau được hủy.
- **Ngoại lệ và giới hạn.** Sai quyền hoặc phiên bản dữ liệu thì từ chối. Theo dõi riêng các khoản chưa hoàn.
