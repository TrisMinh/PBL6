# 3.1.2. Lược đồ Class thực thi

## 3.1.2.1. Identity – Đăng nhập và quản lý phiên

UC-AUTH-02, UC-AUTH-03

Khi người dùng đăng nhập, AuthService tìm tài khoản qua IIdentityRepository. Argon2PasswordHasher kiểm tra mật khẩu đã nhập với giá trị băm của tài khoản. Nếu thông tin hợp lệ và tài khoản đang hoạt động, JwtTokenService cấp token để người dùng truy cập hệ thống. IdentityRepository lưu thông tin phiên. Khi người dùng đăng xuất, AuthService thu hồi phiên tương ứng để thiết bị không thể tiếp tục dùng mã cũ để gia hạn.

```mermaid
classDiagram
    direction TB
    class AuthService {
        -IIdentityRepository users
        -IPasswordHasher passwords
        -ITokenService tokens
        +LoginAsync()
        +RefreshAsync()
        +LogoutAsync()
    }
    class IIdentityRepository {
        <<interface>>
        +FindByIdentifierAsync()
        +InsertSessionAsync()
        +UpdateSessionAsync()
    }
    class IdentityRepository {
        -IdentityDatabaseOptions options
        +FindByIdentifierAsync()
        +InsertSessionAsync()
        +UpdateSessionAsync()
    }
    class IPasswordHasher {
        <<interface>>
        +Hash()
        +Verify()
    }
    class Argon2PasswordHasher {
        +Hash()
        +Verify()
    }
    class ITokenService {
        <<interface>>
        +Issue()
    }
    class JwtTokenService {
        +Issue()
    }
    AuthService ..> IIdentityRepository
    IIdentityRepository <|.. IdentityRepository
    AuthService ..> IPasswordHasher
    IPasswordHasher <|.. Argon2PasswordHasher
    AuthService ..> ITokenService
    ITokenService <|.. JwtTokenService
```

[AuthService](../../../src/services/identity/BusTicketPlatform.Identity.Application/AuthService.cs) · [IdentityRepository](../../../src/services/identity/BusTicketPlatform.Identity.Infrastructure/Persistence/IdentityRepository.cs) · [Ports](../../../src/services/identity/BusTicketPlatform.Identity.Application/Ports.cs) · [JwtTokenService](../../../src/services/identity/BusTicketPlatform.Identity.Infrastructure/Security/JwtTokenService.cs) · [Argon2PasswordHasher](../../../src/services/identity/BusTicketPlatform.Identity.Infrastructure/Security/Argon2PasswordHasher.cs)

## 3.1.2.2. Transport – Mở bán và hủy chuyến

UC-OPS-05, UC-TRIP-01

Trước khi mở bán, TransportService kiểm tra tuyến, xe và lịch phân công tài xế. Nếu xe hoặc tài xế đã có chuyến trùng giờ, nhân viên phải điều chỉnh lịch. Khi các điều kiện đều thỏa mãn, TransportRepository lưu trạng thái mới của chuyến. TransportEvents tra cứu thông tin tài xế và dùng OutboxWriter để ghi sự kiện mở bán. Nếu nhà xe hủy chuyến, sự kiện TripCancelled giúp Booking xác định những đơn cần xử lý.

```mermaid
classDiagram
    direction LR
    class TransportService {
        -ITransportRepository store
        -ITransportEvents events
        +CreateTripDraftAsync()
        +PublishTripAsync()
        +CancelTripAsync()
    }
    class ITransportRepository {
        <<interface>>
        +GetTripAsync()
        +PublishTripAsync()
        +UpdateTripAsync()
    }
    class TransportRepository {
        -TransportDatabaseOptions options
        +GetTripAsync()
        +PublishTripAsync()
        +UpdateTripAsync()
    }
    class ITransportEvents {
        <<interface>>
        +TripPublishedAsync()
        +TripCancelledAsync()
    }
    class TransportEvents {
        -OutboxWriter outbox
        +TripPublishedAsync()
        +TripCancelledAsync()
    }
    TransportService ..> ITransportRepository
    ITransportRepository <|.. TransportRepository
    TransportService ..> ITransportEvents
    ITransportEvents <|.. TransportEvents
    ITransportRepository <.. TransportEvents
```

[TransportService](../../../src/services/transport/BusTicketPlatform.Transport.Application/TransportService.cs) · [TransportRepository](../../../src/services/transport/BusTicketPlatform.Transport.Infrastructure/Persistence/TransportRepository.cs) · [Contracts](../../../src/services/transport/BusTicketPlatform.Transport.Application/Contracts.cs) · [TransportEvents](../../../src/services/transport/BusTicketPlatform.Transport.Infrastructure/TransportEvents.cs)

## 3.1.2.3. Booking – Giữ ghế, tạo đơn và hủy vé

UC-BOOK-01, UC-CANCEL-01, UC-DRIVER-01

Khi khách chọn nhiều ghế, BookingService kiểm tra yêu cầu và gọi CreateHoldAsync qua IBookingRepository. BookingRepository chỉ ghi nhận lượt giữ khi toàn bộ ghế đã chọn còn trống. Sau khi khách xác nhận đơn, BookingEvents ghi sự kiện BookingCreated. Nếu khách hủy một vé, BookingService kiểm tra phí hủy và số tiền được hoàn. BookingRepository cập nhật các vé đã chọn. Khi có khoản phải hoàn, BookingEvents gửi yêu cầu hoàn tiền qua RefundRequestedAsync.

```mermaid
classDiagram
    direction TB
    class BookingService {
        -IBookingRepository store
        -IBookingEvents events
        +CreateHoldAsync()
        +CreateBookingAsync()
        +CancelAsync()
        +CheckInAsync()
    }
    class IBookingRepository {
        <<interface>>
        +CreateHoldAsync()
        +CreateBookingAsync()
        +CancelAsync()
        +CheckInAsync()
    }
    class BookingRepository {
        -BookingDatabaseOptions options
        +CreateHoldAsync()
        +CreateBookingAsync()
        +CancelAsync()
        +CheckInAsync()
    }
    class IBookingEvents {
        <<interface>>
        +BookingCreatedAsync()
        +RefundRequestedAsync()
    }
    class BookingEvents {
        -OutboxWriter outbox
        +BookingCreatedAsync()
        +RefundRequestedAsync()
    }
    BookingService ..> IBookingRepository
    IBookingRepository <|.. BookingRepository
    BookingService ..> IBookingEvents
    IBookingEvents <|.. BookingEvents
```

[BookingService](../../../src/services/booking/BusTicketPlatform.Booking.Application/BookingService.cs) · [BookingRepository](../../../src/services/booking/BusTicketPlatform.Booking.Infrastructure/Persistence/BookingRepository.cs) · [Contracts](../../../src/services/booking/BusTicketPlatform.Booking.Application/Contracts.cs) · [BookingEvents](../../../src/services/booking/BusTicketPlatform.Booking.Infrastructure/BookingEvents.cs)

## 3.1.2.4. Payment – Thu tiền và xử lý hoàn tiền

UC-PAY-01, UC-CANCEL-01, UC-ADMIN-02

Khi khách chọn trả trước, PaymentService kiểm tra thông tin đơn và tạo giao dịch qua IPaymentRepository. Kết quả thanh toán từ SePay đi qua một đường riêng. PaymentEndpoints xác thực thông báo và gọi ApplySePayAsync qua ISePayPaymentStore. PaymentRepository hiện thực cả hai Interface. Bộ phận tài chính có thể đối chiếu giao dịch đã tạo với kết quả SePay gửi về và theo dõi từng khoản hoàn liên quan.

```mermaid
classDiagram
    direction TB
    class PaymentService {
        -IPaymentRepository store
        -ISePayPaymentStore sepayStore
        +CreateAsync()
        +CreateRefundAsync()
        +RecordRefundTransferAsync()
    }
    class IPaymentRepository {
        <<interface>>
        +InsertPaymentAsync()
        +GetRefundAsync()
        +RecordRefundTransferAsync()
    }
    class PaymentRepository {
        -PaymentDatabaseOptions options
        +InsertPaymentAsync()
        +GetRefundAsync()
        +RecordRefundTransferAsync()
        +ApplySePayAsync()
        +QueueSePayRefundAsync()
    }
    class ISePayPaymentStore {
        <<interface>>
        +ApplySePayAsync()
        +QueueSePayRefundAsync()
    }
    class PaymentEndpoints {
        +MapPaymentEndpoints()
        -SePayIpnAsync()
    }
    PaymentService ..> IPaymentRepository
    IPaymentRepository <|.. PaymentRepository
    PaymentEndpoints ..> PaymentService
    PaymentEndpoints ..> ISePayPaymentStore
    PaymentService ..> ISePayPaymentStore
    ISePayPaymentStore <|.. PaymentRepository
```

[PaymentService](../../../src/services/payment/BusTicketPlatform.Payment.Application/PaymentService.cs) · [PaymentRepository](../../../src/services/payment/BusTicketPlatform.Payment.Infrastructure/Persistence/PaymentRepository.cs) · [PaymentEndpoints](../../../src/services/payment/BusTicketPlatform.Payment.Api/PaymentEndpoints.cs) · [SePayIpn](../../../src/services/payment/BusTicketPlatform.Payment.Application/SePayIpn.cs) · [SePayPaymentStore](../../../src/services/payment/BusTicketPlatform.Payment.Infrastructure/Persistence/SePayPaymentStore.cs)

## 3.1.2.5. Notification – Tiếp nhận và đọc thông báo

UC-NOTIF-01

Khi nhận sự kiện, NotificationEventHandlers xác định người nhận và tạo IngestNotification. NotificationService chuyển thông tin này cho INotificationRepository để lưu nội dung cùng mã sự kiện nguồn. Khi khách mở một thông báo, NotificationRepository kiểm tra mã người dùng và mã thông báo trước khi đánh dấu đã đọc. NotificationService trả về NotificationDto để giao diện cập nhật trạng thái của đúng thông báo đó.

```mermaid
classDiagram
    direction LR
    class NotificationService {
        -INotificationRepository store
        +IngestAsync()
        +ListAsync()
        +MarkReadAsync()
    }
    class INotificationRepository {
        <<interface>>
        +InsertAsync()
        +ListAsync()
        +MarkReadAsync()
    }
    class NotificationRepository {
        -NotificationDatabaseOptions options
        +InsertAsync()
        +ListAsync()
        +MarkReadAsync()
    }
    class NotificationEventHandlers {
        +HandleAsync()
    }
    class IngestNotification {
        <<record>>
        +Guid UserId
        +string Type
        +string Title
        +string SourceMessageId
    }
    class NotificationDto {
        <<record>>
        +Guid Id
        +string Type
        +bool Read
        +DateTimeOffset CreatedAt
    }
    NotificationService ..> INotificationRepository
    INotificationRepository <|.. NotificationRepository
    NotificationEventHandlers ..> NotificationService
    NotificationEventHandlers ..> IngestNotification
    NotificationService ..> NotificationDto
```

[NotificationService](../../../src/services/notification/BusTicketPlatform.Notification.Application/NotificationService.cs) · [NotificationRepository](../../../src/services/notification/BusTicketPlatform.Notification.Infrastructure/Persistence/NotificationRepository.cs) · [NotificationEventHandlers](../../../src/services/notification/BusTicketPlatform.Notification.Infrastructure/NotificationEventHandlers.cs)

## 3.1.2.6. Reporting – Tổng hợp doanh thu và tình trạng ghế

UC-REPORT-01

Khi đơn đặt vé thay đổi, ReportingEventHandlers chuyển dữ liệu đơn thành BookingFact và gọi ReportingService để cập nhật số liệu. Với sự kiện liên kết khoản thanh toán và đơn đặt vé, ReportingEventHandlers ghi nhận liên kết trực tiếp qua IReportingRepository. Khi nhà xe chọn kỳ báo cáo, ReportingService kiểm tra phạm vi truy cập và lấy số liệu qua IReportingRepository. ReportDto trả về các chỉ tiêu cùng thời điểm cập nhật để nhà xe biết số liệu đã phản ánh giao dịch đến lúc nào.

```mermaid
classDiagram
    direction LR
    class ReportingService {
        -IReportingRepository store
        +IngestAsync()
        +IngestRevenueAsync()
        +RevenueAsync()
        +OccupancyAsync()
    }
    class IReportingRepository {
        <<interface>>
        +UpsertBookingAsync()
        +RecordRevenueAsync()
        +RevenueAsync()
        +OccupancyAsync()
    }
    class ReportingRepository {
        -ReportingDatabaseOptions options
        +UpsertBookingAsync()
        +RecordRevenueAsync()
        +RevenueAsync()
        +OccupancyAsync()
    }
    class ReportingEventHandlers {
        +HandleAsync()
    }
    class BookingFact {
        <<record>>
        +Guid BookingId
        +Guid OrganizationId
        +Guid TripId
        +int SeatCount
    }
    class ReportDto {
        <<record>>
        +IReadOnlyList~object~ Data
        +DateTimeOffset GeneratedAt
        +DateTimeOffset? DataAsOf
        +string Timezone
    }
    ReportingService ..> IReportingRepository
    IReportingRepository <|.. ReportingRepository
    ReportingEventHandlers ..> ReportingService
    ReportingEventHandlers ..> IReportingRepository
    ReportingEventHandlers ..> BookingFact
    ReportingService ..> ReportDto
```

[ReportingService](../../../src/services/reporting/BusTicketPlatform.Reporting.Application/ReportingService.cs) · [ReportingRepository](../../../src/services/reporting/BusTicketPlatform.Reporting.Infrastructure/Persistence/ReportingRepository.cs) · [ReportingEventHandlers](../../../src/services/reporting/BusTicketPlatform.Reporting.Infrastructure/ReportingEventHandlers.cs)
