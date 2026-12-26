# Transport Database ERD

`transport_db` · [Cấu trúc ban đầu](../../database/transport/001_initial.sql) · [Thông tin bổ sung và tệp hồ sơ](../../database/transport/002_operator_metadata.sql)

Nhà xe quản lý xe, tài xế, tuyến và lịch chạy. Bảng `operator_resource_metadata` lưu thông tin bổ sung của nhà xe, xe, tài xế và tuyến. Bảng `operator_driver_files` lưu tệp hồ sơ tài xế.

```mermaid
erDiagram
    ORGANIZATIONS {
        uuid id PK
        varchar code UK
        varchar name
        varchar legal_name
        varchar support_email
        varchar support_phone
        varchar status
        boolean allow_pay_later
        numeric commission_rate
        timestamptz created_at
        timestamptz updated_at
        bigint row_version
    }

    BUSES {
        uuid id PK
        uuid organization_id FK
        varchar plate_number
        varchar normalized_plate_number
        varchar display_name
        varchar bus_type
        jsonb amenities
        integer seat_count
        varchar status
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        bigint row_version
    }

    SEATS {
        uuid id PK
        uuid bus_id FK
        varchar code
        smallint deck
        smallint row_no
        smallint column_no
        varchar seat_type
        boolean active
        timestamptz created_at
        timestamptz updated_at
        bigint row_version
    }

    DRIVER_PROFILES {
        uuid id PK
        uuid organization_id FK
        uuid user_id_external
        varchar employee_code
        varchar license_number
        date license_expires_on
        varchar status
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        bigint row_version
    }

    STOPS {
        uuid id PK
        uuid organization_id FK
        varchar code
        varchar name
        varchar address
        varchar province_code
        numeric latitude
        numeric longitude
        varchar status
        timestamptz created_at
        timestamptz updated_at
        bigint row_version
    }

    ROUTES {
        uuid id PK
        uuid organization_id FK
        varchar code
        varchar name
        uuid origin_stop_id FK
        uuid destination_stop_id FK
        integer default_duration_minutes
        numeric distance_km
        varchar status
        timestamptz created_at
        timestamptz updated_at
        bigint row_version
    }

    ROUTE_STOPS {
        uuid id PK
        uuid route_id FK
        uuid stop_id FK
        integer sequence_no
        varchar stop_role
        integer arrival_offset_minutes
        integer departure_offset_minutes
        boolean pickup_allowed
        boolean dropoff_allowed
    }

    TRIPS {
        uuid id PK
        uuid organization_id FK
        uuid route_id FK
        uuid bus_id FK
        uuid origin_stop_id FK
        uuid destination_stop_id FK
        timestamptz departure_at
        timestamptz arrival_at
        tstzrange operating_window
        bigint base_fare
        char currency
        varchar status
        boolean sellable
        bigint published_version
        jsonb route_snapshot
        jsonb bus_snapshot
        jsonb fare_policy_snapshot
        timestamptz created_at
        timestamptz updated_at
        bigint row_version
    }

    DRIVER_ASSIGNMENTS {
        uuid id PK
        uuid trip_id FK
        uuid driver_profile_id FK
        varchar assignment_role
        tstzrange assignment_window
        boolean active
        uuid assigned_by_external
        timestamptz created_at
        timestamptz ended_at
        bigint row_version
    }

    OPERATOR_RESOURCE_METADATA {
        uuid organization_id PK,FK
        text resource_kind PK
        uuid resource_id PK
        jsonb data
        timestamptz updated_at
    }

    OPERATOR_DRIVER_FILES {
        uuid id PK
        uuid organization_id FK
        text name
        text content_type
        bytea content
        timestamptz created_at
    }

    ORGANIZATIONS ||..o{ BUSES : "organization_id"
    BUSES ||..o{ SEATS : "bus_id"
    ORGANIZATIONS ||..o{ DRIVER_PROFILES : "organization_id"
    ORGANIZATIONS |o..o{ STOPS : "organization_id"
    ORGANIZATIONS ||..o{ ROUTES : "organization_id"
    STOPS ||..o{ ROUTES : "origin_stop_id"
    STOPS ||..o{ ROUTES : "destination_stop_id"
    ROUTES ||..o{ ROUTE_STOPS : "route_id"
    STOPS ||..o{ ROUTE_STOPS : "stop_id"
    ORGANIZATIONS ||..o{ TRIPS : "organization_id"
    ROUTES ||..o{ TRIPS : "route_id"
    BUSES ||..o{ TRIPS : "bus_id"
    STOPS ||..o{ TRIPS : "origin_stop_id"
    STOPS ||..o{ TRIPS : "destination_stop_id"
    TRIPS ||..o{ DRIVER_ASSIGNMENTS : "trip_id"
    DRIVER_PROFILES ||..o{ DRIVER_ASSIGNMENTS : "driver_profile_id"
    ORGANIZATIONS ||--o{ OPERATOR_RESOURCE_METADATA : "organization_id"
    ORGANIZATIONS ||..o{ OPERATOR_DRIVER_FILES : "organization_id"
```

Cả tuyến và chuyến đều có hai liên kết đến `stops`. Cột `origin_stop_id` xác định điểm đi, còn `destination_stop_id` xác định điểm đến.

## Ràng buộc dữ liệu

- Trong cùng nhà xe, các xe chưa bị xóa có biển số chuẩn hóa khác nhau. Mã ghế và vị trí `(deck, row_no, column_no)` phải duy nhất trên từng xe.
- Mỗi tuyến có một điểm đi và một điểm đến. Trong `route_stops`, mỗi tuyến chỉ có một điểm dừng ở mỗi vị trí và mỗi điểm dừng chỉ xuất hiện một lần.
- Giờ đến phải sau giờ đi. Ràng buộc thời gian ngăn xếp trùng lịch xe cho các chuyến từ `SCHEDULED` đến `ARRIVED` và trùng lịch tài xế cho các phân công còn hiệu lực.
- `operator_resource_metadata` dùng khóa chính ghép `(organization_id, resource_kind, resource_id)`. Chỉ `organization_id` là khóa ngoại. Tệp trong `operator_driver_files` thuộc về nhà xe, không có khóa ngoại trực tiếp đến tài xế.
