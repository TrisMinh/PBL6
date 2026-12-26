# 2.2.6. Quản trị và báo cáo

[Tổng quan](README.md) · [Tác nhân](actors.md) · [Danh mục UC](use-cases-by-actor.md) · [Tuần tự](../02-03-sequence-diagrams/06-administration-reporting.md)

[Nhân sự hỗ trợ](../../../src/services/booking/BusTicketPlatform.Booking.Application/BookingService.cs) tra cứu đơn. [Tài chính nền tảng](../../../src/services/payment/BusTicketPlatform.Payment.Application/PaymentService.cs) có thể ghi nhận chuyển khoản hoàn và lập khoản chi. Nhà xe xác nhận đã nhận tiền trong phạm vi tổ chức. [Lịch sử thanh toán và hoàn tiền](../../../src/services/payment/BusTicketPlatform.Payment.Api/AdminPaymentAuditEndpoints.cs) yêu cầu quyền quản trị nền tảng.

[Reporting](../../../src/services/reporting/BusTicketPlatform.Reporting.Api/Program.cs) chỉ cấp báo cáo nhúng Power BI cho tài khoản có tổ chức và quyền quản trị hoặc tài chính nhà xe. Chức năng xuất dữ liệu quyết toán riêng không chứng minh đã có quy trình xuất mọi báo cáo bất đồng bộ.

```mermaid
flowchart LR
    A["◯<br/>╱│╲<br/>╱ ╲<br/>Nhân sự nền tảng"]
    O["◯<br/>╱│╲<br/>╱ ╲<br/>Nhân viên nhà xe"]
    P["«hệ thống ngoài»<br/>SePay"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X25(["UC-ADMIN-01<br/>Quản lý người dùng, tổ chức và quyền"])
        X26(["UC-ADMIN-02<br/>Tra cứu và đối soát giao dịch"])
        X27(["UC-ADMIN-03<br/>Quản lý khiếu nại<br/>(mở rộng)"])
        X28(["UC-REPORT-01<br/>Xem và xuất báo cáo"])
        PERM(["Kiểm tra phạm vi dữ liệu"])
        RECON(["Đối soát giao dịch"])
        CLOSE(["Ghi nhận kết quả xử lý"])
        EXPORT(["Xuất báo cáo tổng quát<br/>(mở rộng)"])
        X25 -. "«include»" .-> PERM
        X26 -. "«include»" .-> PERM
        X28 -. "«include»" .-> PERM
        RECON -. "«extend» khi kết quả chưa rõ" .-> X26
        X27 -. "«include»" .-> CLOSE
        EXPORT -. "«extend» khi cần tải tệp" .-> X28
    end
    A --- X25
    A --- X26
    O --- X26
    A --- X27
    O --- X28
    A --- X28
    RECON --- P
    O --- EXPORT
    A --- RECON
    classDef actor fill:transparent,stroke:transparent
    class A,O actor
    style SYS fill:transparent
```

## Đặc tả nghiệp vụ

### UC-ADMIN-01

**Quản lý người dùng, tổ chức và quyền** · MUST · Nhân sự nền tảng

- **Điều kiện.** Có quyền quản trị nền tảng.
- **Luồng chính.** Tra cứu tài khoản, quản lý tổ chức và cập nhật vai trò thành viên.
- **Hậu điều kiện.** Thay đổi chỉ áp dụng cho tài khoản, tổ chức hoặc thành viên được chọn.
- **Ngoại lệ và giới hạn.** Không trao quyền quản trị cho người chỉ có quyền hỗ trợ hoặc tài chính.

### UC-ADMIN-02

**Tra cứu và đối soát giao dịch** · MUST · Nhân sự nền tảng, Nhân viên nhà xe

- **Điều kiện.** Có quyền tương ứng với loại giao dịch.
- **Luồng chính.** Tra cứu đơn, thanh toán hoặc khoản hoàn. Đối soát, lập khoản chi và xác nhận đã nhận tiền theo từng vai trò.
- **Hậu điều kiện.** Người dùng nhận kết quả tra cứu hoặc giao dịch được cập nhật theo thao tác tài chính đã xác nhận.
- **Ngoại lệ và giới hạn.** Không dùng quyền xem để ghi nhận chuyển tiền. Nhà xe chỉ xem giao dịch của mình.

### UC-ADMIN-03

**Quản lý khiếu nại** · SHOULD · Nhân sự nền tảng

- **Điều kiện.** Thiết kế mở rộng. Có hồ sơ cần xử lý.
- **Luồng chính.** Phân công người xử lý, phản hồi và đóng khiếu nại khi có kết quả.
- **Hậu điều kiện.** Theo thiết kế, hồ sơ ghi nhận người phụ trách, phản hồi và kết quả xử lý.
- **Ngoại lệ và giới hạn.** Tiếp nhận yêu cầu hỗ trợ chưa hoàn thành toàn bộ quy trình này.

### UC-REPORT-01

**Xem và xuất báo cáo** · MUST · Nhân viên nhà xe, Nhân sự nền tảng

- **Điều kiện.** Có quyền xem báo cáo và phạm vi dữ liệu hợp lệ.
- **Luồng chính.** Chọn kỳ, xem doanh thu, số đơn và tỷ lệ lấp đầy. Nhà xe có thể mở báo cáo Power BI khi đã cấu hình.
- **Hậu điều kiện.** Báo cáo hiển thị theo kỳ và phạm vi được phép. Xuất tệp tổng quát là nhánh thiết kế cần xác nhận riêng.
- **Ngoại lệ và giới hạn.** Kiểm tra quyền trước khi truy cập. Phân biệt xuất quyết toán với xuất báo cáo tổng quát.
