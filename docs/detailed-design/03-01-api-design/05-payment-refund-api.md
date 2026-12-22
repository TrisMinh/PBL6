# 3.1.5 Payment & Refund API

Owner: Payment Service. Chỉ service này giao tiếp Payment Gateway và sở hữu trạng thái Payment/Refund.

## Customer và admin endpoints

| Operation ID | Method/path | Permission | Idempotency | Success |
|---|---|---|---|---:|
| `createPayment` | `POST /api/v1/bookings/{bookingId}/payments` | Customer owns Booking | Required | `201/202` |
| `getPayment` | `GET /api/v1/payments/{paymentId}` | Customer owner hoặc `tenant.payment.read`/`platform.payment.read` + scope | No | `200` |
| `listBookingPayments` | `GET /api/v1/bookings/{bookingId}/payments` | Customer owner hoặc `tenant.payment.read`/`platform.payment.read` + scope | No | `200` |
| `cancelPayment` | `POST /api/v1/payments/{paymentId}/cancel` | Customer owner theo policy hoặc `platform.payment.manage` | Required | `200/202` |
| `createRefund` | `POST /api/v1/refunds` | workload identity hoặc `tenant.refund.request`/`platform.refund.request` + scope | Required | `202` |
| `getRefund` | `GET /api/v1/refunds/{refundId}` | Customer owner hoặc `tenant.refund.read`/`platform.refund.read` + scope | No | `200` |
| `searchAdminPayments` | `GET /api/v1/admin/payments` | `tenant.payment.read` hoặc `platform.payment.read` + scope | No | `200` |
| `searchAdminRefunds` | `GET /api/v1/admin/refunds` | `tenant.refund.read` hoặc `platform.refund.read` + scope | No | `200` |
| `listOperatorSettlements` | `GET /api/v1/operator/settlements` | `tenant.payment.read` | No | `200` |
| `listAdminSettlements` | `GET /api/v1/admin/settlements` | `platform.payment.read` | No | `200` |
| `createOperatorPayout` | `POST /api/v1/admin/payouts` | `platform.payment.manage` | Required | `201` |

Create Payment không nhận `amount` làm nguồn sự thật. Chỉ nhận Booking `PREPAID` `PENDING_PAYMENT`. `PAY_LATER`/`CONFIRMED`: từ chối, không tạo Payment cổng. Payment Service lấy/verifies booking payment snapshot qua trusted internal contract/event projection; request chỉ chọn `provider`, `method` và return/deep-link metadata allow-listed.

```json
{
  "provider": "SEPAY",
  "method": "BANK_TRANSFER",
  "returnUri": "https://allowed.example/payment-return"
}
```

Response `PROCESSING` rút gọn. Client gửi các trường của `providerAction` ngoại trừ `type` và `actionUrl` bằng form POST đến `actionUrl`.

```json
{
  "id": "payment-1",
  "provider": "SEPAY",
  "bookingId": "booking-1",
  "status": "PROCESSING",
  "amount": 300000,
  "currency": "VND",
  "providerAction": {
    "type": "FORM_POST",
    "actionUrl": "https://pay-sandbox.sepay.vn/v1/checkout/init",
    "order_amount": "300000",
    "payment_method": "BANK_TRANSFER",
    "signature": "..."
  },
  "statusUrl": "/api/v1/payments/payment-1"
}
```

Client không suy luận success từ `returnUri`; luôn đọc status server.

## Refund internal/admin request

```json
{
  "refundReference": "refund-logical-1",
  "paymentId": "payment-1",
  "bookingId": "booking-1",
  "amount": 150000,
  "currency": "VND",
  "reason": "CUSTOMER_CANCELLATION"
}
```

Internal caller phải có workload identity và scoped permission. Payment khóa/kiểm tra tổng successful refund trước khi nhận request. Retry cùng reference/key trả Refund cũ.

## SePay IPN

`POST /integrations/payments/sepay/ipn` xác thực header `X-Secret-Key`, kiểm tra mã đơn, mã giao dịch, số tiền, tiền tệ và trạng thái. Chỉ phản hồi thành công khi đã lưu kết quả hoặc nhận diện thông báo trùng hợp lệ.

- `GET /integrations/payments/sepay/browser-return` chỉ chuyển hướng phiên sandbox sau khi kiểm tra `state`. Trình duyệt không xác nhận thanh toán.
- Transaction `Payment state + WebhookReceipt + Outbox` là atomic.
- p95 persist + acknowledgement ≤ 2 giây; không chờ Booking, Notification hoặc Reporting.

## Reconciliation API/job

Admin endpoint `POST /api/v1/admin/payments/{paymentId}/reconcile` yêu cầu `platform.payment.reconcile`, reason và Idempotency-Key. Kết quả chưa chắc chắn giữ `PROCESSING`; outcome mâu thuẫn mở `ReconciliationCase`, không đổi `SUCCEEDED → FAILED`.

Endpoint/job tự động reconciliation là P1 theo `FR-PAY-010` và không map route trong MVP. MVP vẫn phải lưu `ReconciliationCase`, cho phép tra cứu/audit và xử lý late/duplicate/mismatch an toàn; automated provider polling được bật khi đưa P1 vào release.
