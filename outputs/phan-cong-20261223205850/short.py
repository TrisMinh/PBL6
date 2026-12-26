from pathlib import Path
p=Path('outputs/phan-cong-20261223205850/edit.py')
s=p.read_text(encoding='utf-8-sig')
data="""Transport|Quản lý nhà xe, xe, sơ đồ ghế, tài xế, tuyến và điểm đón trả. Lập lịch, phân công xe và tài xế, mở bán, tìm kiếm và quản lý chuyến.
Kiến trúc và dữ liệu|Thiết kế SOA, API Gateway, giao tiếp giữa các dịch vụ và cơ sở dữ liệu. Quản lý migration và dữ liệu mẫu.
Kiểm thử API|Sử dụng Postman.

Payment và Notification|Tích hợp SePay, VNPay Sandbox và các dịch vụ bên thứ ba. Xử lý thanh toán, hoàn tiền, hoa hồng, đối soát và chi trả. Gửi thông báo, tiếp nhận yêu cầu hỗ trợ và hợp tác.
UI/UX và DevOps|Thiết kế Web và Mobile trên Figma. Triển khai với Docker, Oracle Cloud, Nginx, HTTPS và CI/CD.
Kiểm thử|Đánh giá hiệu năng, khả năng chịu tải và bảo mật.

Identity và Reporting|Quản lý tài khoản, xác thực và phân quyền. Quản lý lưu trữ dữ liệu, lập báo cáo doanh thu, số đơn và tỷ lệ lấp đầy.
Web và Power BI|Phát triển ba cổng khách hàng, nhà xe và quản trị, tích hợp backend và xây dựng dashboard Power BI.
Kiểm thử Web|Sử dụng Playwright.

Booking|Quản lý ghế, giá vé, mã giảm giá, đơn đặt vé và hành khách. Phát hành, tra cứu, soát vé bằng mã QR, check-in, xử lý hủy vé và yêu cầu hoàn tiền.
Mobile và RabbitMQ|Phát triển ứng dụng React Native cho khách hàng và tài xế, tích hợp backend. Triển khai giao tiếp bất đồng bộ qua RabbitMQ.
Kiểm thử Mobile|Sử dụng Appium."""
s=s[:s.index('data=')]+ 'data='+repr(data)+'\n'+s[s.index('from docx.oxml import'):]
exec(s.replace('goc.docx','hai-trang.docx').replace('spacing=1.15','spacing=1.05').replace('Pt(13)','Pt(12)').replace("t.rows[0]._tr.get_or_add_trPr().append(OxmlElement('w:tblHeader'))","").replace("row._tr.get_or_add_trPr().append(OxmlElement('w:cantSplit'))",""))
