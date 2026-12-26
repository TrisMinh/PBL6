# Notification Database ERD

`notification_db` · [Cấu trúc ban đầu](../../database/notification/001_initial.sql) · [Yêu cầu của khách hàng](../../database/notification/002_customer_requests.sql)

Bảng `templates` lưu mẫu thông báo. Mỗi thông báo có thể được gửi nhiều lần qua các kênh khác nhau. Bảng `customer_requests` lưu yêu cầu hỗ trợ và đăng ký đối tác.

```mermaid
erDiagram
    TEMPLATES {
        uuid id PK
        varchar code
        varchar notification_type
        varchar channel
        varchar locale
        integer version
        varchar subject_template
        text body_template
        jsonb variable_schema
        boolean active
        timestamptz created_at
        timestamptz updated_at
    }

    NOTIFICATIONS {
        uuid id PK
        uuid user_id_external
        uuid organization_id_external
        varchar notification_type
        varchar source_message_id
        varchar source_reference
        varchar title
        text body
        jsonb data
        boolean essential
        timestamptz created_at
        timestamptz read_at
        timestamptz expires_at
    }

    DELIVERY_ATTEMPTS {
        uuid id PK
        uuid notification_id FK
        varchar channel
        integer attempt_no
        varchar destination_hash
        varchar provider_message_id
        varchar status
        varchar error_code
        timestamptz next_attempt_at
        timestamptz created_at
        timestamptz completed_at
    }

    CUSTOMER_REQUESTS {
        uuid id PK
        text kind
        text reference UK
        jsonb payload
        uuid customer_id
        timestamptz created_at
    }

    NOTIFICATIONS ||..o{ DELIVERY_ATTEMPTS : "notification_id"
```

## Ràng buộc dữ liệu

- Mỗi bộ mã mẫu, kênh và ngôn ngữ chỉ có một phiên bản đang hoạt động. Các phiên bản của cùng một mẫu có số phiên bản khác nhau.
- Một người dùng chỉ nhận một bản ghi thông báo cho cùng một `source_message_id`. Bảng `notifications` không có cột `template_id`.
- Mỗi lần gửi được phân biệt bằng `(notification_id, channel, attempt_no)`. Nếu gửi thất bại, hệ thống có thể lưu mã lỗi và thời điểm thử lại.
- Mỗi yêu cầu có mã tham chiếu riêng và thuộc một trong hai loại `support` hoặc `partner`.
