# Xác định Use Case theo tác nhân

[Danh sách tác nhân](actors.md) · [Sơ đồ tổng quát](README.md) · [SRS, mục 4.2](../../SRS-PBL6.docx)

## Tác nhân khởi tạo và tham gia

Bảng dưới đây trả lời câu hỏi mỗi người có thể làm gì. Một ca sử dụng có thể xuất hiện ở nhiều dòng khi các vai trò cùng tham gia. Các nhóm có tài khoản dùng chung chức năng ở dòng thứ hai.

| Tác nhân | Mục tiêu và ca sử dụng liên quan |
|---|---|
| Khách vãng lai | [UC-AUTH-01](01-identity-and-profile.md#uc-auth-01) Đăng ký và kích hoạt tài khoản<br>[UC-SEARCH-01](02-search-booking-ticket.md#uc-search-01) Tìm và xem chuyến<br>[UC-TICKET-01](02-search-booking-ticket.md#uc-ticket-01) Tra cứu có xác minh |
| Người có tài khoản | [UC-AUTH-02](01-identity-and-profile.md#uc-auth-02) Đăng nhập<br>[UC-AUTH-03](01-identity-and-profile.md#uc-auth-03) Làm mới phiên và đăng xuất<br>[UC-AUTH-04](01-identity-and-profile.md#uc-auth-04) Khôi phục mật khẩu<br>[UC-NOTIF-01](05-promotion-review-notification.md#uc-notif-01) Xem và cấu hình thông báo |
| Khách hàng | [UC-PROFILE-01](01-identity-and-profile.md#uc-profile-01) Quản lý hồ sơ cá nhân<br>[UC-SEARCH-01](02-search-booking-ticket.md#uc-search-01) Tìm và xem chuyến<br>[UC-BOOK-01](02-search-booking-ticket.md#uc-book-01) Giữ ghế và tạo đơn<br>[UC-BOOK-02](02-search-booking-ticket.md#uc-book-02) Xem đơn và vé của tôi<br>[UC-TICKET-01](02-search-booking-ticket.md#uc-ticket-01) Xem và sử dụng vé điện tử<br>[UC-PAY-01](03-payment-cancellation-change.md#uc-pay-01) Thanh toán và nhận vé<br>[UC-CANCEL-01](03-payment-cancellation-change.md#uc-cancel-01) Hủy vé và hoàn tiền<br>[UC-CHANGE-01](03-payment-cancellation-change.md#uc-change-01) Đổi vé *(mở rộng)*<br>[UC-PROMO-01](05-promotion-review-notification.md#uc-promo-01) Áp dụng mã giảm giá<br>[UC-REVIEW-01](05-promotion-review-notification.md#uc-review-01) Gửi và cập nhật đánh giá *(mở rộng)* |
| Nhân viên nhà xe | [UC-OPS-01](04-operator-trip-checkin.md#uc-ops-01) Quản lý thông tin nhà xe<br>[UC-OPS-02](04-operator-trip-checkin.md#uc-ops-02) Quản lý xe và sơ đồ ghế<br>[UC-OPS-03](04-operator-trip-checkin.md#uc-ops-03) Quản lý tài xế<br>[UC-OPS-04](04-operator-trip-checkin.md#uc-ops-04) Quản lý tuyến và điểm dừng<br>[UC-OPS-05](04-operator-trip-checkin.md#uc-ops-05) Tạo và mở bán chuyến<br>[UC-OPS-06](04-operator-trip-checkin.md#uc-ops-06) Vận hành chuyến và xem danh sách khách<br>[UC-DRIVER-01](04-operator-trip-checkin.md#uc-driver-01) Kiểm vé hành khách<br>[UC-TRIP-01](04-operator-trip-checkin.md#uc-trip-01) Hủy chuyến đã bán vé<br>[UC-REVIEW-02](05-promotion-review-notification.md#uc-review-02) Kiểm duyệt đánh giá *(mở rộng)*<br>[UC-ADMIN-02](06-administration-reporting.md#uc-admin-02) Tra cứu và đối soát giao dịch<br>[UC-REPORT-01](06-administration-reporting.md#uc-report-01) Xem và xuất báo cáo |
| Tài xế | [UC-OPS-06](04-operator-trip-checkin.md#uc-ops-06) Vận hành chuyến và xem danh sách khách<br>[UC-DRIVER-01](04-operator-trip-checkin.md#uc-driver-01) Kiểm vé hành khách |
| Nhân sự nền tảng | [UC-OPS-06](04-operator-trip-checkin.md#uc-ops-06) Xem danh sách khách (quản trị viên)<br>[UC-DRIVER-01](04-operator-trip-checkin.md#uc-driver-01) Kiểm vé hành khách<br>[UC-PROMO-01](05-promotion-review-notification.md#uc-promo-01) Quản lý mã giảm giá<br>[UC-REVIEW-02](05-promotion-review-notification.md#uc-review-02) Kiểm duyệt đánh giá *(mở rộng)*<br>[UC-ADMIN-01](06-administration-reporting.md#uc-admin-01) Quản lý người dùng, tổ chức và quyền<br>[UC-ADMIN-02](06-administration-reporting.md#uc-admin-02) Tra cứu và đối soát giao dịch<br>[UC-ADMIN-03](06-administration-reporting.md#uc-admin-03) Quản lý khiếu nại *(mở rộng)*<br>[UC-REPORT-01](06-administration-reporting.md#uc-report-01) Xem và xuất báo cáo |
| SePay | [UC-PAY-01](03-payment-cancellation-change.md#uc-pay-01) Xử lý thanh toán trả trước. [UC-ADMIN-02](06-administration-reporting.md#uc-admin-02) Hỗ trợ đối soát khi cần tra cứu giao dịch. |
| Dịch vụ gửi thông báo | Gửi mã email khi [đăng ký](01-identity-and-profile.md#uc-auth-01) hoặc [khôi phục mật khẩu](01-identity-and-profile.md#uc-auth-04), gửi SMS để [xác minh số điện thoại](01-identity-and-profile.md#uc-profile-01). |

Khách hàng chỉ áp dụng mã, quản trị viên quản lý mã. Quyền tra cứu của nhân viên hỗ trợ khác quyền chi tiền của bộ phận tài chính. Tác nhân hỗ trợ như SePay và dịch vụ gửi thông báo chỉ thực hiện phần tích hợp tương ứng.

## Danh mục truy vết

Bảng này giữ nguyên 28 mã tại mục 4.2 SRS, gồm 23 MUST và 5 SHOULD. Tên được rút gọn để đọc trên hình. Mức ưu tiên mô tả yêu cầu, không phải kết quả nghiệm thu. Mỗi mã dẫn đến điều kiện, luồng chính và ngoại lệ trong nhóm tương ứng.

| STT | Mã SRS | Mục tiêu | Ưu tiên | Ghi chú phạm vi |
|---:|---|---|---|---|
| 1 | [UC-AUTH-01](01-identity-and-profile.md#uc-auth-01) | Đăng ký và kích hoạt tài khoản | MUST | — |
| 2 | [UC-AUTH-02](01-identity-and-profile.md#uc-auth-02) | Đăng nhập | MUST | — |
| 3 | [UC-AUTH-03](01-identity-and-profile.md#uc-auth-03) | Làm mới phiên và đăng xuất | MUST | — |
| 4 | [UC-AUTH-04](01-identity-and-profile.md#uc-auth-04) | Khôi phục mật khẩu | MUST | — |
| 5 | [UC-PROFILE-01](01-identity-and-profile.md#uc-profile-01) | Quản lý hồ sơ cá nhân | MUST | Bao gồm xác minh điện thoại khi cần. |
| 6 | [UC-SEARCH-01](02-search-booking-ticket.md#uc-search-01) | Tìm và xem chuyến | MUST | — |
| 7 | [UC-BOOK-01](02-search-booking-ticket.md#uc-book-01) | Giữ ghế và tạo đơn | MUST | — |
| 8 | [UC-BOOK-02](02-search-booking-ticket.md#uc-book-02) | Xem đơn và vé của tôi | MUST | — |
| 9 | [UC-TICKET-01](02-search-booking-ticket.md#uc-ticket-01) | Xem và sử dụng vé điện tử | MUST | Bổ sung tra cứu có xác minh ngoài phiên. |
| 10 | [UC-PAY-01](03-payment-cancellation-change.md#uc-pay-01) | Thanh toán và nhận vé | MUST | — |
| 11 | [UC-CANCEL-01](03-payment-cancellation-change.md#uc-cancel-01) | Hủy vé và hoàn tiền | MUST | — |
| 12 | [UC-CHANGE-01](03-payment-cancellation-change.md#uc-change-01) | Đổi vé | SHOULD | Thiết kế mở rộng |
| 13 | [UC-OPS-01](04-operator-trip-checkin.md#uc-ops-01) | Quản lý thông tin nhà xe | MUST | — |
| 14 | [UC-OPS-02](04-operator-trip-checkin.md#uc-ops-02) | Quản lý xe và sơ đồ ghế | MUST | — |
| 15 | [UC-OPS-03](04-operator-trip-checkin.md#uc-ops-03) | Quản lý tài xế | MUST | — |
| 16 | [UC-OPS-04](04-operator-trip-checkin.md#uc-ops-04) | Quản lý tuyến và điểm dừng | MUST | — |
| 17 | [UC-OPS-05](04-operator-trip-checkin.md#uc-ops-05) | Tạo và mở bán chuyến | MUST | — |
| 18 | [UC-OPS-06](04-operator-trip-checkin.md#uc-ops-06) | Vận hành chuyến và xem danh sách khách | MUST | — |
| 19 | [UC-DRIVER-01](04-operator-trip-checkin.md#uc-driver-01) | Kiểm vé hành khách | MUST | Có nhánh quản trị viên kiểm vé. |
| 20 | [UC-TRIP-01](04-operator-trip-checkin.md#uc-trip-01) | Hủy chuyến đã bán vé | MUST | Nhà xe hủy chuyến theo quyền. |
| 21 | [UC-PROMO-01](05-promotion-review-notification.md#uc-promo-01) | Quản lý và áp dụng mã giảm giá | SHOULD | Có coupon, chưa suy rộng thành chiến dịch. |
| 22 | [UC-REVIEW-01](05-promotion-review-notification.md#uc-review-01) | Gửi và cập nhật đánh giá | SHOULD | Thiết kế mở rộng |
| 23 | [UC-REVIEW-02](05-promotion-review-notification.md#uc-review-02) | Kiểm duyệt đánh giá | SHOULD | Thiết kế mở rộng |
| 24 | [UC-NOTIF-01](05-promotion-review-notification.md#uc-notif-01) | Xem và cấu hình thông báo | MUST | Có tùy chọn theo nhóm thông báo. |
| 25 | [UC-ADMIN-01](06-administration-reporting.md#uc-admin-01) | Quản lý người dùng, tổ chức và quyền | MUST | — |
| 26 | [UC-ADMIN-02](06-administration-reporting.md#uc-admin-02) | Tra cứu và đối soát giao dịch | MUST | — |
| 27 | [UC-ADMIN-03](06-administration-reporting.md#uc-admin-03) | Quản lý khiếu nại | SHOULD | Thiết kế mở rộng |
| 28 | [UC-REPORT-01](06-administration-reporting.md#uc-report-01) | Xem và xuất báo cáo | MUST | Có báo cáo và Power BI. Chưa xác nhận toàn bộ luồng xuất tệp. |

## Quy tắc phân rã

- **Một mục tiêu, một mã SRS.** Xem sơ đồ ghế, giữ ghế và tạo đơn thuộc UC-BOOK-01. Không thêm hậu tố a, b, c cho từng thao tác. Kiểm vé và xác nhận lên xe thuộc UC-DRIVER-01.
- **Chức năng dùng chung.** Đăng nhập tạo phiên. Các ca cần phiên hợp lệ ghi điều kiện này trong đặc tả. Ứng dụng tự làm mới phiên trong UC-AUTH-03.
- **Chức năng ngoài danh mục.** [API tiếp nhận liên hệ](../../../src/services/notification/BusTicketPlatform.Notification.Api/Program.cs) nhận yêu cầu hỗ trợ và hợp tác khi chưa đăng nhập. Hai biểu mẫu tạo mã tham chiếu, chưa tạo quy trình phân công khiếu nại hoặc tự cấp tài khoản nhà xe. Giữ chúng ở phạm vi bổ sung cho đến khi SRS có mã riêng.
