# 3.2. Phân loại Class theo cách lưu trữ dữ liệu

Khi khách hàng đặt vé, Booking lưu đơn, từng ghế và thông tin hành khách. Reporting nhận dữ liệu đơn để cập nhật báo cáo. Dữ liệu của cùng một đơn vì thế xuất hiện ở nhiều nơi, với mục đích và thời gian sử dụng khác nhau.

## 3.2.1. Persistent Class

Các Class dưới đây biểu diễn dữ liệu cần tra cứu sau khi nghiệp vụ kết thúc. Cột khóa chính ghi khóa của bảng lưu dữ liệu. Tên Class thuộc mô hình nghiệp vụ ở mục 3.1 và có thể khác tên bảng hoặc kiểu dữ liệu trong mã nguồn.

### Identity

[Lược đồ Class](./01-identity-domain.md) · [Cấu trúc bảng](../../database/identity/001_initial.sql)

| Class | Bảng | Khóa chính | Dữ liệu và ràng buộc |
|---|---|---|---|
| `User` | `users` | `id` | Tài khoản đăng nhập, email, số điện thoại và trạng thái tài khoản. |
| `VerificationChallenge` | `auth_challenges` | `id` | Phân biệt mục đích xác minh bằng `challenge_type`. Lưu mã đã băm, hạn sử dụng và số lần nhập sai. |
| `RefreshSession` | `refresh_sessions` | `id` | Nhóm các phiên theo `family_id`. Khi đổi token, `replaced_by_session_id` trỏ đến phiên kế tiếp. |
| `Role` | `roles` | `id` | Xác định vai trò qua mã và phạm vi áp dụng. |
| `Permission` | `permissions` | `id` | Xác định thao tác được phép thực hiện trên từng tài nguyên. |
| `UserRole` | `user_roles` | `id` | Gắn người dùng với vai trò. `organization_id_external` xác định nhà xe khi vai trò áp dụng trong một tổ chức. |
| `OrganizationMembership` | `organization_memberships` | `id` | Ghi nhận thời gian bắt đầu, kết thúc và trạng thái thành viên của nhà xe. |
| `SecurityAudit` | `security_audits` | `id` | Lưu người thao tác, tài khoản chịu tác động, kết quả và thời điểm để truy vết. |

Yêu cầu xác minh số điện thoại có [bảng riêng](../../database/identity/003_phone_verification.sql) là `phone_verification_requests`. Quan hệ nhiều–nhiều giữa `Role` và `Permission` dùng bảng `role_permissions` với khóa ghép `(role_id, permission_id)`. `UserRole` chỉ biểu diễn việc gán vai trò cho người dùng.

### Transport

[Lược đồ Class](./02-transport-domain.md) · [Cấu trúc bảng](../../database/transport/001_initial.sql)

| Class | Bảng | Khóa chính | Dữ liệu và ràng buộc |
|---|---|---|---|
| `Organization` | `organizations` | `id` | Lưu thông tin nhà xe, tỷ lệ hoa hồng và quyền cho phép trả sau. |
| `Bus` | `buses` | `id` | Mỗi xe thuộc một nhà xe. Biển số chuẩn hóa dùng để đối chiếu xe. |
| `Seat` | `seats` | `id` | Xác định vị trí ghế theo xe, mã ghế, tầng, hàng và cột. |
| `DriverProfile` | `driver_profiles` | `id` | Liên kết tài xế với tài khoản và nhà xe, lưu ngày hết hạn bằng lái. |
| `Route` | `routes` | `id` | Xác định điểm đầu và điểm cuối qua hai tham chiếu đến `stops`. |
| `Stop` | `stops` | `id` | Lưu địa chỉ và tọa độ của điểm dừng dùng chung cho nhiều tuyến. |
| `RouteStop` | `route_stops` | `id` | Xác định thứ tự điểm dừng và quyền đón, trả khách trên từng tuyến. |
| `Trip` | `trips` | `id` | Gắn tuyến với xe và giờ xuất phát. Trạng thái chuyến và `sellable` quyết định khả năng mở bán. |
| `DriverAssignment` | `driver_assignments` | `id` | Ghi nhận tài xế, chuyến và khoảng thời gian phân công để kiểm tra trùng lịch. |

Một điểm dừng có thể thuộc nhiều tuyến. Quy định đón, trả khách thuộc `RouteStop` vì cùng một điểm có thể cho phép đón khách trên tuyến này và chỉ trả khách trên tuyến khác.

### Booking

[Lược đồ Class](./03-booking-domain.md) · [Cấu trúc bảng](../../database/booking/001_initial.sql)

| Class | Bảng | Khóa chính | Dữ liệu và ràng buộc |
|---|---|---|---|
| `TripSnapshot` | `trip_snapshots` | `trip_id` | Giữ thông tin chuyến tại Booking để tra cứu giá và điều kiện bán vé. |
| `TripSeat` | `trip_seats` | `id` | Mã ghế duy nhất trong một chuyến. `active_hold_id` và `active_booking_item_id` cho biết lượt giữ hoặc mục đặt vé hiện tại. |
| `SeatHold` | `seat_holds` | `id` | Lưu chủ lượt giữ, hạn giữ ghế và `idempotency_key` để nhận diện yêu cầu lặp. |
| `SeatHoldItem` | `seat_hold_items` | `(seat_hold_id, trip_seat_id)` | Mỗi ghế chỉ xuất hiện một lần trong cùng lượt giữ. `unit_price` ghi nhận giá tại thời điểm giữ. |
| `Booking` | `bookings` | `id` | Lưu mã đơn, lượt giữ ghế, trạng thái, số tiền giảm và tổng tiền phải trả. |
| `BookingItem` | `booking_items` | `id` | Mỗi mục trong đơn gắn với một ghế của chuyến và có thành tiền riêng. |
| `Passenger` | `passengers` | `id` | Thông tin hành khách gắn với từng mục đặt vé qua `booking_item_id` duy nhất. |
| `Ticket` | `tickets` | `id` | Mỗi mục đặt vé có tối đa một vé. Mã công khai, trạng thái và thời điểm sử dụng phục vụ soát vé. |
| `Promotion` | `coupons` | `code` | Tra cứu ưu đãi theo mã. Điều kiện áp dụng gồm giá trị đơn tối thiểu, tỷ lệ và mức giảm tối đa. |
| `PromotionRedemption` | `bookings` | `id` | Đơn ghi nhận mã đã áp dụng tại `coupon_code` và số tiền giảm tại `discount_amount`. Mức giảm từng ghế nằm trong `booking_items`. |

`SeatHoldItem` dùng khóa ghép trong cơ sở dữ liệu. `Promotion` dùng [mã ưu đãi](../../database/booking/002_coupons.sql) làm khóa. Khi áp dụng mã, [BookingRepository](../../../src/services/booking/BusTicketPlatform.Booking.Infrastructure/Persistence/BookingRepository.cs) ghi kết quả vào đơn. Vì vậy, khóa ở dòng `PromotionRedemption` là khóa của đơn chứa dữ liệu này.

### Payment

[Lược đồ Class](./04-payment-domain.md) · [Cấu trúc bảng](../../database/payment/001_initial.sql)

| Class | Bảng | Khóa chính | Dữ liệu và ràng buộc |
|---|---|---|---|
| `Payment` | `payments` | `id` | Gắn giao dịch với đơn qua `booking_id_external`. Một đơn có thể phát sinh nhiều giao dịch. |
| `PaymentAttempt` | `payment_attempts` | `id` | Phân biệt từng lần thử theo cặp `payment_id` và `attempt_no`. |
| `WebhookReceipt` | `webhook_receipts` | `id` | Cặp `provider` và `external_event_id` nhận diện thông báo trùng. Có thể tiếp nhận trước khi khớp được giao dịch. |
| `Refund` | `refunds` | `id` | Theo dõi khoản hoàn theo giao dịch và mã tham chiếu hoàn tiền. |
| `ReconciliationCase` | `reconciliation_cases` | `id` | Ghi nhận sai lệch qua `discrepancy_key`. Có thể mở hồ sơ khi chưa xác định được giao dịch. |
| `BookingSettlement` | `booking_settlements` | `id` | Tổng hợp hoa hồng và tiền nhà xe được nhận theo từng đơn. Đơn trả sau có thể chưa có `payment_id`. |
| `LedgerEntry` | `ledger_entries` | `id` | Ghi từng bút toán của lần quyết toán theo loại và số tiền. |
| `OperatorPayout` | `operator_payouts` | `id` | Ghi số tiền chi trả cho một nhà xe trong kỳ từ `period_start` đến `period_end`. |

[Thay đổi cho SePay](../../database/payment/002_sepay.sql) cho phép một đơn có nhiều giao dịch. Cần phân biệt giao dịch mới với lần thử tiếp theo của cùng một giao dịch. `PaymentAttempt` chỉ tăng số thứ tự trong phạm vi một `Payment`.

### Notification

[Lược đồ Class](./05-notification-domain.md) · [Cấu trúc bảng](../../database/notification/001_initial.sql)

| Class | Bảng | Khóa chính | Dữ liệu và ràng buộc |
|---|---|---|---|
| `Notification` | `notifications` | `id` | Cặp `source_message_id` và `user_id_external` ngăn tạo trùng thông báo cho cùng người nhận. `read_at` ghi thời điểm đọc. |
| `DeliveryAttempt` | `delivery_attempts` | `id` | Theo dõi các lần gửi của từng thông báo theo kênh và số thứ tự lần thử. |
| `Template` | `templates` | `id` | Chọn phiên bản mẫu theo mã, kênh, ngôn ngữ và phiên bản. |
| `UserPreference` | `customer_preferences` | `user_id` | Identity lưu tùy chọn nhắc chuyến và nhận ưu đãi trong trường JSONB `preferences` của khách hàng. |

Notification phụ trách gửi và theo dõi thông báo. Identity quản lý [tùy chọn của khách hàng](../../../src/services/identity/BusTicketPlatform.Identity.Api/CustomerPreferencesEndpoints.cs) và [tạo bảng lưu tùy chọn](../../../src/services/identity/BusTicketPlatform.Identity.Infrastructure/SqlBaselineMigrator.cs).

### Reporting

[Lược đồ Class](./06-reporting-domain.md) · [Cấu trúc bảng](../../database/reporting/001_initial.sql)

| Class | Bảng | Khóa chính | Dữ liệu và ràng buộc |
|---|---|---|---|
| `RevenueProjection` | `revenue_projections` | `(organization_id_external, period_date, currency)` | Tổng hợp doanh thu và tiền hoàn theo nhà xe, ngày và loại tiền. |
| `BookingProjection` | `booking_projections` | `booking_id` | Mỗi đơn có một dòng dữ liệu báo cáo. Khi đơn thay đổi, Reporting cập nhật trạng thái và các khoản tiền trên dòng đó. |
| `OccupancyProjection` | `occupancy_projections` | `trip_id` | Tổng hợp sức chứa, số ghế đã đặt và số ghế đang giữ theo chuyến. |

Reporting lưu các kết quả tổng hợp để phục vụ truy vấn sau khi xử lý sự kiện. Ngày doanh thu được xác định theo múi giờ `Asia/Ho_Chi_Minh` từ thời điểm đặt vé.

### Các Class cần lưu dữ liệu trong thiết kế mở rộng

| Class | Phạm vi | Dữ liệu cần lưu |
|---|---|---|
| `Review` | Booking | Đánh giá của hành khách gắn với vé đã sử dụng. |
| `SupportCase` | Booking | Nội dung yêu cầu hỗ trợ, người phụ trách và trạng thái xử lý. |
| `SupportCaseHistory` | Booking | Các lần chuyển trạng thái của một yêu cầu, người thực hiện và thời điểm thay đổi. |
| `ExportJob` | Reporting | Điều kiện lọc, tiến độ xuất báo cáo, vị trí tệp và thời hạn tải. |
| `ExportDownloadAudit` | Reporting | Người tải, thời điểm tải và lần xuất báo cáo tương ứng. |

Các Class này chưa có bảng tương ứng trong schema của Booking và Reporting. Bảng [customer_requests](../../database/notification/002_customer_requests.sql) của Notification ghi nhận yêu cầu gửi đến hệ thống. Dữ liệu tiếp nhận chỉ phản ánh bước đầu của quy trình hỗ trợ.

## 3.2.2. Non-persistent Class

[Lược đồ Class thực thi](./07-design-classes.md) cho thấy cách các service phối hợp xử lý yêu cầu. Repository đọc và ghi dữ liệu, còn bản thân đối tượng Repository chỉ tồn tại trong quá trình chạy chương trình. Các Interface trong bảng mô tả những thao tác mà Class thực thi phải cung cấp.

### Identity

| Class hoặc Interface | Loại | Vai trò |
|---|---|---|
| [`AuthService`](../../../src/services/identity/BusTicketPlatform.Identity.Application/AuthService.cs) | Class | Điều phối đăng nhập, làm mới phiên và đăng xuất. |
| [`IIdentityRepository`](../../../src/services/identity/BusTicketPlatform.Identity.Application/Ports.cs) | Interface | Quy định các thao tác truy xuất tài khoản, yêu cầu xác minh và phiên đăng nhập. |
| [`IdentityRepository`](../../../src/services/identity/BusTicketPlatform.Identity.Infrastructure/Persistence/IdentityRepository.cs) | Class | Đọc và cập nhật tài khoản, mã xác minh và phiên trong Identity. |
| [`IPasswordHasher`](../../../src/services/identity/BusTicketPlatform.Identity.Application/Ports.cs) | Interface | Quy định thao tác băm và kiểm tra mật khẩu. |
| [`Argon2PasswordHasher`](../../../src/services/identity/BusTicketPlatform.Identity.Infrastructure/Security/Argon2PasswordHasher.cs) | Class | Dùng Argon2 để tạo và kiểm tra giá trị băm. |
| [`ITokenService`](../../../src/services/identity/BusTicketPlatform.Identity.Application/Ports.cs) | Interface | Quy định thao tác cấp token cho phiên đăng nhập. |
| [`JwtTokenService`](../../../src/services/identity/BusTicketPlatform.Identity.Infrastructure/Security/JwtTokenService.cs) | Class | Tạo access token chứa thông tin định danh và quyền truy cập. |

### Transport

| Class hoặc Interface | Loại | Vai trò |
|---|---|---|
| [`TransportService`](../../../src/services/transport/BusTicketPlatform.Transport.Application/TransportService.cs) | Class | Kiểm tra điều kiện lập chuyến, mở bán và hủy chuyến. |
| [`ITransportRepository`](../../../src/services/transport/BusTicketPlatform.Transport.Application/Contracts.cs) | Interface | Quy định cách truy xuất xe, tuyến, chuyến và lịch phân công. |
| [`TransportRepository`](../../../src/services/transport/BusTicketPlatform.Transport.Infrastructure/Persistence/TransportRepository.cs) | Class | Đọc dữ liệu vận tải và ghi các thay đổi của chuyến. |
| [`ITransportEvents`](../../../src/services/transport/BusTicketPlatform.Transport.Application/Contracts.cs) | Interface | Khai báo sự kiện công bố và hủy chuyến. |
| [`TransportEvents`](../../../src/services/transport/BusTicketPlatform.Transport.Infrastructure/TransportEvents.cs) | Class | Ghi sự kiện thay đổi chuyến vào Outbox để chuyển đến các service liên quan. |

### Booking

| Class hoặc Interface | Loại | Vai trò |
|---|---|---|
| [`BookingService`](../../../src/services/booking/BusTicketPlatform.Booking.Application/BookingService.cs) | Class | Điều phối giữ ghế, lập đơn, hủy đơn và soát vé. |
| [`IBookingRepository`](../../../src/services/booking/BusTicketPlatform.Booking.Application/Contracts.cs) | Interface | Khai báo thao tác trên ghế theo chuyến, lượt giữ, đơn và vé. |
| [`BookingRepository`](../../../src/services/booking/BusTicketPlatform.Booking.Infrastructure/Persistence/BookingRepository.cs) | Class | Cập nhật trạng thái ghế và lưu các thành phần của đơn trong giao dịch. |
| [`IBookingEvents`](../../../src/services/booking/BusTicketPlatform.Booking.Application/Contracts.cs) | Interface | Quy định các sự kiện phát sinh khi trạng thái đặt vé thay đổi. |
| [`BookingEvents`](../../../src/services/booking/BusTicketPlatform.Booking.Infrastructure/BookingEvents.cs) | Class | Chuẩn bị và ghi thông điệp đặt vé vào Outbox. |

### Payment

| Class hoặc Interface | Loại | Vai trò |
|---|---|---|
| [`PaymentService`](../../../src/services/payment/BusTicketPlatform.Payment.Application/PaymentService.cs) | Class | Điều phối tạo giao dịch, xác nhận thanh toán và xử lý hoàn tiền. |
| [`IPaymentRepository`](../../../src/services/payment/BusTicketPlatform.Payment.Application/PaymentService.cs) | Interface | Khai báo thao tác truy xuất giao dịch và khoản hoàn. |
| [`PaymentRepository`](../../../src/services/payment/BusTicketPlatform.Payment.Infrastructure/Persistence/PaymentRepository.cs) | Class | Thực thi cả `IPaymentRepository` và `ISePayPaymentStore`, lưu kết quả xử lý thanh toán. |
| [`ISePayPaymentStore`](../../../src/services/payment/BusTicketPlatform.Payment.Application/SePayIpn.cs) | Interface | Khai báo thao tác riêng để ghi nhận thanh toán và đưa yêu cầu hoàn tiền SePay vào hàng đợi. |
| [`PaymentEndpoints`](../../../src/services/payment/BusTicketPlatform.Payment.Api/PaymentEndpoints.cs) | Static Class | Tiếp nhận yêu cầu HTTP, gồm thông báo thanh toán từ SePay qua `SePayIpnAsync`. |

### Notification

| Class hoặc Interface | Loại | Vai trò |
|---|---|---|
| [`NotificationService`](../../../src/services/notification/BusTicketPlatform.Notification.Application/NotificationService.cs) | Class | Điều phối tạo thông báo, truy vấn danh sách và đánh dấu đã đọc. |
| [`INotificationRepository`](../../../src/services/notification/BusTicketPlatform.Notification.Application/NotificationService.cs) | Interface | Quy định thao tác lưu và tra cứu thông báo theo người nhận. |
| [`NotificationRepository`](../../../src/services/notification/BusTicketPlatform.Notification.Infrastructure/Persistence/NotificationRepository.cs) | Class | Ghi thông báo, truy vấn theo người nhận và cập nhật thời điểm đọc. |
| [`NotificationEventHandlers`](../../../src/services/notification/BusTicketPlatform.Notification.Infrastructure/NotificationEventHandlers.cs) | Class | Nhận sự kiện nghiệp vụ và chuyển nội dung cần gửi cho NotificationService. |
| [`IngestNotification`](../../../src/services/notification/BusTicketPlatform.Notification.Application/NotificationService.cs) | Record | Mang dữ liệu của một yêu cầu tạo thông báo. |
| [`NotificationDto`](../../../src/services/notification/BusTicketPlatform.Notification.Application/NotificationService.cs) | Record | Chứa thông tin thông báo trả về cho ứng dụng. |

### Reporting

| Class hoặc Interface | Loại | Vai trò |
|---|---|---|
| [`ReportingService`](../../../src/services/reporting/BusTicketPlatform.Reporting.Application/ReportingService.cs) | Class | Tiếp nhận dữ liệu tổng hợp và kiểm tra phạm vi truy vấn báo cáo. |
| [`IReportingRepository`](../../../src/services/reporting/BusTicketPlatform.Reporting.Application/ReportingService.cs) | Interface | Quy định thao tác cập nhật và truy vấn các bảng tổng hợp. |
| [`ReportingRepository`](../../../src/services/reporting/BusTicketPlatform.Reporting.Infrastructure/Persistence/ReportingRepository.cs) | Class | Cập nhật số liệu đơn, doanh thu và tình trạng ghế trong cơ sở dữ liệu Reporting. |
| [`ReportingEventHandlers`](../../../src/services/reporting/BusTicketPlatform.Reporting.Infrastructure/ReportingEventHandlers.cs) | Class | Đọc thông điệp, dựng `BookingFact` và chuyển đến ReportingService. |
| [`BookingFact`](../../../src/services/reporting/BusTicketPlatform.Reporting.Application/ReportingService.cs) | Record | Mang dữ liệu của một đơn tại thời điểm xử lý sự kiện. |
| [`ReportDto`](../../../src/services/reporting/BusTicketPlatform.Reporting.Application/ReportingService.cs) | Record | Trả kết quả báo cáo kèm thời điểm tạo, thời điểm cập nhật dữ liệu và múi giờ. |
| [`IntegrationEvent`](./06-reporting-domain.md) | Contract | Mô tả thông điệp trao đổi giữa các service, gồm mã sự kiện, phiên bản và thời điểm phát sinh. |

`IntegrationEvent` là hợp đồng trao đổi dữ liệu. [Outbox và Inbox](../../database/_shared/000_integration_tables.sql) lưu nội dung cần phát và dấu vết xử lý theo từng consumer để tránh xử lý lặp.

### Cập nhật báo cáo khi đơn đặt vé thay đổi

`ReportingEventHandlers` chuyển dữ liệu đơn thành `BookingFact`. Phương thức `IngestAsync` chuyển bản ghi này cho `IReportingRepository`. Sơ đồ chỉ thể hiện các thành phần tham gia cập nhật đơn và một số trường dữ liệu dùng để đối chiếu.

```mermaid
%%{init: {"theme":"base","themeVariables":{"primaryColor":"#f2f8fd","primaryBorderColor":"#2f83aa","primaryTextColor":"#172d40","lineColor":"#28749a"},"flowchart":{"curve":"linear"}}}%%
classDiagram
    direction TB
    class ReportingService {
        -IReportingRepository store
        +IngestAsync(fact: BookingFact, ct: CancellationToken) Task
    }
    class IReportingRepository {
        <<interface>>
        +UpsertBookingAsync(fact: BookingFact, ct: CancellationToken) Task
    }
    class ReportingRepository {
        -ReportingDatabaseOptions options
        +UpsertBookingAsync(fact: BookingFact, ct: CancellationToken) Task
    }
    class BookingFact {
        <<record>>
        +Guid BookingId
        +Guid OrganizationId
        +Guid TripId
        +int SeatCount
        +string Status
        +long GrossAmount
        +long RefundedAmount
        +long NetAmount
    }
    ReportingService ..> IReportingRepository : gọi
    ReportingService ..> BookingFact : nhận
    IReportingRepository <|.. ReportingRepository
    IReportingRepository ..> BookingFact : tham số
```

| Dữ liệu từ `BookingFact` | Cột trong `booking_projections` | Cách ghi nhận |
|---|---|---|
| `BookingId` | `booking_id` | Thêm dòng khi đơn xuất hiện lần đầu. Các lần tiếp theo cập nhật theo cùng mã đơn. |
| `OrganizationId`, `TripId`, `SeatCount` | `organization_id_external`, `trip_id_external`, `seat_count` | Ghi nhà xe, chuyến và số ghế khi tạo dòng. |
| `Status` | `status` | Giữ trạng thái cũ nếu đơn đã có tiền hoàn mà thông điệp đến sau lại ghi số tiền hoàn bằng 0. |
| `RefundedAmount` | `refunded_amount` | Khi cập nhật, giữ giá trị lớn hơn giữa số tiền hoàn đã lưu và số tiền hoàn vừa nhận. |
| `GrossAmount`, `NetAmount` | `gross_amount`, `net_amount` | Khi thêm mới, lấy số tiền từ thông điệp. Khi cập nhật, tính lại số tiền ròng bằng tổng tiền nhận trong sự kiện trừ số tiền hoàn được giữ lại. |

Ví dụ, một đơn trị giá 500.000 đồng đã được hoàn 100.000 đồng. Nếu thông điệp cũ của đơn đến sau và ghi số tiền hoàn bằng 0, Reporting vẫn giữ khoản hoàn 100.000 đồng và số tiền ròng 400.000 đồng. Sau khi xử lý, `BookingFact` hết vai trò. Dữ liệu của `BookingProjection` vẫn được lưu để tra cứu và tổng hợp doanh thu.
