# 2.2. Tác nhân và mô hình Use Case

BLUE cho phép hành khách tìm chuyến, đặt vé và lên xe. Nhà xe tổ chức chuyến và quản lý đặt chỗ. Nhân sự nền tảng quản trị tài khoản, hỗ trợ tra cứu và đối soát giao dịch.

## Trình tự phân tích

1. [Xác định tác nhân](actors.md) — ranh giới hệ thống, mục tiêu, phạm vi quyền.
2. [Xác định Use Case theo tác nhân](use-cases-by-actor.md) — bảng tra theo vai trò và 28 mã của [SRS](../../SRS-PBL6.docx).
3. Đọc hình tổng quát bên dưới rồi chọn một trong sáu nhóm để xem sơ đồ và đặc tả.
4. Dùng [sơ đồ tuần tự](../02-03-sequence-diagrams/README.md) để xem trao đổi giữa các dịch vụ và [sơ đồ trạng thái](../02-05-state-machine-diagrams/README.md) để xem các chuyển trạng thái.

## Sơ đồ tổng quát

Hình chỉ chọn các mục tiêu tiêu biểu. Tác nhân bên ngoài khung BLUE tương tác với một hoặc nhiều ca sử dụng.

```mermaid
flowchart LR
    G["◯<br/>╱│╲<br/>╱ ╲<br/>Khách vãng lai"]
    C["◯<br/>╱│╲<br/>╱ ╲<br/>Khách hàng"]
    O["◯<br/>╱│╲<br/>╱ ╲<br/>Nhân viên nhà xe"]
    D["◯<br/>╱│╲<br/>╱ ╲<br/>Tài xế"]
    A["◯<br/>╱│╲<br/>╱ ╲<br/>Nhân sự nền tảng"]
    P["«hệ thống ngoài»<br/>SePay"]
    N["«hệ thống ngoài»<br/>Dịch vụ gửi thông báo"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X1(["UC-AUTH-01<br/>Đăng ký và kích hoạt tài khoản"])
        X6(["UC-SEARCH-01<br/>Tìm và xem chuyến"])
        X7(["UC-BOOK-01<br/>Giữ ghế và tạo đơn"])
        X10(["UC-PAY-01<br/>Thanh toán và nhận vé"])
        X18(["UC-OPS-06<br/>Vận hành chuyến và xem danh sách khách"])
        X17(["UC-OPS-05<br/>Tạo và mở bán chuyến"])
        X25(["UC-ADMIN-01<br/>Quản lý người dùng, tổ chức và quyền"])
        X26(["UC-ADMIN-02<br/>Tra cứu và đối soát giao dịch"])

    end
    G --- X1
    G --- X6
    C --- X6
    C --- X7
    C --- X10
    O --- X18
    D --- X18
    O --- X17
    A --- X25
    A --- X26
    O --- X26
    X1 --- N
    X10 --- P
    classDef actor fill:transparent,stroke:transparent
    class G,C,O,D,A actor
    style SYS fill:transparent
```

## Sáu nhóm nghiệp vụ

| Nhóm | Số UC | Nội dung cần làm rõ |
|---|---:|---|
| [2.2.1 Định danh và hồ sơ](01-identity-and-profile.md) | 5 | Khi nào cần xác minh và khi nào dùng phiên có sẵn? |
| [2.2.2 Tìm chuyến, đặt chỗ và vé](02-search-booking-ticket.md) | 4 | Ai được đặt chỗ và ai được xem vé? |
| [2.2.3 Thanh toán, hủy và đổi vé](03-payment-cancellation-change.md) | 3 | Khi nào được phát vé hoặc yêu cầu hoàn tiền? |
| [2.2.4 Vận hành nhà xe và kiểm vé](04-operator-trip-checkin.md) | 8 | Ai được mở bán, kiểm vé và hủy chuyến? |
| [2.2.5 Khuyến mãi, đánh giá và thông báo](05-promotion-review-notification.md) | 4 | Phần nào đã có và phần nào là thiết kế mở rộng? |
| [2.2.6 Quản trị và báo cáo](06-administration-reporting.md) | 4 | Tra cứu đơn, ghi nhận tiền và báo cáo khác nhau thế nào? |

## Cách đọc sơ đồ

| Ký pháp | Ý nghĩa | Ví dụ |
|---|---|---|
| Đường liền | Tác nhân tham gia một ca sử dụng. | Tài xế kiểm vé. |
| «include» | Mũi tên từ ca cơ sở đến hành vi bắt buộc trong luồng tương ứng. | Hủy vé cần tính phí và số tiền hoàn. |
| «extend» | Mũi tên từ hành vi tùy điều kiện về ca cơ sở. | Áp dụng mã khi khách nhập mã trong lúc đặt vé. |

Các hình dùng Mermaid flowchart để biểu diễn quan hệ Use Case. Vị trí trái phải không biểu thị thứ tự thời gian. Hình bầu dục không có mã mô tả hành vi bên trong một ca sử dụng. Mục ghi “mở rộng” thuộc thiết kế dự kiến. Các nhận xét về triển khai dựa trên đối chiếu mã nguồn tại `0f5a61a3`, chưa thay thế kiểm thử tích hợp.
