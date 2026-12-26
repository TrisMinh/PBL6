# 2.7 Database ERD

Mỗi dịch vụ quản lý một cơ sở dữ liệu PostgreSQL riêng. Sáu sơ đồ dưới đây mô tả các bảng nghiệp vụ và các cột trong từng bảng. Các bảng tích hợp dùng chung được trình bày riêng ở mục 07.

## Danh mục

| Logical database | ERD | Dịch vụ | Số bảng | Khóa ngoại |
|---|---|---|---:|---:|
| `identity_db` | [Identity ERD](./01-identity-db.md) | Identity Service | 11 | 10 |
| `transport_db` | [Transport ERD](./02-transport-db.md) | Transport Service | 11 | 18 |
| `booking_db` | [Booking ERD](./03-booking-db.md) | Booking Service | 10 | 14 |
| `payment_db` | [Payment ERD](./04-payment-db.md) | Payment Service | 10 | 8 |
| `notification_db` | [Notification ERD](./05-notification-db.md) | Notification Service | 4 | 1 |
| `reporting_db` | [Reporting ERD](./06-reporting-db.md) | Reporting Service | 7 | 0 |
| Mỗi database cần tích hợp message/audit | [Inbox, Outbox, Idempotency và Audit](./07-inbox-outbox-idempotency.md) | Từng dịch vụ | — | — |

## Cách đọc sơ đồ

- Tên bảng trên hình viết hoa. Trong PostgreSQL, tên bảng và cột dùng chữ thường, phân cách bằng dấu gạch dưới.
- `PK` đánh dấu các cột thuộc khóa chính. Nếu nhiều cột cùng mang ký hiệu này, chúng tạo thành một khóa chính ghép.
- `FK` đánh dấu khóa ngoại. Nhãn trên đường nối là tên cột tham chiếu. Đường liền cho biết khóa ngoại là một phần của khóa chính, đường đứt dùng cho các khóa ngoại còn lại.
- `UK` đánh dấu cột có ràng buộc duy nhất riêng. Các ràng buộc ghép và chỉ mục có điều kiện được mô tả dưới từng sơ đồ.
- Mã do dịch vụ khác cấp, chẳng hạn `organization_id_external`, được lưu để đối chiếu. Các sơ đồ chỉ nối những bảng có ràng buộc khóa ngoại trong cùng cơ sở dữ liệu.
