# Tài liệu thiết kế và triển khai PBL6

Thư mục `docs/` chứa các tài liệu kỹ thuật phục vụ thiết kế, triển khai và kiểm thử.

## Bắt đầu phát triển

- [Tìm hiểu cấu trúc mã nguồn](project-structure.md)
- [Kiến trúc web](web/technical/ARCHITECTURE.md) và [hướng dẫn sử dụng](web/user/USER_GUIDE.md)
- [BLUE Mobile](../src/apps/mobile/README.md) và [sơ đồ các màn hình](../src/apps/mobile/docs/technical/SCREEN_FLOWS.md)

## Phân tích nghiệp vụ

- [Xác định tác nhân và phạm vi quyền](system-design/02-02-use-case-diagrams/actors.md)
- [Tra cứu Use Case theo tác nhân và mã SRS](system-design/02-02-use-case-diagrams/use-cases-by-actor.md)
- [Sơ đồ tổng quát, sáu nhóm Use Case và đặc tả](system-design/02-02-use-case-diagrams/README.md)

## Bộ tài liệu hiện hành

- [Báo cáo PBL6 và các phiên bản trước](./bao-cao/README.md)
- [Đặc tả yêu cầu phần mềm](./SRS-PBL6.docx)
- Hướng dẫn triển khai PBL6 ([Word](./05-Huong-dan-trien-khai-PBL6.docx) · [PDF](./05-Huong-dan-trien-khai-PBL6.pdf))
- [System Design](./system-design/README.md): thiết kế kiến trúc, giao tiếp dịch vụ, RabbitMQ, dữ liệu, bảo mật và triển khai.
- [Detailed Design](./detailed-design/README.md): API, event contract, physical database, authorization, recovery và test design có thể triển khai.
- [Power BI Analytics](./detailed-design/03-08-power-bi-analytics/README.md): kết quả kiểm tra hiện trạng và thiết kế tích hợp Power BI Embedded trên Reporting read model.
- [Diagram](./diagrams/README.md): sơ đồ tổng hợp, các sơ đồ chuyên biệt và đặc tả đầu vào để vẽ.
- [Implementation Baseline](./implementation/README.md): quyết định công nghệ, cấu trúc repository, thứ tự triển khai và Definition of Ready/Done.
- [Executable Contracts](./contracts/README.md): OpenAPI, AsyncAPI và JSON Schema active của MVP.
- [Database Migration Baseline](./database/README.md): schema PostgreSQL nghiệp vụ cho sáu service.

[SRS-PBL6.docx](./SRS-PBL6.docx) là nguồn quyết định cho yêu cầu và quy tắc nghiệp vụ. System/Detailed Design quyết định cách triển khai nhưng không được tự tạo thêm hành vi. Diagram dùng để giải thích trực quan và phải truy vết về requirement ID tương ứng.
