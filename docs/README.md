# Tài liệu thiết kế và triển khai PBL6

Thư mục `docs/` chứa SRS cùng toàn bộ tài liệu kỹ thuật phục vụ thiết kế, triển khai và kiểm thử. Việc phân công, roadmap và bảng công việc được tách riêng tại [`docs/task-tracking/`](task-tracking/README.md).

## Bắt đầu phát triển

- [Chạy dự án và kiểm thử](development.md)
- [Tìm hiểu cấu trúc mã nguồn](project-structure.md)
- [Kiến trúc web](web/technical/ARCHITECTURE.md) và [hướng dẫn sử dụng](web/user/USER_GUIDE.md)
- [BLUE Mobile](../src/apps/mobile/README.md) và [sơ đồ các màn hình](../src/apps/mobile/docs/technical/SCREEN_FLOWS.md)
- [Ghi chú nhóm](notes/)

## Bộ tài liệu hiện hành

- [Software Requirements Specification](./srs/README.md): baseline yêu cầu, lịch sử phiên bản và các bản phát hành Word.
- [System Design](./system-design/README.md): thiết kế kiến trúc, giao tiếp dịch vụ, RabbitMQ, dữ liệu, bảo mật và triển khai.
- [Detailed Design](./detailed-design/README.md): API, event contract, physical database, authorization, recovery và test design có thể triển khai.
- [Power BI Analytics](./detailed-design/03-08-power-bi-analytics/README.md): kết quả kiểm tra hiện trạng và thiết kế tích hợp Power BI Embedded trên Reporting read model.
- [Diagram](./diagrams/README.md): sơ đồ tổng hợp, các sơ đồ chuyên biệt và đặc tả đầu vào để vẽ.
- [Implementation Baseline](./implementation/README.md): quyết định công nghệ, cấu trúc repository, thứ tự triển khai và Definition of Ready/Done.
- [Task Tracking](task-tracking/README.md): ownership nhóm 4 người, roadmap, backlog, Kanban Markdown và tracking tiến độ.
- [Báo cáo readiness](./implementation/06-document-readiness-report.md): kết luận có thể bắt đầu code, evidence đã kiểm tra và các điều kiện toolchain còn thiếu.
- [Executable Contracts](./contracts/README.md): OpenAPI, AsyncAPI và JSON Schema active của MVP.
- [Database Migration Baseline](./database/README.md): schema PostgreSQL nghiệp vụ cho sáu service.
- [Hướng dẫn từ số 0 đến `fulltemplate`](./huong-dan-tu-zero-fulltemplate/README.md): quy trình cho người mới, đi từ `origin/develop` tới hệ thống hoàn chỉnh theo từng file, thư viện và checkpoint.

[SRS 2.1.0](./srs/v2/README.md) là nguồn quyết định cho yêu cầu và quy tắc nghiệp vụ. System/Detailed Design quyết định cách triển khai nhưng không được tự tạo thêm hành vi. Diagram dùng để giải thích trực quan và phải truy vết về requirement ID tương ứng.
