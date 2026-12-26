<div align="center">

<img src="src/apps/web/src/assets/brand/blue-official-logo.png" width="184" alt="BLUE">

# BLUE · Hệ thống đặt vé xe khách trực tuyến

**Đồ án PBL6** &nbsp;·&nbsp; Web và ứng dụng di động

[Chức năng](#chức-năng) · [Giao diện](#giao-diện) · [Kiến trúc](#kiến-trúc) · [Tài liệu](#tài-liệu) · [Cài đặt](#cài-đặt)

</div>

BLUE kết nối hành khách, nhà xe và tài xế từ lúc tìm chuyến đến khi lên xe. Hành khách có thể đặt nhiều ghế trong một đơn, nhận vé điện tử và xuất trình mã QR. Nhà xe theo dõi từng đặt chỗ, còn tài xế kiểm vé trên điện thoại theo danh sách khách của chuyến.

## Chức năng

| Vai trò | Nền tảng | Nghiệp vụ |
|---|---|---|
| **Hành khách** | Web, di động | So sánh giờ chạy và giá vé, chọn ghế, nhập thông tin từng người, thanh toán, tra cứu và hủy vé. |
| **Nhà xe** | Web | Quản lý tuyến, điểm dừng, phương tiện và tài xế. Lập lịch chuyến, theo dõi giao dịch, xử lý yêu cầu hoàn tiền và xem doanh thu. |
| **Tài xế** | Di động | Xem lộ trình, bắt đầu đón khách, quét QR hoặc nhập mã vé. Cập nhật trạng thái xuất bến, đến nơi và hoàn thành chuyến. |
| **Quản trị viên** | Web | Quản lý tổ chức và nhân viên, tra cứu đơn đặt vé, kiểm tra thanh toán và theo dõi các khoản hoàn tiền trên toàn hệ thống. |

## Giao diện

[Khám phá](#khám-phá-và-tìm-chuyến) · [Đặt vé](#đặt-vé) · [Vé điện tử](#vé-điện-tử-và-hỗ-trợ) · [Nhà xe](#điều-hành-nhà-xe) · [Quản trị](#quản-trị-hệ-thống)

Ảnh chụp từ ba cổng web với dữ liệu mô phỏng. Chọn ảnh để xem ở kích thước gốc.

### Khám phá và tìm chuyến

Hành khách có thể bắt đầu từ một điểm đến gợi ý hoặc nhập sẵn nơi đi, nơi đến, ngày khởi hành và số người. Trên trang kết quả, bộ lọc giúp thu hẹp lựa chọn theo khung giờ, loại xe và giá vé.

| Trang chủ và biểu mẫu tìm chuyến | Điểm đến và ưu đãi |
|:---:|:---:|
| [![Trang chủ và biểu mẫu tìm chuyến](docs/screenshots/home.png)](docs/screenshots/home.png) | [![Điểm đến và ưu đãi](docs/screenshots/explore.png)](docs/screenshots/explore.png) |
| **So sánh các chuyến xe** | **Hỏi BLUE ngay trên trang kết quả** |
| [![So sánh các chuyến xe](docs/screenshots/trips.png)](docs/screenshots/trips.png) | [![Hỏi BLUE ngay trên trang kết quả](docs/screenshots/assistant.png)](docs/screenshots/assistant.png) |

### Đặt vé

Ví dụ dưới đây là một đơn từ TP. Hồ Chí Minh đi Đà Lạt cho hai hành khách. Mỗi ghế gắn với một người. Trước khi thanh toán, người đặt có thể kiểm tra lại hành trình, thông tin liên hệ và tổng tiền.

| Chọn ghế A01 và A02 | Thông tin hành khách theo ghế |
|:---:|:---:|
| [![Chọn ghế A01 và A02](docs/screenshots/seats.png)](docs/screenshots/seats.png) | [![Thông tin hành khách theo ghế](docs/screenshots/passengers.png)](docs/screenshots/passengers.png) |
| **Kiểm tra đơn đặt vé** | **Chọn phương thức thanh toán** |
| [![Kiểm tra đơn đặt vé](docs/screenshots/review.png)](docs/screenshots/review.png) | [![Chọn phương thức thanh toán](docs/screenshots/payment.png)](docs/screenshots/payment.png) |

### Vé điện tử và hỗ trợ

Sau khi thanh toán thành công, hành khách dùng mã đặt vé cùng email hoặc số điện thoại đã đăng ký để mở lại vé. Mã QR trên vé dùng để kiểm tra khi lên xe.

| Kết quả thanh toán | Tra cứu bằng mã đặt vé |
|:---:|:---:|
| [![Kết quả thanh toán](docs/screenshots/success.png)](docs/screenshots/success.png) | [![Tra cứu bằng mã đặt vé](docs/screenshots/tickets-lookup.png)](docs/screenshots/tickets-lookup.png) |
| **Vé điện tử và mã QR** | **Trung tâm hỗ trợ hành khách** |
| [![Vé điện tử và mã QR](docs/screenshots/ticket.png)](docs/screenshots/ticket.png) | [![Trung tâm hỗ trợ hành khách](docs/screenshots/support.png)](docs/screenshots/support.png) |

### Điều hành nhà xe

Nhà xe thiết lập hành trình và lịch chạy khi mở bán. Khi có khách đặt chỗ, nhân viên có thể mở từng giao dịch để kiểm tra số tiền, trạng thái thanh toán và xử lý yêu cầu hủy vé.

| Tạo chuyến và thiết lập lộ trình | Đặt chỗ và giao dịch |
|:---:|:---:|
| [![Tạo chuyến và thiết lập lộ trình](docs/screenshots/operator-trips-new.png)](docs/screenshots/operator-trips-new.png) | [![Đặt chỗ và giao dịch](docs/screenshots/operator-bookings.png)](docs/screenshots/operator-bookings.png) |
| **Chi tiết một giao dịch** | **Yêu cầu hủy vé và hoàn tiền** |
| [![Chi tiết một giao dịch](docs/screenshots/operator-detail.png)](docs/screenshots/operator-detail.png) | [![Yêu cầu hủy vé và hoàn tiền](docs/screenshots/operator-refund-requests.png)](docs/screenshots/operator-refund-requests.png) |

### Quản trị hệ thống

Quản trị viên quản lý các tổ chức tham gia nền tảng và tài khoản nhân viên. Hai danh sách thanh toán và hoàn tiền cho phép tra cứu riêng từng loại giao dịch theo thời gian và trạng thái.

| Danh sách tổ chức | Quản lý nhân viên |
|:---:|:---:|
| [![Danh sách tổ chức](docs/screenshots/admin-organizations.png)](docs/screenshots/admin-organizations.png) | [![Quản lý nhân viên](docs/screenshots/admin-staff.png)](docs/screenshots/admin-staff.png) |
| **Giao dịch thanh toán** | **Theo dõi hoàn tiền** |
| [![Giao dịch thanh toán](docs/screenshots/admin-payments.png)](docs/screenshots/admin-payments.png) | [![Theo dõi hoàn tiền](docs/screenshots/admin-refunds.png)](docs/screenshots/admin-refunds.png) |

## Kiến trúc

Ba cổng web và ứng dụng di động gửi yêu cầu qua **API Gateway**. Hệ thống chia nghiệp vụ thành sáu dịch vụ, mỗi dịch vụ quản lý một cơ sở dữ liệu PostgreSQL riêng.

[![Kiến trúc BLUE với API Gateway, sáu dịch vụ và hạ tầng dữ liệu](docs/SystemArchitecture.png)](docs/SystemArchitecture.png)

| Thành phần | Công nghệ và trách nhiệm |
|---|---|
| [Web](src/apps/web/README.md) | React, TypeScript và React Router. Ba cổng khách hàng, nhà xe và quản trị dùng chung các thành phần giao diện. |
| [Di động](src/apps/mobile/README.md) | React Native và Expo cho hành khách và tài xế. |
| [API Gateway](src/gateway/) | ASP.NET Core và YARP định tuyến yêu cầu đến dịch vụ phụ trách. |
| [Dịch vụ nghiệp vụ](src/services/) | C# và .NET 10. Identity quản lý danh tính, Transport quản lý chuyến, Booking quản lý đặt vé, Payment xử lý giao dịch, Notification gửi thông báo và Reporting tổng hợp số liệu. |
| [Dữ liệu và sự kiện](docs/contracts/README.md) | PostgreSQL lưu dữ liệu nghiệp vụ, Redis lưu bộ nhớ đệm và RabbitMQ chuyển sự kiện giữa các dịch vụ. |
| [Báo cáo](analytics/power-bi/README.md) | Power BI hiển thị số liệu vận hành và doanh thu theo nhà xe. |

## Tài liệu

| Mục đích | Tài liệu tham khảo |
|---|---|
| Tìm hiểu đồ án | [Báo cáo PBL6](docs/bao-cao/README.md) · [Đặc tả yêu cầu SRS](docs/SRS-PBL6.docx) |
| Đọc thiết kế | [Thiết kế hệ thống](docs/system-design/README.md) · [Thiết kế chi tiết](docs/detailed-design/README.md) · [Sơ đồ](docs/diagrams/README.md) |
| Phát triển và kiểm thử | [Mã nguồn](src/README.md) · [Cơ sở dữ liệu](docs/database/README.md) · [OpenAPI và AsyncAPI](docs/contracts/README.md) · [Postman](postman/README.md) |
| Triển khai | [Hướng dẫn PDF](docs/05-Huong-dan-trien-khai-PBL6.pdf) · [Bản Word](docs/05-Huong-dan-trien-khai-PBL6.docx) · [Mục lục tài liệu](docs/README.md) |

## Cài đặt

### Chạy trên Windows

1. Tải mã nguồn về máy và mở Docker Desktop ở chế độ Linux containers.
2. Từ thư mục gốc, chạy [Setup-PBL6.ps1](Setup-PBL6.ps1) theo [hướng dẫn thiết lập môi trường](src/data-backup/README.md). Lần đầu cài đặt, script chuẩn bị dữ liệu mô phỏng của 16 nhà xe.
3. Chờ script kiểm tra xong Gateway và ba cổng web, sau đó đăng nhập bằng tài khoản tương ứng bên dưới.

### Tài khoản thử nghiệm

Các tài khoản trong bộ dữ liệu cục bộ dùng chung mật khẩu `CustomerPass1`.

| Cổng truy cập | Tài khoản |
|---|---|
| [Khách hàng · 5173](http://localhost:5173/login) | `customer.00001@demo.blue.example.test` |
| [Nhà xe Hải Vân Lam · 5174](http://localhost:5174/login) | `operator.01@demo.blue.example.test` |
| [Quản trị viên · 5175](http://localhost:5175/login) | `admin@demo.blue.example.test` |

### Ứng dụng di động và tích hợp

- **Android** — Làm theo [hướng dẫn BLUE Mobile](src/apps/mobile/README.md) để kết nối máy ảo Android với dữ liệu đang dùng trên web.
- **Thanh toán và OTP** — Kiểm tra [cấu hình môi trường](.env.example) và [hướng dẫn SePay](docs/implementation/sepay-integration.md) trước khi thử giao dịch.
- **Power BI** — Thiết lập [báo cáo nhúng](analytics/power-bi/README.md) và quyền truy cập dữ liệu theo nhà xe.
