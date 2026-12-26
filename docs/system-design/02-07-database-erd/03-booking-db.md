# Booking Database ERD

`booking_db` · [Cấu trúc ban đầu](../../database/booking/001_initial.sql) · [Mã giảm giá](../../database/booking/002_coupons.sql) · [Đặt lại ghế sau khi hủy](../../database/booking/012_rebook_after_cancel.sql)

Mỗi lượt giữ ghế và mỗi đơn đặt vé đều gắn với một chuyến. Bảng `trip_seats` lưu trạng thái từng ghế, còn `booking_items` lưu các ghế đã được đặt trong từng đơn.

```mermaid
erDiagram
    TRIP_SNAPSHOTS {
        uuid trip_id PK
        uuid organization_id_external
        uuid route_id_external
        uuid bus_id_external
        uuid origin_stop_id_external
        uuid destination_stop_id_external
        timestamptz departure_at
        timestamptz arrival_at
        char currency
        varchar status
        boolean sellable
        bigint source_trip_version
        jsonb route_snapshot
        jsonb bus_snapshot
        jsonb fare_policy_snapshot
        timestamptz created_at
        timestamptz updated_at
    }

    TRIP_SEATS {
        uuid id PK
        uuid trip_id FK
        uuid source_seat_id_external
        varchar seat_code
        varchar seat_type
        smallint deck
        smallint row_no
        smallint column_no
        bigint price
        varchar status
        uuid active_hold_id FK
        uuid active_booking_item_id FK
        timestamptz updated_at
        bigint row_version
    }

    SEAT_HOLDS {
        uuid id PK
        uuid trip_id FK
        uuid customer_id_external
        varchar idempotency_key
        varchar hold_token_hash UK
        varchar status
        bigint total_amount
        char currency
        timestamptz created_at
        timestamptz expires_at
        timestamptz consumed_at
        timestamptz released_at
        bigint row_version
        text verified_phone_key
        boolean customer_cancelled
    }

    SEAT_HOLD_ITEMS {
        uuid seat_hold_id PK,FK
        uuid trip_seat_id PK,FK
        varchar seat_code
        bigint unit_price
    }

    BOOKINGS {
        uuid id PK
        varchar booking_code UK
        uuid seat_hold_id FK,UK
        uuid trip_id FK
        uuid organization_id_external
        uuid customer_id_external
        varchar contact_name
        varchar contact_email
        varchar contact_phone
        varchar payment_channel
        varchar status
        bigint subtotal_amount
        bigint discount_amount
        bigint service_fee_amount
        bigint total_amount
        char currency
        timestamptz expires_at
        timestamptz paid_at
        timestamptz cancelled_at
        timestamptz completed_at
        timestamptz refunded_at
        bigint cancellation_fee
        bigint refund_amount
        timestamptz created_at
        timestamptz updated_at
        bigint row_version
        varchar coupon_code
    }

    BOOKING_ITEMS {
        uuid id PK
        uuid booking_id FK
        uuid trip_seat_id FK
        uuid source_seat_id_external
        varchar seat_code
        bigint unit_price
        bigint discount_amount
        bigint line_total
        timestamptz created_at
    }

    PASSENGERS {
        uuid id PK
        uuid booking_item_id FK,UK
        varchar full_name
        varchar phone
        varchar document_type
        bytea document_number_ciphertext
        varchar document_number_last4
        uuid pickup_stop_id_external
        uuid dropoff_stop_id_external
        varchar notes
        timestamptz created_at
    }

    TICKETS {
        uuid id PK
        uuid booking_id FK
        uuid booking_item_id FK,UK
        varchar public_code UK
        varchar qr_token_hash UK
        varchar payment_channel
        varchar status
        timestamptz issued_at
        timestamptz checked_in_at
        uuid checked_in_by_external
        timestamptz used_at
        timestamptz cancelled_at
        timestamptz refunded_at
        bigint row_version
        uuid refund_request_id
    }

    CANCELLATION_PREVIEWS {
        uuid id PK
        uuid booking_id FK
        uuid requested_by_external
        uuid[] booking_item_ids
        varchar policy_version
        bigint eligible_amount
        numeric fee_rate
        bigint fee_amount
        bigint refund_amount
        timestamptz expires_at
        timestamptz consumed_at
        timestamptz created_at
    }

    COUPONS {
        varchar code PK
        integer percent
        bigint cap
        bigint minimum
        uuid organization_id
        timestamptz starts_at
        timestamptz expires_at
        boolean active
    }

    TRIP_SNAPSHOTS ||..o{ TRIP_SEATS : "trip_id"
    TRIP_SNAPSHOTS ||..o{ SEAT_HOLDS : "trip_id"
    SEAT_HOLDS ||--o{ SEAT_HOLD_ITEMS : "seat_hold_id"
    TRIP_SEATS ||--o{ SEAT_HOLD_ITEMS : "trip_seat_id"
    SEAT_HOLDS ||..o| BOOKINGS : "seat_hold_id"
    TRIP_SNAPSHOTS ||..o{ BOOKINGS : "trip_id"
    BOOKINGS ||..o{ BOOKING_ITEMS : "booking_id"
    TRIP_SEATS ||..o{ BOOKING_ITEMS : "trip_seat_id"
    BOOKING_ITEMS ||..o| PASSENGERS : "booking_item_id"
    BOOKINGS ||..o{ TICKETS : "booking_id"
    BOOKING_ITEMS ||..o| TICKETS : "booking_item_id"
    BOOKINGS ||..o{ CANCELLATION_PREVIEWS : "booking_id"
    SEAT_HOLDS |o..o{ TRIP_SEATS : "active_hold_id"
    BOOKING_ITEMS |o..o{ TRIP_SEATS : "active_booking_item_id"
```

Hai đường nối giữa `trip_seats` và `booking_items` cho biết hai thông tin khác nhau.

- **Lịch sử đặt ghế** — `booking_items.trip_seat_id` xác định ghế của mỗi lần đặt. Khi khách hủy vé, bản ghi này vẫn được giữ lại.
- **Lần đặt hiện tại** — `trip_seats.active_booking_item_id` trỏ đến lần đặt đang có hiệu lực. Khi khách hủy vé, cột này trở về `NULL`. Nếu khách khác đặt lại ghế, cột này trỏ đến lần đặt mới.

## Ràng buộc dữ liệu

- Trong một chuyến, mỗi ghế có mã ghế và mã ghế nguồn riêng. Hai cột `active_hold_id` và `active_booking_item_id` có thể để trống.
- Một lượt giữ ghế chỉ tạo được tối đa một đơn. Một ghế chỉ xuất hiện một lần trong mỗi lượt giữ và mỗi đơn. Sau khi hủy, khách có thể đặt lại ghế mà vẫn giữ được lịch sử đơn cũ.
- Mỗi dòng trong `booking_items` có tối đa một hành khách và một vé. Mã vé công khai và giá trị băm của mã QR đều duy nhất.
- Tổng tiền đơn bằng tiền trước giảm giá trừ khoản giảm giá rồi cộng phí dịch vụ. Khi tính phí hủy, tổng phí hủy và tiền hoàn bằng số tiền đủ điều kiện hoàn.
- `bookings.coupon_code` lưu mã đã áp dụng. Cột này không có ràng buộc khóa ngoại đến `coupons`.
