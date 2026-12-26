# 2.1.3 Components

## 1. Client và edge components

| Component | Trách nhiệm | Không chịu trách nhiệm |
|---|---|---|
| Customer Web | Search, seat selection, booking/payment UX, ticket và profile | Quyết định seat availability hoặc payment success |
| Mobile App | Customer flow, ticket/QR và mobile session UX | Lưu business state làm nguồn sự thật |
| Back-office Web | Operator, Driver và Admin workflow theo role/tenant | Bỏ qua authorization phía backend |
| WAF/Reverse Proxy | TLS, request size limit, basic attack filtering, routing tới Gateway | Business authorization |
| API Gateway | Route, CORS, rate limit, token validation sơ bộ, correlation ID, access log | Business rule, transaction hoặc truy cập database |

## 2. Business components

| Component | Năng lực chính | State sở hữu |
|---|---|---|
| Identity Service | Đăng ký, đăng nhập, token, user, role, organization membership | User, credential, role, membership, refresh token, security audit |
| Transport Service | Nhà xe, xe/ghế vật lý, tài xế, tuyến, điểm dừng, chuyến và assignment | Organization, Bus, Seat, DriverProfile, Route, Stop, Trip, Assignment |
| Booking Service | Trip snapshot, TripSeat, SeatHold, pricing snapshot, booking, passenger, ticket và cancellation | Toàn bộ inventory theo chuyến và booking aggregate; Promotion/Review/SupportCase là P1 |
| Payment Service | Payment intent/attempt, webhook receipt, refund và reconciliation | Payment, PaymentAttempt, WebhookReceipt, Refund, ReconciliationCase |
| Notification Service | Template, in-app/email notification và delivery attempt | Notification, Template, DeliveryAttempt; Preference/push/SMS là P1 |
| Reporting Service | Revenue/booking/occupancy projection | Read model; ExportJob là P1, không sở hữu transaction gốc |

## 3. Platform components

| Component | Vai trò | Quy tắc |
|---|---|---|
| RabbitMQ | Integration event, asynchronous command, retry và DLQ | Durable topology; publisher confirm; manual ack; least-privilege vhost user |
| PostgreSQL | Transactional source of truth | Logical DB/schema và role riêng cho từng service; không query chéo |
| Redis | Cache, rate-limit helper, SeatHold expiry helper | Dữ liệu có thể mất/rebuild; không quyết định invariant ghế |
| Object Storage | Hạ tầng backup artifact; file export chỉ khi P1 được bật | Private bucket/container; signed URL có hạn; audit download chứa PII |
| Observability | Log, metric, trace và alert | Redact secret/PII; correlation xuyên HTTP và AMQP |
| Secret Store | Phân phối credential/key theo workload | Không commit secret; rotate và audit truy cập |
| CI/CD | Build, test, scan, migrate và deploy | Một artifact/container image bất biến qua môi trường |

## 4. Component nội bộ chuẩn của một service

```text
Inbound adapters
├── REST controller / AMQP consumer / scheduled job
Application layer
├── command/query handler
├── use-case orchestration
└── transaction boundary
Domain layer
├── aggregate / entity / value object
├── domain service
└── invariant / policy
Outbound ports
├── repository
├── external API client
├── outbox writer
└── cache adapter
Infrastructure adapters
├── PostgreSQL
├── RabbitMQ
├── Redis
└── provider SDK/HTTP
```

Dependency đi từ adapter vào application/domain thông qua interface. Domain không phụ thuộc trực tiếp HTTP, AMQP, ORM hoặc provider SDK.

## 5. Cross-cutting libraries

Nhóm có thể dùng shared library cho các concern thuần kỹ thuật sau:

- Event envelope và trace/correlation propagation.
- Error envelope, validation convention và auth middleware.
- Logging/metrics bootstrap.
- Outbox/inbox primitives và test utilities.

Shared library **không** được chứa entity, rule hoặc DTO nghiệp vụ dùng chung giữa service. Contract được chia sẻ qua OpenAPI/event schema có version thay vì import source code của service khác.

## 6. Ownership rule

Một component có đúng một owner chịu trách nhiệm contract, migration, SLO và vận hành. Consumer không được yêu cầu producer mở database; nếu thiếu dữ liệu, hai bên bổ sung API hoặc event contract có version.

## 7. Ba lớp xử lý yêu cầu giữ ghế trong Booking Service

Web và ứng dụng di động gửi yêu cầu `POST /api/v1/trips/{tripId}/seat-holds` qua API Gateway.

```mermaid
flowchart TB
    client["Web / Mobile"] --> gateway["API Gateway"]
    subgraph presentation["Presentation Layer · API"]
        direction LR
        api["BookingEndpoints"] -.-> idem["IIdempotencyStore"]
    end
    subgraph business["Business Logic Layer · Application"]
        direction LR
        app["BookingService"] -.-> policy["BookingPolicy"]
    end
    subgraph data["Data Access Layer · Infrastructure"]
        direction LR
        repo["BookingRepository"] -.-> cmd["NpgsqlCommand"]
    end
    gateway -->|"Yêu cầu giữ ghế"| api
    api -->|"CreateHoldAsync"| app
    app -->|"Qua IBookingRepository"| repo
    repo -->|"Giao dịch SQL"| db[("PostgreSQL · booking_db")]
    classDef component fill:#fff,stroke:#74a3bf,color:#173852
    class client,gateway,api,idem,app,policy,repo,cmd,db component
    style presentation fill:#e7f3fb,stroke:#74a3bf,color:#173852
    style business fill:#e7f3fb,stroke:#74a3bf,color:#173852
    style data fill:#e7f3fb,stroke:#74a3bf,color:#173852
    linkStyle default stroke:#477695,stroke-width:1.5px
```

1. **Presentation Layer.** `BookingEndpoints` lấy thông tin người dùng và xử lý yêu cầu gửi lại theo `Idempotency-Key`. Khi bật yêu cầu xác minh số điện thoại, khách phải hoàn tất xác minh trước khi giữ ghế.
2. **Business Logic Layer.** `BookingService` kiểm tra vai trò khách hàng, danh sách từ 1 đến 6 ghế không trùng nhau và hai mã điểm đón, trả khác nhau. Dịch vụ xử lý các lượt giữ quá hạn và kiểm tra chuyến còn mở bán.
3. **Data Access Layer.** `BookingService` gọi `BookingRepository` qua `IBookingRepository` trong Application. Trong một giao dịch PostgreSQL, `BookingRepository` dùng `NpgsqlCommand` để kiểm tra hạn mức, khóa các ghế còn trống bằng `SELECT ... FOR UPDATE` và đối chiếu số ghế với yêu cầu.

Nếu thiếu ghế, hệ thống hủy toàn bộ giao dịch. Khi đủ ghế, hệ thống ghi vào `seat_holds` và `seat_hold_items`, chuyển các ghế sang `HELD` và đặt thời hạn giữ là 10 phút. API trả về HTTP 201 cùng thông tin lượt giữ ghế.
