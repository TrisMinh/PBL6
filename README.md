# PBL6 — Hệ thống đặt vé xe khách trực tuyến

Dự án sử dụng [SRS-PBL6.docx](./docs/SRS-PBL6.docx) làm đặc tả yêu cầu duy nhất cho hệ thống C# ASP.NET Core, React và React Native.

## Điểm bắt đầu

Trên Windows có Docker Desktop, chạy từ thư mục gốc để build và khởi động cả ba cổng với dữ liệu vận hành.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Setup-PBL6.ps1
```

Máy local chạy bộ dữ liệu vận hành giả lập của 16 nhà xe. Các tài khoản dưới đây dùng chung mật khẩu local `CustomerPass1`.

| Cổng | Tài khoản |
|---|---|
| [Khách hàng](http://localhost:5173/login) | `customer.00001@demo.blue.example.test` |
| [Nhà xe](http://localhost:5174/login) · Hải Vân Lam | `operator.01@demo.blue.example.test` |
| [Nhà xe](http://localhost:5174/login) · Cánh Buồm Sông Hàn | `operator.02@demo.blue.example.test` |
| [Nhà xe](http://localhost:5174/login) · Đường Mây Kinh Bắc | `operator.03@demo.blue.example.test` |
| [Quản trị](http://localhost:5175/login) | `admin@demo.blue.example.test` |

- [Build Docker và nạp dữ liệu sau khi clone](src/data-backup/README.md)
- [Mục lục tài liệu](./docs/README.md)
- [Đặc tả yêu cầu phần mềm](./docs/SRS-PBL6.docx)
- Hướng dẫn triển khai PBL6 ([Word](./docs/05-Huong-dan-trien-khai-PBL6.docx) · [PDF](./docs/05-Huong-dan-trien-khai-PBL6.pdf))
- [Kế hoạch triển khai MVP](./docs/implementation/02-mvp-delivery-plan.md)
- [OpenAPI/AsyncAPI/JSON Schema](./docs/contracts/README.md)
- [PostgreSQL migration baseline](./docs/database/README.md)

## Cấu trúc dự án

Chạy các lệnh .NET và npm từ thư mục chứa `Setup-PBL6.ps1`.

| Thư mục | Nội dung |
|---|---|
| [src/](src/README.md) | Web và mobile trong `apps/`, API trong `gateway/` và `services/`, thư viện dùng chung, hạ tầng và kiểm thử |
| [docs/](docs/README.md) | Yêu cầu, thiết kế, hướng dẫn và kiểm thử |
| [scripts/](scripts/) | Khởi động môi trường, nạp dữ liệu và chạy kiểm tra |
| [postman/](postman/README.md) | Bộ kiểm thử API |
| [analytics/](analytics/power-bi/README.md) | Báo cáo Power BI |
| [outputs/](outputs/) | Kết quả kiểm thử và đo hiệu năng |

Xem [sơ đồ thư mục và quy tắc phụ thuộc](docs/implementation/01-repository-structure.md) trước khi thêm module.

## Trạng thái

Docker Compose khởi động ba cổng web và các dịch vụ .NET 10 dùng bộ dữ liệu vận hành local. Cổng khách hàng có luồng tìm chuyến, giữ ghế, đặt chỗ và tra cứu vé. Cổng nhà xe quản lý lịch chuyến, tài xế, xe và báo cáo. Cổng quản trị theo dõi tổ chức, đơn đặt vé, thanh toán và hoàn tiền.

- Để demo Power BI nhúng bằng phiên của nhà xe, cấu hình Reporting và kiểm tra quyền truy cập dữ liệu theo tổ chức. [Hướng dẫn Power BI](analytics/power-bi/README.md)
- Khi demo thanh toán và xác thực điện thoại, đối chiếu cổng thanh toán, chế độ sandbox và cấu hình OTP của môi trường. [Cấu hình mẫu](./.env.example)
- [BLUE Mobile](src/apps/mobile/README.md) dành cho khách hàng và tài xế. Từ gốc repo, chạy `npm run install:mobile` lần đầu rồi `npm run dev:mobile` để mở giao diện demo Android. Chạy `npm run build:mobile` để kiểm tra TypeScript và xuất bundle Android.
- Các yêu cầu về Docker và bộ công cụ phát triển nằm trong [hướng dẫn chuẩn bị môi trường](./docs/implementation/05-development-prerequisites.md).

## System Architecture

![System Architecture](./docs/SystemArchitecture.png)
