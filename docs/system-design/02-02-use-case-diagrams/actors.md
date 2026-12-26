# Xác định tác nhân

[Phạm vi và sơ đồ tổng quát](README.md) · [Use Case theo tác nhân](use-cases-by-actor.md)

## Ranh giới hệ thống

BLUE bao gồm ba cổng web, ứng dụng di động và các dịch vụ xử lý nghiệp vụ. Người đặt vé tương tác với BLUE qua web hoặc điện thoại. Nhân viên nhà xe tổ chức chuyến và tài xế kiểm vé trên chuyến được giao. Mỗi người có thể đảm nhiệm nhiều vai trò.

Mô hình dùng **năm nhóm tác nhân con người** và **hai nhóm hệ thống hỗ trợ**. Vai trò cụ thể quyết định quyền thao tác trong từng nhóm. Chẳng hạn, một nhân viên được xem quyết toán không mặc nhiên có quyền hủy chuyến.

| Tác nhân | Mục tiêu | Phạm vi và giới hạn |
|---|---|---|
| Khách vãng lai | Tìm chuyến, đăng ký tài khoản và tra cứu vé có xác minh | Chưa đăng nhập. Phải cung cấp mã và thông tin liên hệ để tra cứu. Không được xem toàn bộ lịch sử đơn của tài khoản. |
| Khách hàng | Chọn ghế, đặt và thanh toán vé, quản lý hành trình | Thao tác trên đơn và vé của mình. Việc hủy phụ thuộc trạng thái vé, thời hạn và chính sách của chuyến. |
| Nhân viên nhà xe | Tổ chức nguồn lực, mở bán, điều hành chuyến và quản lý tài chính | Chỉ truy cập dữ liệu trong phạm vi tổ chức và nhiệm vụ được giao. |
| Tài xế | Xem chuyến được giao, đón khách, kiểm vé và cập nhật hành trình | Chỉ thao tác trên chuyến được phân công khi đăng nhập với vai trò tài xế. Không có quyền lập lịch hay hủy chuyến chỉ vì đang lái xe đó. |
| Nhân sự nền tảng | Quản trị hệ thống, hỗ trợ người dùng và xử lý giao dịch | Gồm quản trị viên, nhân viên hỗ trợ và nhân viên tài chính. Từng nghiệp vụ có điều kiện phân quyền riêng. |
| Cổng thanh toán SePay | Xử lý giao dịch trả trước và chuyển kết quả về BLUE | Hỗ trợ thanh toán. BLUE xác thực thông báo, đối chiếu đơn và quyết định phát hành vé. |
| Dịch vụ gửi thông báo | Chuyển mã xác minh hoặc thông điệp đến người nhận | Đại diện cho nhà cung cấp email và SMS bên ngoài. Dịch vụ Notification nội bộ vẫn nằm trong BLUE. |

**Quy ước mô hình.** “Người có tài khoản” là cách gọi chung các vai trò dùng chung chức năng xác thực, không phải một quyền quản trị. Người quên mật khẩu có tài khoản nhưng chưa cần đăng nhập. Power BI xuất hiện ở phần tích hợp của UC-REPORT-01, không phải người khởi tạo báo cáo. Gateway, RabbitMQ, Redis và cơ sở dữ liệu được mô tả ở phần kiến trúc.

## Phân quyền trong từng nhóm

| Vai trò thực thi | Ví dụ quyền | Điều kiện cần kiểm tra |
|---|---|---|
| `OPERATOR_ADMIN` | Quản lý thành viên, nguồn lực, vận hành, quyết toán | Đúng tổ chức nhà xe. |
| `OPERATOR_SCHEDULER` | Quản lý xe, tài xế, tuyến và lịch chạy | Kiểm tra tài nguyên và xung đột lịch khi lập chuyến. |
| `OPERATOR_OPERATIONS` | Xem danh sách khách, kiểm vé, điều hành và hủy chuyến | Đúng tổ chức và phiên bản dữ liệu khi cập nhật chuyến. |
| `OPERATOR_FINANCE` | Tra cứu thanh toán, hoàn tiền, quyết toán và báo cáo | Dữ liệu nhà xe của mình. Có thể xác nhận đã nhận khoản quyết toán. |
| `DRIVER` | Đón khách và kiểm vé | Phải kiểm tra phân công, chuyến và trạng thái vé. |
| `PLATFORM_ADMIN` | Quản lý tổ chức, người dùng, mã giảm giá, xem lịch sử giao dịch | Có nhánh xem danh sách khách và kiểm vé. Không suy ra quyền hủy chuyến từ quyền kiểm vé. |
| `PLATFORM_SUPPORT` | Tìm đơn hỗ trợ khách hàng | Quyền tìm đơn không cấp quyền lập khoản chi hay ghi nhận chuyển khoản. |
| `PLATFORM_FINANCE` | Tra cứu giao dịch, ghi nhận hoàn tiền, lập khoản chi và xem báo cáo | Phân biệt quyền tài chính với quản lý người dùng và kiểm toán giao dịch. |

Đây là các kiểm tra tiêu biểu trong mã nguồn, không phải danh sách mọi quyền trong cơ sở dữ liệu. Xem [ma trận phân quyền thiết kế](../../detailed-design/03-04-security-authorization-design/02-permission-matrix.md) và [vai trò Identity](../../database/identity/001_initial.sql).

## Các trường hợp dễ nhầm

- **Người đặt vé và hành khách.** Một khách hàng có thể đặt nhiều ghế cho nhiều người. Người có tên trên vé chỉ trở thành tác nhân khi trực tiếp tương tác với BLUE.
- **Khách vãng lai và khách hàng.** Xem vé trong tài khoản dựa trên phiên và quyền sở hữu. Tra cứu vé từ mã dựa trên thông tin liên hệ của đơn. Hai đường truy cập này dùng chung mục tiêu xem vé.
- **Nhân viên điều hành và tài xế.** Cùng kiểm vé nhưng khác phạm vi. Tài xế chỉ có quyền trên chuyến được giao, điều hành làm việc trong nhà xe.
- **Hỗ trợ và khiếu nại.** Gửi biểu mẫu tạo yêu cầu liên hệ. Quản lý khiếu nại còn cần phân công, phản hồi và kết thúc vụ việc.

## Căn cứ đối chiếu

- [TransportService](../../../src/services/transport/BusTicketPlatform.Transport.Application/TransportService.cs) — các nhóm quyền lập lịch, vận hành, hủy chuyến và kiểm tra tổ chức.
- [BookingService](../../../src/services/booking/BusTicketPlatform.Booking.Application/BookingService.cs) — tìm đơn, tra cứu vé, xem danh sách khách và kiểm vé.
- [PaymentService](../../../src/services/payment/BusTicketPlatform.Payment.Application/PaymentService.cs) và [API lịch sử giao dịch](../../../src/services/payment/BusTicketPlatform.Payment.Api/AdminPaymentAuditEndpoints.cs) — phân biệt đối soát, khoản chi và quyền xem lịch sử.
- [ReportingService](../../../src/services/reporting/BusTicketPlatform.Reporting.Application/ReportingService.cs) và [API nhúng Power BI](../../../src/services/reporting/BusTicketPlatform.Reporting.Api/Program.cs) — giới hạn báo cáo theo tổ chức và vai trò.
