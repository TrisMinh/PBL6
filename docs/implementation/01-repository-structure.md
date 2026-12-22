# Cấu trúc repository và dependency rule

## Cấu trúc hiện tại

```text
PBL6/
├── Setup-PBL6.ps1
├── BusTicketPlatform.sln
├── Directory.Build.props
├── Directory.Packages.props
├── global.json
├── package.json
├── package-lock.json
├── redocly.yaml
├── analytics/power-bi/
├── docs/
│   ├── contracts/
│   ├── database/
│   ├── detailed-design/
│   ├── implementation/
│   ├── notes/
│   ├── srs/
│   ├── system-design/
│   ├── task-tracking/
│   └── web/
├── outputs/
├── postman/
├── scripts/
└── src/
    ├── apps/              # web, mobile và các lệnh khởi chạy từng cổng
    ├── building-blocks/
    ├── data-backup/
    ├── gateway/
    ├── infra/
    ├── packages/
    ├── services/
    └── tests/
```

## Cấu trúc một service

```text
src/services/<service>/
├── BusTicketPlatform.<Service>.Api/
├── BusTicketPlatform.<Service>.Application/
├── BusTicketPlatform.<Service>.Domain/
├── BusTicketPlatform.<Service>.Infrastructure/
├── BusTicketPlatform.<Service>.Worker/
└── README.md

src/tests/<service>/
├── BusTicketPlatform.<Service>.UnitTests/
├── BusTicketPlatform.<Service>.IntegrationTests/
└── BusTicketPlatform.<Service>.ContractTests/
```

Worker project chỉ tạo khi service có outbox publisher, consumer hoặc scheduled job; không tạo deployable rỗng.

## Dependency rule

- `Domain` không tham chiếu ASP.NET Core, EF Core, RabbitMQ, Redis hoặc provider SDK.
- `Application` tham chiếu Domain và khai báo ports/use cases; không chứa controller/ORM mapping.
- `Infrastructure` triển khai persistence, messaging, provider và security adapters.
- `Api/Worker` là composition root; không đặt business rule trong controller/consumer.
- Service không project-reference code của service khác.
- `building-blocks` chỉ chứa primitive kỹ thuật: correlation, event envelope, safe error, telemetry và test fixture. Không chứa entity/DTO/rule nghiệp vụ dùng chung.
- Client type được sinh từ OpenAPI; không viết lại DTO bằng tay.

## Build và ownership

- Mỗi service/app có thể restore, build, test và tạo image độc lập.
- Các lệnh npm tại gốc dùng `package.json` và `package-lock.json`. Riêng `src/apps/web/` dùng pnpm và `pnpm-lock.yaml` để build cùng phiên bản với Docker.
- `global.json` pin .NET 10 SDK feature band mà nhóm/CI thống nhất và cho phép roll-forward patch an toàn; mọi `.csproj` bắt buộc target `net10.0`. Không trộn Target Framework giữa các service, Gateway, Worker và test project.
- Migration/credential/database history thuộc đúng service.
- `docs/contracts` và `docs/database` là baseline có thể kiểm định; EF Core migration chạy thật vẫn thuộc `Infrastructure` của từng service.
- Pull request đổi contract phải chạy producer/consumer compatibility test.
- `CODEOWNERS` theo workstream được thêm khi nhóm gán tên thành viên; không tự suy đoán người sở hữu từ báo cáo Word.

## Naming

- Namespace: `BusTicketPlatform.<BoundedContext>.<Layer>`.
- Assembly và container dùng tên service ổn định, chữ thường/kebab-case ở hạ tầng.
- Public JSON dùng `camelCase`; C# dùng PascalCase; mapping explicit ở serialization contract.
- ID nội bộ/correlation/message là UUIDv7 do application tạo; external provider reference dùng string riêng, không ép thành UUID.
