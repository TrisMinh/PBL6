# Reporting Database ERD

`reporting_db` · [Cấu trúc ban đầu](../../database/reporting/001_initial.sql) · [Biến động doanh thu](../../database/reporting/002_revenue_analytics.sql) · [Đối chiếu theo đơn](../../database/reporting/003_revenue_by_booking.sql)

Dữ liệu báo cáo được tổng hợp theo đơn, chuyến và ngày. Các bảng dùng mã đơn, mã giao dịch và mã nhà xe để đối chiếu số liệu. Không có ràng buộc khóa ngoại giữa các bảng này.

```mermaid
erDiagram
    BOOKING_PROJECTIONS {
        uuid booking_id PK
        varchar booking_code UK
        uuid organization_id_external
        uuid customer_id_external
        uuid trip_id_external
        varchar route_name
        timestamptz departure_at
        varchar status
        varchar payment_channel
        integer seat_count
        bigint gross_amount
        bigint cancellation_fee
        bigint refunded_amount
        bigint net_amount
        char currency
        timestamptz booked_at
        timestamptz paid_at
        timestamptz cancelled_at
        bigint source_version
        timestamptz data_as_of
        timestamptz updated_at
    }

    REVENUE_PROJECTIONS {
        uuid organization_id_external PK
        date period_date PK
        char currency PK
        bigint gross_revenue
        bigint refund_amount
        bigint cancellation_fee
        bigint platform_commission
        bigint operator_payable
        bigint net_revenue
        integer paid_booking_count
        integer cancelled_booking_count
        timestamptz data_as_of
        timestamptz updated_at
    }

    OCCUPANCY_PROJECTIONS {
        uuid trip_id PK
        uuid organization_id_external
        uuid route_id_external
        varchar route_name
        timestamptz departure_at
        varchar status
        integer capacity
        integer available_count
        integer held_count
        integer booked_count
        integer checked_in_count
        bigint source_version
        timestamptz data_as_of
        timestamptz updated_at
    }

    PROJECTION_CHECKPOINTS {
        varchar projection_name PK
        varchar consumer_name
        varchar last_message_id
        timestamptz last_occurred_at
        timestamptz last_processed_at
        varchar status
        integer lag_seconds
        varchar last_error_code
        bigint row_version
    }

    REVENUE_MOVEMENTS {
        text movement_key PK
        text kind
        uuid payment_id
        uuid organization_id_external
        varchar currency
        timestamptz effective_at
        date period_date
        bigint amount
        bigint commission
        bigint payable
        timestamptz projected_at
    }

    REVENUE_PAYMENT_BOOKING {
        uuid organization_id_external PK
        uuid payment_id PK
        uuid booking_id
    }

    REVENUE_BOOKING_CONTEXT {
        uuid organization_id_external PK
        uuid booking_id PK
        varchar booking_code
        text route_name
    }
```

## Ràng buộc dữ liệu

- `booking_projections` lưu một dòng cho mỗi đơn, còn `occupancy_projections` lưu một dòng cho mỗi chuyến.
- `revenue_projections` dùng khóa chính ghép `(organization_id_external, period_date, currency)`. Doanh thu thuần bằng doanh thu gộp trừ tiền hoàn.
- `revenue_movements` lưu từng biến động doanh thu. `revenue_payment_booking` liên kết mã giao dịch với mã đơn trong cùng nhà xe. `revenue_booking_context` lưu mã đặt vé và tên tuyến của đơn.
- `projection_checkpoints` ghi nhận tiến độ xử lý dữ liệu của từng báo cáo.
