# Đối chiếu thiết kế với báo cáo PBL6

**Phiên bản 0f5a61a3 · Phạm vi Chương 2 và phụ lục kỹ thuật**

Giữ các hình tổng quan của báo cáo để định hướng. Dùng sáu nhóm Use Case và các luồng chi tiết của System Design để vẽ lại. Kiểm tra điều kiện, quyền, thông điệp và trạng thái bằng code trước khi ghi là đã triển khai. ERD vật lý phải dựng từ SQL và bước khởi tạo của từng dịch vụ.

Đây là đối chiếu tĩnh giữa [báo cáo](../02-ban-cu/ban-goc/Bao_Cao_PBL6.docx), [SRS](../../SRS-PBL6.docx), ba bộ tài liệu và các đoạn mã liên quan. Docker Engine không chạy lúc kiểm tra. Chưa xác nhận cấu trúc PostgreSQL đang vận hành, chưa chạy giao dịch hay kiểm thử tích hợp. Có mã xử lý chưa đủ để kết luận chức năng đã nghiệm thu.

## 1. Những điểm phải xử lý trước khi đưa vào báo cáo

| Vị trí | Kết quả đối chiếu | Cách sửa |
|---|---|---|
| Hình 4–5, tra cứu vé | SRS phần thuật ngữ và [UC tìm chuyến](../../system-design/02-02-use-case-diagrams/02-search-booking-ticket.md) giới hạn khách vãng lai ở tìm và xem chuyến. Hình 5 chỉ nối khách hàng tới tra cứu có xác minh. [BookingEndpoints.cs](../../../src/services/booking/BusTicketPlatform.Booking.Api/BookingEndpoints.cs) dòng 74–85 tách my-lookup và lookup. [BookingService.cs](../../../src/services/booking/BusTicketPlatform.Booking.Application/BookingService.cs) dòng 598–626 kiểm tra thông tin liên hệ và cấp token 14 phút. | Tách “Xem vé của tôi” khỏi “Tra cứu vé bằng mã và thông tin liên hệ”. Ghi đây là chênh lệch với SRS. Kiểm tra qua Gateway trước khi khẳng định quyền truy cập từ bên ngoài. |
| Hình 5, GUC-03 | Một oval chứa cả tạo đơn và thanh toán. Bảng 8 đã mô tả hai phương thức. [BookingService.cs](../../../src/services/booking/BusTicketPlatform.Booking.Application/BookingService.cs) dòng 230, 271, 325 kiểm tra phương thức, quyền trả sau và trạng thái ban đầu. | Vẽ riêng UC-BOOK-01, UC-PAY-01 và áp dụng mã. Trả trước khởi tạo PENDING_PAYMENT. Trả sau chỉ khi chuyến cho phép, tạo CONFIRMED và phát vé ISSUED với payment_channel = PAY_LATER. PAY_LATER không phải trạng thái vé. |
| Hình 6, GUC-11 | [UC vận hành](../../system-design/02-02-use-case-diagrams/04-operator-trip-checkin.md) tách quyền tốt hơn Hình 6 nhưng chưa phản ánh hết nhánh kiểm vé. CanCheckInAsync ở BookingService.cs dòng 919–940 xét DRIVER, OPERATOR_ADMIN, OPERATOR_OPERATIONS và PLATFORM_ADMIN. | Tách điều hành chuyến và kiểm vé. Ghi điều kiện cùng nhà xe, đúng tài xế được phân công đối với tài xế thuần. PLATFORM_ADMIN được qua bước kiểm tra quyền này, vẫn phải xét điều kiện vé. Đối chiếu lại chính sách mong muốn trước khi sửa SRS. |
| Hình 7, GUC-14 | [Thiết kế API](../../detailed-design/03-01-api-design/04-booking-ticket-api.md) xếp Promotion vào P1. BookingEndpoints.cs dòng 29–39 đã có danh sách mã theo chuyến, tính giá và lưu mã quản trị. [SQL](../../database/booking/002_coupons.sql) có coupons. | Giữ quản lý mã và áp dụng mã. Phân biệt coupon hiện có với chiến dịch khuyến mãi và lịch sử sử dụng đầy đủ trong mô hình mở rộng. |
| Hình 10 và các ERD | Hình Booking của Word đã đưa promotions, promotion_redemptions, reviews, support_cases và support_case_history vào cùng bảng đang dùng. [ERD thiết kế](../../system-design/02-07-database-erd/03-booking-db.md) có chú thích P1 nhưng hình Word không thể hiện ranh giới. | Tách ERD vật lý và mô hình đề xuất. Đưa cancellation_previews và coupons vào sơ đồ nghiệp vụ. Tách schema bi sang phụ lục. |
| Hình 16, GUC-03 | Hình đã có loop, opt và alt. Bước 8 rút gọn thông điệp Payment → Booking. [Sequence](../../system-design/02-03-sequence-diagrams/03-payment-cancellation-change.md) cho thấy hàng đợi nhưng dùng Signed webhook chung. [PaymentEndpoints.cs](../../../src/services/payment/BusTicketPlatform.Payment.Api/PaymentEndpoints.cs) dòng 24–29 và 222 phân biệt browser return và IPN dùng X-Secret-Key. | Tách Hình 16 thành giữ ghế/tạo đơn và xác nhận tiền/phát vé. Mô tả sự kiện qua Outbox và RabbitMQ. Không lấy chuyển hướng trình duyệt làm bằng chứng thanh toán. |
| GUC-05, hủy vé | [State Booking](../../system-design/02-05-state-machine-diagrams/03-booking.md) vẽ PAID → CANCELLED → REFUND_PENDING. [BookingRepository.cs](../../../src/services/booking/BusTicketPlatform.Booking.Infrastructure/Persistence/BookingRepository.cs) dòng 899–906 ghi trực tiếp REFUND_PENDING cho PREPAID và CANCELLED cho trả sau trong nhánh CancelAsync. BookingService.cs dòng 535–558 chỉ yêu cầu hoàn nếu số tiền dương. | Vẽ trạng thái lưu thực tế riêng với hành động hủy nghiệp vụ. Tách trạng thái Booking, Ticket và Refund. Kiểm thử riêng trường hợp hoàn bằng 0 và hủy một phần trước khi mô tả kết quả. |
| GUC-06, GUC-16 và Bảng 22 | SRS 4.2 xếp UC-NOTIF-01 và UC-REPORT-01 ở MUST. Báo cáo đưa cấu hình thông báo và xuất báo cáo sang phần mở rộng. [Identity](../../../src/services/identity/BusTicketPlatform.Identity.Api/CustomerPreferencesEndpoints.cs) đã có Journey, Reminder, Offers. [Reporting](../../../src/services/reporting/BusTicketPlatform.Reporting.Api/Program.cs) có API doanh thu, đơn, lấp đầy và nhúng Power BI. | Ghi rõ mức ưu tiên của UC và mức hoàn thành từng nhánh. Tùy chọn theo nhóm khác cấu hình chi tiết từng kênh. Xuất đối soát khác quy trình tạo và tải báo cáo bất đồng bộ. |
| GUC-12, hủy chuyến | Sơ đồ 2.2.4 dùng include cho khởi tạo hoàn tiền. Đơn trả sau không có khoản tiền cổng để hoàn. | Dùng bước bắt buộc “Xác định các đơn bị ảnh hưởng”. Giới hạn bước hoàn tiền theo điều kiện đã thu và có số tiền phải hoàn. Xác minh riêng luồng hủy chuyến, không suy ra toàn bộ từ hủy vé của khách. |

## 2. Ma trận 28 Use Case

Mức ưu tiên lấy nguyên từ bảng 4.2 của SRS, gồm 23 MUST và 5 SHOULD. GUC là cách nhóm trong báo cáo. Một mã xuất hiện ở hai nơi khi báo cáo tách vai trò hoặc tách phần mở rộng. Cột cuối chỉ dẫn nguồn để vẽ, không xác nhận hoàn thành.

| Mã SRS | Nghiệp vụ | Mức | Vị trí báo cáo | Thiết kế |
|---|---|---|---|---|
| UC-AUTH-01 | Đăng ký và kích hoạt tài khoản | MUST | GUC-01 | [UC](../../system-design/02-02-use-case-diagrams/01-identity-and-profile.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/01-identity-and-profile.md) |
| UC-AUTH-02 | Đăng nhập | MUST | GUC-01 | [UC](../../system-design/02-02-use-case-diagrams/01-identity-and-profile.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/01-identity-and-profile.md) |
| UC-AUTH-03 | Refresh phiên và đăng xuất | MUST | GUC-01 | [UC](../../system-design/02-02-use-case-diagrams/01-identity-and-profile.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/01-identity-and-profile.md) |
| UC-AUTH-04 | Quên và đặt lại mật khẩu | MUST | GUC-01 | [UC](../../system-design/02-02-use-case-diagrams/01-identity-and-profile.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/01-identity-and-profile.md) |
| UC-PROFILE-01 | Xem và cập nhật hồ sơ | MUST | GUC-01 | [UC](../../system-design/02-02-use-case-diagrams/01-identity-and-profile.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/01-identity-and-profile.md) |
| UC-SEARCH-01 | Tìm và xem chuyến | MUST | GUC-02 | [UC](../../system-design/02-02-use-case-diagrams/02-search-booking-ticket.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/02-search-booking-ticket.md) |
| UC-BOOK-01 | Giữ ghế và tạo đơn đặt chỗ | MUST | GUC-03 | [UC](../../system-design/02-02-use-case-diagrams/02-search-booking-ticket.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/02-search-booking-ticket.md) |
| UC-BOOK-02 | Xem đơn đặt chỗ và vé của tôi | MUST | GUC-04 | [UC](../../system-design/02-02-use-case-diagrams/02-search-booking-ticket.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/02-search-booking-ticket.md) |
| UC-TICKET-01 | Xem và sử dụng vé điện tử | MUST | GUC-04 | [UC](../../system-design/02-02-use-case-diagrams/02-search-booking-ticket.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/02-search-booking-ticket.md) |
| UC-PAY-01 | Thanh toán và nhận vé | MUST | GUC-03 | [UC](../../system-design/02-02-use-case-diagrams/03-payment-cancellation-change.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/03-payment-cancellation-change.md) |
| UC-CANCEL-01 | Hủy vé và hoàn tiền | MUST | GUC-05 | [UC](../../system-design/02-02-use-case-diagrams/03-payment-cancellation-change.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/03-payment-cancellation-change.md) |
| UC-CHANGE-01 | Đổi vé | SHOULD | Bảng 22 | [UC](../../system-design/02-02-use-case-diagrams/03-payment-cancellation-change.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/03-payment-cancellation-change.md) |
| UC-OPS-01 | Quản lý thông tin nhà xe | MUST | GUC-07 | [UC](../../system-design/02-02-use-case-diagrams/04-operator-trip-checkin.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/04-operator-trip-checkin.md) |
| UC-OPS-02 | Quản lý xe và sơ đồ ghế | MUST | GUC-08 | [UC](../../system-design/02-02-use-case-diagrams/04-operator-trip-checkin.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/04-operator-trip-checkin.md) |
| UC-OPS-03 | Quản lý tài xế | MUST | GUC-08 | [UC](../../system-design/02-02-use-case-diagrams/04-operator-trip-checkin.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/04-operator-trip-checkin.md) |
| UC-OPS-04 | Quản lý tuyến và điểm dừng | MUST | GUC-09 | [UC](../../system-design/02-02-use-case-diagrams/04-operator-trip-checkin.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/04-operator-trip-checkin.md) |
| UC-OPS-05 | Tạo và mở bán chuyến xe | MUST | GUC-10 | [UC](../../system-design/02-02-use-case-diagrams/04-operator-trip-checkin.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/04-operator-trip-checkin.md) |
| UC-OPS-06 | Vận hành chuyến xe và danh sách hành khách | MUST | GUC-11 | [UC](../../system-design/02-02-use-case-diagrams/04-operator-trip-checkin.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/04-operator-trip-checkin.md) |
| UC-DRIVER-01 | Check-in hành khách | MUST | GUC-11 | [UC](../../system-design/02-02-use-case-diagrams/04-operator-trip-checkin.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/04-operator-trip-checkin.md) |
| UC-TRIP-01 | Hủy chuyến xe có vé đã bán | MUST | GUC-12 | [UC](../../system-design/02-02-use-case-diagrams/04-operator-trip-checkin.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/04-operator-trip-checkin.md) |
| UC-PROMO-01 | Quản lý và áp dụng khuyến mãi | SHOULD | GUC-03, GUC-14 | [UC](../../system-design/02-02-use-case-diagrams/05-promotion-review-notification.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/05-promotion-review-notification.md) |
| UC-REVIEW-01 | Tạo và cập nhật đánh giá | SHOULD | Bảng 22 | [UC](../../system-design/02-02-use-case-diagrams/05-promotion-review-notification.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/05-promotion-review-notification.md) |
| UC-REVIEW-02 | Kiểm duyệt đánh giá | SHOULD | Bảng 22 | [UC](../../system-design/02-02-use-case-diagrams/05-promotion-review-notification.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/05-promotion-review-notification.md) |
| UC-NOTIF-01 | Xem và cấu hình thông báo | MUST | GUC-06, Bảng 22 | [UC](../../system-design/02-02-use-case-diagrams/05-promotion-review-notification.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/05-promotion-review-notification.md) |
| UC-ADMIN-01 | Quản lý người dùng, tổ chức nhà xe và quyền | MUST | GUC-13 | [UC](../../system-design/02-02-use-case-diagrams/06-administration-reporting.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/06-administration-reporting.md) |
| UC-ADMIN-02 | Tra cứu giao dịch và kiểm toán | MUST | GUC-15 | [UC](../../system-design/02-02-use-case-diagrams/06-administration-reporting.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/06-administration-reporting.md) |
| UC-ADMIN-03 | Quản lý khiếu nại | SHOULD | Bảng 22 | [UC](../../system-design/02-02-use-case-diagrams/06-administration-reporting.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/06-administration-reporting.md) |
| UC-REPORT-01 | Xem và xuất báo cáo | MUST | GUC-16, Bảng 22 | [UC](../../system-design/02-02-use-case-diagrams/06-administration-reporting.md) · [Tuần tự](../../system-design/02-03-sequence-diagrams/06-administration-reporting.md) |

## 3. Đối chiếu ERD với SQL theo dịch vụ

So sánh tên thực thể khai báo trong khối Mermaid với tên bảng CREATE TABLE ở thư mục từng dịch vụ, bỏ file có seed trong tên, không tính _shared, operating-demo, view hay bảng tạo riêng trong C#. Đếm theo cặp dịch vụ và tên bảng, bỏ tiền tố schema khi so tên. Sai khác tên cần phân tích trước khi kết luận thiếu chức năng.

| Dịch vụ | Bảng SQL | Thực thể ERD | Trùng tên | Chỉ có trong SQL | Chỉ có trên ERD |
|---|---:|---:|---:|---|---|
| [identity](../../database/identity/) · [ERD](../../system-design/02-07-database-erd/01-identity-db.md) | 10 | 9 | 9 | phone_verification_requests | — |
| [transport](../../database/transport/) · [ERD](../../system-design/02-07-database-erd/02-transport-db.md) | 11 | 9 | 9 | operator_driver_files, operator_resource_metadata | — |
| [booking](../../database/booking/) · [ERD](../../system-design/02-07-database-erd/03-booking-db.md) | 11 | 13 | 8 | cancellation_previews, coupons, operator_reader_scope | promotion_redemptions, promotions, reviews, support_case_history, support_cases |
| [payment](../../database/payment/) · [ERD](../../system-design/02-07-database-erd/04-payment-db.md) | 10 | 8 | 8 | booking_quotes, operator_settlement_receipts | — |
| [notification](../../database/notification/) · [ERD](../../system-design/02-07-database-erd/05-notification-db.md) | 4 | 4 | 3 | customer_requests | user_preferences |
| [reporting](../../database/reporting/) · [ERD](../../system-design/02-07-database-erd/06-reporting-db.md) | 8 | 6 | 4 | operator_reader_scope, revenue_booking_context, revenue_movements, revenue_payment_booking | export_download_audits, export_jobs |

**54 tên bảng SQL, 49 thực thể ERD, 41 tên trùng.** Đây không phải số bảng đang chạy. Ví dụ [Identity SqlBaselineMigrator](../../../src/services/identity/BusTicketPlatform.Identity.Infrastructure/SqlBaselineMigrator.cs) tạo thêm customer_preferences. Bảng customer_requests của Notification nhận yêu cầu support hoặc partner, chưa chứng minh có đầy đủ quy trình khiếu nại.

Ngay cả khi tên trùng vẫn phải đối chiếu cột. ERD trip_snapshots ghi route_stop_snapshot, base_fare và source_version. [SQL Booking](../../database/booking/001_initial.sql) dùng route_snapshot, bus_snapshot, fare_policy_snapshot và source_trip_version. Không dùng hình cũ làm từ điển dữ liệu.

[README database](../../database/README.md) chỉ nêu script dùng chung và 001_initial. Đối chiếu thêm [bootstrap.sh](../../../src/infra/postgres/bootstrap.sh), các SqlBaselineMigrator và lịch sử migration trên máy chạy thật. Ví dụ bootstrap áp dụng [012_rebook_after_cancel.sql](../../database/booking/012_rebook_after_cancel.sql) bỏ ràng buộc cũ trên booking_items. Không suy diễn rằng một ghế từng được đặt sẽ vĩnh viễn không bán lại được. Kiểm tra khóa ngoại nội bộ, chỉ mục và ràng buộc sau các lệnh ALTER.

## 4. Phương án chỉnh Chương 2

1. **Use Case tổng quan.** Giữ Hình 4, tách tìm chuyến và tra cứu vé. Dưới hình có bảng tác nhân và phạm vi quyền. Thay Hình 5–7 bằng sáu sơ đồ nghiệp vụ tương ứng các nhóm trong mục 2.2 của System Design. Chỉ đưa mục tiêu nghiệp vụ vào oval. Đưa kiểm tra quyền, khóa bản ghi và ghi Outbox sang đặc tả hoặc sơ đồ tuần tự.
2. **Đặc tả.** Giữ mã UC chính thức. Đưa bảng đầy đủ vào phụ lục. Với từng luồng chính ghi tác nhân, kích hoạt, tiền điều kiện, bước thành công đánh số, nhánh thay thế gắn số bước, hậu điều kiện và điều kiện thất bại. Không dùng mũi tên include để thể hiện thứ tự.
3. **ERD.** Một hình cho mỗi dịch vụ, nhóm riêng bảng tích hợp và BI. Ghi rõ PK, FK, unique và bội số. Tham chiếu giữa dịch vụ là ID logic, không vẽ thành FK PostgreSQL.
4. **Sequence.** Trong thân bài ưu tiên giữ ghế và tạo đơn, thanh toán và phát vé, hủy và hoàn tiền, mở bán chuyến, kiểm vé và hủy chuyến. Dùng bộ 28 sơ đồ nguồn để bổ sung phụ lục sau khi kiểm tra. Không cần sao chép toàn bộ vào chương chính.
5. **Activity và trạng thái.** Dùng [hoạt động đặt vé](../../system-design/02-04-activity-diagrams/01-search-booking-payment.md) để mô tả quyết định của người dùng. Dùng [TripSeat](../../system-design/02-05-state-machine-diagrams/01-trip-seat.md), [Booking](../../system-design/02-05-state-machine-diagrams/03-booking.md) và [Ticket](../../system-design/02-05-state-machine-diagrams/05-ticket.md) để giải thích dữ liệu trước và sau mỗi hành động. Sửa nhánh hủy trước khi vẽ.
6. **Trình bày Word.** Lấy hình vector khi có thể. Đặt chú thích và nguồn ngay dưới hình. Cập nhật lại danh mục hình vì hiện Hình 12 đứng trước Hình 11. Trong phần kết quả, phân biệt màn hình mô phỏng với kết quả đã chạy tích hợp.

### Nội dung đề xuất cho hai sơ đồ thay Hình 16

**16a — Tạo đơn.** Khách hàng chọn ghế. Booking khóa các dòng ghế theo thứ tự ID, kiểm tra tất cả ghế trước khi xác nhận. Nếu xung đột, từ chối nhóm và trả về bước chọn. Khi tạo đơn, kiểm tra người giữ, thời hạn và số tiền. Tách nhánh PREPAID chờ thanh toán và PAY_LATER được phép phát vé. Xem [BookingRepository](../../../src/services/booking/BusTicketPlatform.Booking.Infrastructure/Persistence/BookingRepository.cs) dòng 276–277 và 349–356.

**16b — Thanh toán trả trước.** Tách chuyển hướng trình duyệt khỏi IPN. [SePayPaymentStore](../../../src/services/payment/BusTicketPlatform.Payment.Infrastructure/Persistence/SePayPaymentStore.cs) ghi PaymentSucceeded vào Outbox. [BookingEventHandlers](../../../src/services/booking/BusTicketPlatform.Booking.Infrastructure/BookingEventHandlers.cs) chuyển sự kiện cho BookingService. Nhánh đã PAID kết thúc an toàn. Nhánh sai kênh, số tiền hoặc tiền tệ bị từ chối. Khi cập nhật hợp lệ, Booking ghi BookingPaid và TicketIssued. Khi không áp dụng được và đọc lại vẫn chưa PAID, phát yêu cầu hoàn với lý do PAYMENT_AFTER_BOOKING_CLOSED. Không vẽ thao tác yêu cầu hoàn thành bước tiền đã về tài khoản.

### Kiểm tra trước khi chốt

- Chạy hai phiên giữ cùng ghế, xác nhận chỉ một phiên thành công và không giữ lẻ nhóm ghế.
- Kiểm tra nhận IPN lặp, nhận tiền sau khi đơn đóng và quay về trình duyệt trước IPN.
- Kiểm tra tra cứu có và không đăng nhập, sai thông tin liên hệ và token hết hạn.
- So sánh hủy trả trước, trả sau, hủy một phần, kiểm vé lặp và tài xế không được phân công.
- Đối chiếu sáu schema đang chạy với kết quả mục 3 trước khi ghi số bảng chính thức.
