# Payment Database ERD

`payment_db` · [Cấu trúc ban đầu](../../database/payment/001_initial.sql) · [Giao dịch thanh toán](../../database/payment/002_sepay.sql) · [Giá của đơn](../../database/payment/003_legacy_payment_organization.sql) · [Xác nhận quyết toán](../../database/payment/005_operator_settlement_receipts.sql)

Bảng `booking_quotes` lưu thông tin giá của đơn. Mỗi giao dịch có thể có nhiều lần thử thanh toán và nhiều lần hoàn tiền. Bảng `booking_settlements` ghi nhận số tiền nhà xe được nhận.

```mermaid
erDiagram
    PAYMENTS {
        uuid id PK
        uuid booking_id_external
        uuid customer_id_external
        uuid organization_id_external
        varchar provider
        varchar logical_reference UK
        bigint amount
        char currency
        varchar status
        varchar provider_order_reference
        timestamptz expires_at
        timestamptz succeeded_at
        timestamptz failed_at
        timestamptz cancelled_at
        timestamptz refunded_at
        varchar failure_code
        timestamptz created_at
        timestamptz updated_at
        bigint row_version
        text return_uri
        varchar checkout_method
        timestamptz sepay_checked_at
        timestamptz archived_at
    }

    PAYMENT_ATTEMPTS {
        uuid id PK
        uuid payment_id FK
        integer attempt_no
        varchar provider
        varchar provider_transaction_id
        varchar request_fingerprint
        varchar status
        varchar response_code
        jsonb response_metadata
        timestamptz created_at
        timestamptz completed_at
    }

    WEBHOOK_RECEIPTS {
        uuid id PK
        varchar provider
        varchar external_event_id
        varchar provider_transaction_id
        varchar payload_hash
        boolean signature_valid
        inet source_ip
        varchar status
        varchar rejection_code
        timestamptz received_at
        timestamptz verified_at
        timestamptz processed_at
        uuid payment_id FK
    }

    REFUNDS {
        uuid id PK
        uuid payment_id FK
        uuid booking_id_external
        uuid requested_by_external
        varchar refund_reference
        varchar provider_refund_id
        bigint amount
        char currency
        varchar reason_code
        varchar status
        varchar failure_code
        timestamptz created_at
        timestamptz updated_at
        timestamptz succeeded_at
        bigint row_version
        varchar transfer_reference
        uuid transfer_recorded_by
    }

    RECONCILIATION_CASES {
        uuid id PK
        uuid payment_id FK
        varchar provider
        varchar discrepancy_key
        varchar discrepancy_type
        varchar status
        varchar severity
        jsonb details
        timestamptz opened_at
        timestamptz resolved_at
        uuid resolved_by_external
        varchar resolution_note
        bigint row_version
    }

    BOOKING_SETTLEMENTS {
        uuid id PK
        uuid booking_id_external UK
        uuid organization_id_external
        uuid payment_id FK
        varchar payment_channel
        bigint gross_amount
        numeric commission_rate
        bigint commission_amount
        bigint operator_net
        char currency
        varchar collection_status
        timestamptz created_at
        timestamptz updated_at
        bigint row_version
    }

    LEDGER_ENTRIES {
        uuid id PK
        uuid settlement_id FK
        uuid organization_id_external
        uuid booking_id_external
        uuid payment_id FK
        varchar entry_type
        bigint amount
        char currency
        uuid correlation_id
        timestamptz occurred_at
    }

    OPERATOR_PAYOUTS {
        uuid id PK
        uuid organization_id_external
        date period_start
        date period_end
        char currency
        bigint payable_amount
        varchar status
        timestamptz transferred_at
        timestamptz created_at
        timestamptz updated_at
        bigint row_version
    }

    BOOKING_QUOTES {
        uuid booking_id PK
        uuid customer_id
        uuid organization_id
        bigint amount
        char currency
        varchar payment_channel
        numeric commission_rate
        timestamptz expires_at
    }

    OPERATOR_SETTLEMENT_RECEIPTS {
        uuid settlement_id PK,FK
        uuid organization_id_external
        varchar reference
        bigint amount
        char currency
        bigint settlement_version
        uuid confirmed_by_external
        timestamptz confirmed_at
    }

    PAYMENTS ||..o{ PAYMENT_ATTEMPTS : "payment_id"
    PAYMENTS ||..o{ REFUNDS : "payment_id"
    PAYMENTS |o..o{ RECONCILIATION_CASES : "payment_id"
    PAYMENTS |o..o{ BOOKING_SETTLEMENTS : "payment_id"
    BOOKING_SETTLEMENTS ||..o{ LEDGER_ENTRIES : "settlement_id"
    PAYMENTS |o..o{ LEDGER_ENTRIES : "payment_id"
    PAYMENTS |o..o{ WEBHOOK_RECEIPTS : "payment_id"
    BOOKING_SETTLEMENTS ||--o| OPERATOR_SETTLEMENT_RECEIPTS : "settlement_id"
```

## Ràng buộc dữ liệu

- Một đơn có thể có nhiều giao dịch. Mỗi giao dịch có một `logical_reference` riêng. Số thứ tự lần thử và mã tham chiếu hoàn tiền phải duy nhất trong từng giao dịch.
- Mã giao dịch của nhà cung cấp, khi có, phải duy nhất trong phạm vi nhà cung cấp đó. Mỗi sự kiện webhook chỉ được ghi một lần theo `(provider, external_event_id)`.
- Mỗi đơn có tối đa một bản ghi quyết toán. Tổng hoa hồng và tiền nhà xe nhận bằng số tiền gốc. Mỗi bản ghi quyết toán có tối đa một xác nhận trong `operator_settlement_receipts`.
- `ledger_entries` luôn gắn với một bản ghi quyết toán. Cột `payment_id` có thể để trống.
