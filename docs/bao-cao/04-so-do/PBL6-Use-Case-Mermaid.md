# BLUE · Mô hình Use Case

Hình 1–14 của báo cáo. Bảng đối chiếu cuối tài liệu nối 53 mã báo cáo với mã SRS và tên cũ. Các mã báo cáo dùng để tra cứu, không biểu thị thứ tự bắt buộc của nghiệp vụ.

## Ghi chú cách đọc

- “Người dùng có tài khoản” và “Nhân sự nền tảng” là vai trò khái quát. Người có tài khoản có thể khôi phục mật khẩu khi chưa đăng nhập.
- Nhân viên nhà xe trong hình là nhóm vai trò. Xem Bảng 5, Bảng 6 và điều kiện cụ thể ở mục 2.5 để phân biệt quản trị, lập lịch, điều hành và tài chính.
- Các hình thể hiện tác nhân nghiệp vụ và dịch vụ ngoài. Không dùng sơ đồ này thay cho chính sách phân quyền API.
- Dùng khối Mermaid trong trình đọc hỗ trợ Mermaid. Hình 2 dùng ký pháp khái quát hóa của classDiagram để trình bày quan hệ kế thừa giữa các vai trò.

## Hình 1. Sơ đồ Use Case tổng quát (các mục tiêu chính)

```mermaid
flowchart LR
    G["◯<br/>╱│╲<br/>╱ ╲<br/>Khách vãng lai"]
    C["◯<br/>╱│╲<br/>╱ ╲<br/>Khách hàng"]
    D["◯<br/>╱│╲<br/>╱ ╲<br/>Tài xế"]
    O["◯<br/>╱│╲<br/>╱ ╲<br/>Nhân viên<br/>nhà xe"]
    E["«hệ thống ngoài»<br/>Dịch vụ email"]
    P["«hệ thống ngoài»<br/>SePay"]
    S["◯<br/>╱│╲<br/>╱ ╲<br/>Hỗ trợ<br/>nền tảng"]
    A["◯<br/>╱│╲<br/>╱ ╲<br/>Quản trị viên<br/>nền tảng"]
    F["◯<br/>╱│╲<br/>╱ ╲<br/>Tài chính<br/>nền tảng"]
    B["«hệ thống ngoài»<br/>Power BI"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X1(["UC-01 · Đăng ký và kích hoạt tài khoản"])
        X9(["UC-09 · Tìm kiếm chuyến xe"])
        X13(["UC-13 · Đặt vé"])
        X15(["UC-15 · Thanh toán trả trước"])
        X32(["UC-32 · Xem chuyến được phân công"])
        X31(["UC-31 · Công bố chuyến xe"])
        X38(["UC-38 · Quản lý tài khoản người dùng"])
        X43(["UC-43 · Tra cứu đơn đặt vé"])
        X48(["UC-48 · Lập khoản chi cho nhà xe"])
        X51(["UC-51 · Xem báo cáo nhúng Power BI"])
    end
    G --- X1
    X1 --- E
    G --- X9
    C --- X9
    C --- X13
    C --- X15
    X15 --- P
    D --- X32
    O --- X31
    X38 --- A
    X43 --- A
    X43 --- S
    O --- X43
    X48 --- A
    X48 --- F
    O --- X51
    X51 --- B
    classDef human fill:transparent,stroke:transparent
    class G,C,D,O,S,A,F human
    style SYS fill:#fcfcff,stroke:#8785ab
```

## Hình 2. Quan hệ khái quát hóa giữa các tác nhân

```mermaid
classDiagram
    direction TB
    class U["Người dùng có tài khoản"] {
        <<abstract>>
    }
    class C["Khách hàng"]
    class D["Tài xế"]
    class O["Nhân viên nhà xe"]
    class N["Nhân sự nền tảng"] {
        <<abstract>>
    }
    class A["Quản trị viên"]
    class F["Tài chính"]
    class S["Hỗ trợ"]
    U <|-- C
    U <|-- D
    U <|-- O
    U <|-- N
    N <|-- A
    N <|-- F
    N <|-- S
```

## Hình 3. Tài khoản và xác thực

```mermaid
flowchart LR
    G["◯<br/>╱│╲<br/>╱ ╲<br/>Khách vãng lai"]
    U["◯<br/>╱│╲<br/>╱ ╲<br/>Người dùng có<br/>tài khoản"]
    C["◯<br/>╱│╲<br/>╱ ╲<br/>Khách hàng"]
    E["«hệ thống ngoài»<br/>Dịch vụ email"]
    M["«hệ thống ngoài»<br/>Dịch vụ SMS"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X1(["UC-01 · Đăng ký và kích hoạt tài khoản"])
        X2(["UC-02 · Đăng nhập"])
        X3(["UC-03 · Đăng xuất"])
        X4(["UC-04 · Khôi phục mật khẩu"])
        X5(["UC-05 · Xem và cập nhật hồ sơ"])
        X6(["UC-06 · Đổi mật khẩu"])
        X7(["UC-07 · Xác minh số điện thoại"])
        X8(["UC-08 · Cập nhật tùy chọn cá nhân"])
    end
    G --- X1
    X1 --- E
    U --- X2
    U --- X3
    U --- X4
    X4 --- E
    C --- X5
    C --- X6
    C --- X7
    X7 --- M
    C --- X8
    classDef human fill:transparent,stroke:transparent
    class G,U,C human
    style SYS fill:#fcfcff,stroke:#8785ab
```

## Hình 4. Tìm kiếm chuyến xe, đặt vé và thanh toán

```mermaid
flowchart LR
    G["◯<br/>╱│╲<br/>╱ ╲<br/>Khách vãng lai"]
    C["◯<br/>╱│╲<br/>╱ ╲<br/>Khách hàng"]
    P["«hệ thống ngoài»<br/>SePay"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X9(["UC-09 · Tìm kiếm chuyến xe"])
        X10(["UC-10 · Xem chi tiết chuyến xe"])
        X11(["UC-11 · Xem sơ đồ ghế"])
        X12(["UC-12 · Giữ ghế"])
        X13(["UC-13 · Đặt vé"])
        X14(["UC-14 · Áp dụng mã giảm giá"])
        X15(["UC-15 · Thanh toán trả trước"])
    end
    G --- X9
    C --- X9
    G --- X10
    C --- X10
    C --- X11
    C --- X12
    C --- X13
    C --- X14
    C --- X15
    X15 --- P
    classDef human fill:transparent,stroke:transparent
    class G,C human
    style SYS fill:#fcfcff,stroke:#8785ab
```

## Hình 5. Tra cứu vé, hủy vé và hoàn tiền

```mermaid
flowchart LR
    C["◯<br/>╱│╲<br/>╱ ╲<br/>Khách hàng"]
    G["◯<br/>╱│╲<br/>╱ ╲<br/>Khách vãng lai"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X16(["UC-16 · Xem đơn đặt vé"])
        X17(["UC-17 · Xem vé điện tử"])
        X18(["UC-18 · Tra cứu vé bằng mã và thông tin liên hệ"])
        X19(["UC-19 · Hủy vé"])
        X20(["UC-20 · Theo dõi khoản hoàn tiền"])
    end
    C --- X16
    C --- X17
    X18 --- G
    C --- X18
    C --- X19
    C --- X20
    classDef human fill:transparent,stroke:transparent
    class C,G human
    style SYS fill:#fcfcff,stroke:#8785ab
```

## Hình 6. Thông báo

```mermaid
flowchart LR
    U["◯<br/>╱│╲<br/>╱ ╲<br/>Người dùng có<br/>tài khoản"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X21(["UC-21 · Xem thông báo"])
        X22(["UC-22 · Đánh dấu thông báo đã đọc"])
    end
    U --- X21
    U --- X22
    classDef human fill:transparent,stroke:transparent
    class U human
    style SYS fill:#fcfcff,stroke:#8785ab
```

## Hình 7. Quản lý nhà xe, phương tiện và lịch chuyến

```mermaid
flowchart LR
    O["◯<br/>╱│╲<br/>╱ ╲<br/>Nhân viên<br/>nhà xe"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X23(["UC-23 · Quản lý thông tin nhà xe"])
        X24(["UC-24 · Quản lý thành viên nhà xe"])
        X25(["UC-25 · Quản lý phương tiện"])
        X26(["UC-26 · Cấu hình sơ đồ ghế"])
        X27(["UC-27 · Quản lý hồ sơ tài xế"])
        X28(["UC-28 · Quản lý tuyến đường và điểm dừng"])
        X29(["UC-29 · Xem lịch chuyến xe"])
        X30(["UC-30 · Lập lịch chuyến xe"])
        X31(["UC-31 · Công bố chuyến xe"])
    end
    O --- X23
    O --- X24
    O --- X25
    O --- X26
    O --- X27
    O --- X28
    O --- X29
    O --- X30
    O --- X31
    classDef human fill:transparent,stroke:transparent
    class O human
    style SYS fill:#fcfcff,stroke:#8785ab
```

## Hình 8. Vận hành chuyến xe và kiểm vé

```mermaid
flowchart LR
    D["◯<br/>╱│╲<br/>╱ ╲<br/>Tài xế"]
    O["◯<br/>╱│╲<br/>╱ ╲<br/>Nhân viên<br/>nhà xe"]
    A["◯<br/>╱│╲<br/>╱ ╲<br/>Quản trị viên<br/>nền tảng"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X32(["UC-32 · Xem chuyến được phân công"])
        X33(["UC-33 · Xem danh sách hành khách"])
        X34(["UC-34 · Cập nhật trạng thái chuyến xe"])
        X35(["UC-35 · Kiểm tra vé"])
        X36(["UC-36 · Xác nhận hành khách lên xe"])
        X37(["UC-37 · Hủy chuyến xe"])
    end
    D --- X32
    O --- X33
    D --- X33
    X33 --- A
    O --- X34
    D --- X34
    O --- X35
    D --- X35
    X35 --- A
    O --- X36
    D --- X36
    X36 --- A
    O --- X37
    classDef human fill:transparent,stroke:transparent
    class D,O,A human
    style SYS fill:#fcfcff,stroke:#8785ab
```

## Hình 9. Quản trị nền tảng

```mermaid
flowchart LR
    A["◯<br/>╱│╲<br/>╱ ╲<br/>Quản trị viên<br/>nền tảng"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X38(["UC-38 · Quản lý tài khoản người dùng"])
        X39(["UC-39 · Phân quyền người dùng"])
        X40(["UC-40 · Tạo và tra cứu tổ chức nhà xe"])
        X41(["UC-41 · Quản lý thành viên tổ chức"])
        X42(["UC-42 · Quản lý mã giảm giá"])
    end
    A --- X38
    A --- X39
    A --- X40
    A --- X41
    A --- X42
    classDef human fill:transparent,stroke:transparent
    class A human
    style SYS fill:#fcfcff,stroke:#8785ab
```

## Hình 10. Giao dịch, đối soát và báo cáo

```mermaid
flowchart LR
    S["◯<br/>╱│╲<br/>╱ ╲<br/>Hỗ trợ<br/>nền tảng"]
    A["◯<br/>╱│╲<br/>╱ ╲<br/>Quản trị viên<br/>nền tảng"]
    F["◯<br/>╱│╲<br/>╱ ╲<br/>Tài chính<br/>nền tảng"]
    O["◯<br/>╱│╲<br/>╱ ╲<br/>Nhân viên<br/>nhà xe"]
    B["«hệ thống ngoài»<br/>Power BI"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X43(["UC-43 · Tra cứu đơn đặt vé"])
        X44(["UC-44 · Tra cứu thanh toán và hoàn tiền"])
        X45(["UC-45 · Xem lịch sử giao dịch"])
        X46(["UC-46 · Ghi nhận chuyển khoản hoàn tiền"])
        X47(["UC-47 · Xem quyết toán nhà xe"])
        X48(["UC-48 · Lập khoản chi cho nhà xe"])
        X49(["UC-49 · Xác nhận đã nhận tiền quyết toán"])
        X50(["UC-50 · Xem báo cáo và thống kê"])
        X51(["UC-51 · Xem báo cáo nhúng Power BI"])
    end
    A --- X43
    S --- X43
    X43 --- O
    A --- X44
    F --- X44
    X44 --- O
    A --- X45
    A --- X46
    F --- X46
    A --- X47
    F --- X47
    X47 --- O
    A --- X48
    F --- X48
    X49 --- O
    A --- X50
    F --- X50
    X50 --- O
    X51 --- O
    X51 --- B
    classDef human fill:transparent,stroke:transparent
    class S,A,F,O human
    style SYS fill:#fcfcff,stroke:#8785ab
```

## Hình 11. Hỗ trợ và hợp tác

```mermaid
flowchart LR
    G["◯<br/>╱│╲<br/>╱ ╲<br/>Khách vãng lai"]
    C["◯<br/>╱│╲<br/>╱ ╲<br/>Khách hàng"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X52(["UC-52 · Gửi yêu cầu hỗ trợ"])
        X53(["UC-53 · Gửi yêu cầu hợp tác nhà xe"])
    end
    G --- X52
    X52 --- C
    G --- X53
    classDef human fill:transparent,stroke:transparent
    class G,C human
    style SYS fill:#fcfcff,stroke:#8785ab
```

## Hình 12. Áp dụng mã giảm giá

```mermaid
flowchart LR
    C["◯<br/>╱│╲<br/>╱ ╲<br/>Khách hàng"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        X(["UC-13 · Đặt vé"])
        Y(["UC-14 · Áp dụng mã giảm giá"])
        Y -. "«extend»" .-> X
    end
    C --- X
    style C fill:transparent,stroke:transparent
    style SYS fill:#fcfcff,stroke:#8785ab
```

## Hình 13. Hủy vé

```mermaid
flowchart LR
    C["◯<br/>╱│╲<br/>╱ ╲<br/>Khách hàng"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        X(["UC-19 · Hủy vé"])
        Y(["Tính phí và số tiền hoàn"])
        X -. "«include»" .-> Y
    end
    C --- X
    style C fill:transparent,stroke:transparent
    style SYS fill:#fcfcff,stroke:#8785ab
```

## Hình 14. Tra cứu vé

```mermaid
flowchart LR
    C["◯<br/>╱│╲<br/>╱ ╲<br/>Khách vãng lai"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        X(["UC-18 · Tra cứu vé bằng mã<br/>và thông tin liên hệ"])
        Y(["Xác minh thông tin liên hệ"])
        X -. "«include»" .-> Y
    end
    K["◯<br/>╱│╲<br/>╱ ╲<br/>Khách hàng"]
    K --- X
    C --- X
    style K fill:transparent,stroke:transparent
    style C fill:transparent,stroke:transparent
    style SYS fill:#fcfcff,stroke:#8785ab
```

## Đối chiếu mã

| Mã báo cáo | Tên | Mã cũ trong bản OOAD | Yêu cầu SRS liên quan |
|---|---|---|---|
| UC-01 | Đăng ký và kích hoạt tài khoản | UC-AUTH-01 | UC-AUTH-01 |
| UC-02 | Đăng nhập | UC-AUTH-02 | UC-AUTH-02 |
| UC-03 | Đăng xuất | UC-AUTH-03 | UC-AUTH-03 |
| UC-04 | Khôi phục mật khẩu | UC-AUTH-04 | UC-AUTH-04 |
| UC-05 | Xem và cập nhật hồ sơ | UC-PROFILE-01a | UC-PROFILE-01 |
| UC-06 | Đổi mật khẩu | UC-PROFILE-01b | UC-PROFILE-01 |
| UC-07 | Xác minh số điện thoại | UC-PROFILE-01c | UC-PROFILE-01 |
| UC-08 | Cập nhật tùy chọn cá nhân | UC-BS-03 | Bổ sung |
| UC-09 | Tìm kiếm chuyến xe | UC-SEARCH-01a | UC-SEARCH-01 |
| UC-10 | Xem chi tiết chuyến xe | UC-SEARCH-01b | UC-SEARCH-01 |
| UC-11 | Xem sơ đồ ghế | UC-BOOK-01a | UC-BOOK-01 |
| UC-12 | Giữ ghế | UC-BOOK-01b | UC-BOOK-01 |
| UC-13 | Đặt vé | UC-BOOK-01c | UC-BOOK-01 |
| UC-14 | Áp dụng mã giảm giá | UC-PROMO-01a | UC-PROMO-01 |
| UC-15 | Thanh toán trả trước | UC-PAY-01 | UC-PAY-01 |
| UC-16 | Xem đơn đặt vé | UC-BOOK-02 | UC-BOOK-02 |
| UC-17 | Xem vé điện tử | UC-TICKET-01a | UC-TICKET-01 |
| UC-18 | Tra cứu vé bằng mã và thông tin liên hệ | UC-TICKET-01b | UC-TICKET-01 |
| UC-19 | Hủy vé | UC-CANCEL-01a | UC-CANCEL-01 |
| UC-20 | Theo dõi khoản hoàn tiền | UC-CANCEL-01b | UC-CANCEL-01 |
| UC-21 | Xem thông báo | UC-NOTIF-01a | UC-NOTIF-01 |
| UC-22 | Đánh dấu thông báo đã đọc | UC-NOTIF-01b | UC-NOTIF-01 |
| UC-23 | Quản lý thông tin nhà xe | UC-OPS-01a | UC-OPS-01 |
| UC-24 | Quản lý thành viên nhà xe | UC-OPS-01b | UC-OPS-01 |
| UC-25 | Quản lý phương tiện | UC-OPS-02a | UC-OPS-02 |
| UC-26 | Cấu hình sơ đồ ghế | UC-OPS-02b | UC-OPS-02 |
| UC-27 | Quản lý hồ sơ tài xế | UC-OPS-03 | UC-OPS-03 |
| UC-28 | Quản lý tuyến đường và điểm dừng | UC-OPS-04 | UC-OPS-04 |
| UC-29 | Xem lịch chuyến xe | UC-OPS-05a | UC-OPS-05 |
| UC-30 | Lập lịch chuyến xe | UC-OPS-05b | UC-OPS-05 |
| UC-31 | Công bố chuyến xe | UC-OPS-05c | UC-OPS-05 |
| UC-32 | Xem chuyến được phân công | UC-OPS-06a | UC-OPS-06 |
| UC-33 | Xem danh sách hành khách | UC-OPS-06b | UC-OPS-06 |
| UC-34 | Cập nhật trạng thái chuyến xe | UC-OPS-06c | UC-OPS-06 |
| UC-35 | Kiểm tra vé | UC-DRIVER-01a | UC-DRIVER-01 |
| UC-36 | Xác nhận hành khách lên xe | UC-DRIVER-01b | UC-DRIVER-01 |
| UC-37 | Hủy chuyến xe | UC-TRIP-01 | UC-TRIP-01 |
| UC-38 | Quản lý tài khoản người dùng | UC-ADMIN-01a | UC-ADMIN-01 |
| UC-39 | Phân quyền người dùng | UC-ADMIN-01b | UC-ADMIN-01 |
| UC-40 | Tạo và tra cứu tổ chức nhà xe | UC-ADMIN-01c | UC-ADMIN-01 |
| UC-41 | Quản lý thành viên tổ chức | UC-ADMIN-01d | UC-ADMIN-01 |
| UC-42 | Quản lý mã giảm giá | UC-PROMO-01b | UC-PROMO-01 |
| UC-43 | Tra cứu đơn đặt vé | UC-ADMIN-02a | UC-ADMIN-02 |
| UC-44 | Tra cứu thanh toán và hoàn tiền | UC-ADMIN-02b | UC-ADMIN-02 |
| UC-45 | Xem lịch sử giao dịch | UC-ADMIN-02c | UC-ADMIN-02 |
| UC-46 | Ghi nhận chuyển khoản hoàn tiền | UC-ADMIN-02d | UC-ADMIN-02 |
| UC-47 | Xem quyết toán nhà xe | UC-ADMIN-02e | UC-ADMIN-02 |
| UC-48 | Lập khoản chi cho nhà xe | UC-ADMIN-02f | UC-ADMIN-02 |
| UC-49 | Xác nhận đã nhận tiền quyết toán | UC-ADMIN-02g | UC-ADMIN-02 |
| UC-50 | Xem báo cáo và thống kê | UC-REPORT-01a | UC-REPORT-01 |
| UC-51 | Xem báo cáo nhúng Power BI | UC-REPORT-01b | UC-REPORT-01 |
| UC-52 | Gửi yêu cầu hỗ trợ | UC-BS-01 | Bổ sung |
| UC-53 | Gửi yêu cầu hợp tác nhà xe | UC-BS-02 | Bổ sung |

Các chức năng bổ sung gồm cập nhật tùy chọn cá nhân, gửi yêu cầu hỗ trợ và đề nghị hợp tác. Tiếp nhận yêu cầu không đồng nghĩa với hoàn thành quy trình xử lý khiếu nại. Phần tự làm mới phiên là hành vi của hệ thống, được mô tả trong đặc tả UC-03.

## Căn cứ rà soát theo phiên bản 0f5a61a3

| Nhóm | Nguồn đối chiếu trong kho mã |
|---|---|
| Vai trò và phạm vi | [Vai trò Identity](../../database/identity/001_initial.sql), [thành viên nhà xe](../../../src/services/identity/BusTicketPlatform.Identity.Api/IdentityOperatorStaffEndpoints.cs) |
| Chuyến xe | [TransportService](../../../src/services/transport/BusTicketPlatform.Transport.Application/TransportService.cs) · FleetRoles, OperateRoles, CancelRoles |
| Tra cứu và kiểm vé | [BookingEndpoints](../../../src/services/booking/BusTicketPlatform.Booking.Api/BookingEndpoints.cs), [BookingService](../../../src/services/booking/BusTicketPlatform.Booking.Application/BookingService.cs) · LookupTicketsAsync, SearchBookingsAsync, CanCheckInAsync |
| Giao dịch | [PaymentService](../../../src/services/payment/BusTicketPlatform.Payment.Application/PaymentService.cs), [lịch sử giao dịch](../../../src/services/payment/BusTicketPlatform.Payment.Api/AdminPaymentAuditEndpoints.cs) |
| Báo cáo | [ReportingService](../../../src/services/reporting/BusTicketPlatform.Reporting.Application/ReportingService.cs), [điều kiện Power BI](../../../src/services/reporting/BusTicketPlatform.Reporting.Api/Program.cs) |
| Liên hệ | [Notification API](../../../src/services/notification/BusTicketPlatform.Notification.Api/Program.cs) |

Các quyền được đối chiếu ở mức mã nguồn. Cần kiểm thử xuyên suốt qua Gateway và giao diện nếu dùng làm kết quả nghiệm thu.
