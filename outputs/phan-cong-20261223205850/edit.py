from docx import Document
from docx.shared import Pt,Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from zipfile import ZipFile
from lxml import etree
f='outputs/phan-cong-20261223205850/goc.docx'
d=Document(f)
t=d.tables[2]
data="""Transport|Quản lý nhà xe, xe, sơ đồ ghế, hồ sơ tài xế, tuyến và điểm đón trả. Tạo chuyến lẻ hoặc định kỳ, kiểm tra trùng lịch, phân công xe và tài xế. Mở bán, cập nhật trạng thái và hủy chuyến. Cung cấp chức năng tìm kiếm chuyến, xem chi tiết chuyến và lịch phân công.
Kiến trúc SOA|Thiết kế kiến trúc tổng thể, phân tách dịch vụ, xây dựng API Gateway, quy định cách các dịch vụ giao tiếp và phát triển các thành phần dùng chung.
Cơ sở dữ liệu|Thiết kế mô hình dữ liệu và sơ đồ ERD, tổ chức cơ sở dữ liệu cho từng dịch vụ, quản lý migration và dữ liệu mẫu.
Kiểm thử API|Xây dựng và chạy kịch bản kiểm thử bằng Postman.

Payment|Tích hợp SePay và VNPay Sandbox, xác nhận giao dịch và đồng bộ trạng thái thanh toán. Xử lý yêu cầu hoàn tiền, ghi nhận giao dịch chuyển khoản hoàn tiền. Tính hoa hồng, đối soát và lập khoản chi trả cho nhà xe.
Notification|Gửi thông báo về đơn đặt vé, thanh toán, phát hành và hủy vé. Tiếp nhận yêu cầu hỗ trợ và đăng ký hợp tác của nhà xe.
UI/UX|Thiết kế giao diện và trải nghiệm người dùng cho website và ứng dụng di động trên Figma.
Tích hợp|Kết nối hệ thống với các dịch vụ bên thứ ba.
DevOps|Đóng gói hệ thống bằng Docker, triển khai trên Oracle Cloud, cấu hình Nginx, tên miền, HTTPS và CI/CD.
Kiểm thử|Xây dựng và chạy kịch bản kiểm thử hiệu năng, khả năng chịu tải và bảo mật hệ thống.

Identity|Xây dựng chức năng đăng ký, xác minh email và số điện thoại, đăng nhập, quản lý mật khẩu, hồ sơ và phân quyền. Quản lý tài khoản nhân viên, tài xế và thành viên nhà xe.
Reporting|Tổng hợp báo cáo doanh thu, số đơn và tỷ lệ lấp đầy, quản lý lưu trữ dữ liệu.
Website|Phát triển giao diện cho cả ba cổng khách hàng, nhà xe và quản trị, tích hợp với backend.
Power BI|Xây dựng dashboard để phân tích và trực quan hóa dữ liệu kinh doanh.
Kiểm thử Web|Kiểm thử chức năng và giao diện website bằng Playwright.

Booking|Khởi tạo danh sách ghế theo chuyến, kiểm tra ghế trống, giữ, đổi và nhả ghế. Quản lý mã giảm giá, tính giá, lập đơn và lưu thông tin hành khách. Phát hành và tra cứu vé, cung cấp danh sách hành khách, quét mã QR và check-in. Tính phí hủy, xử lý hủy vé, cập nhật đơn và gửi yêu cầu hoàn tiền khi đủ điều kiện.
Mobile|Phát triển ứng dụng di động cho khách hàng và tài xế bằng React Native, tích hợp với backend.
RabbitMQ|Triển khai giao tiếp bất đồng bộ giữa các dịch vụ, quản lý hàng đợi, xử lý thông điệp và sự kiện nghiệp vụ.
Kiểm thử Mobile|Kiểm thử chức năng và giao diện ứng dụng di động bằng Appium."""
from docx.oxml import OxmlElement
t.rows[0]._tr.get_or_add_trPr().append(OxmlElement('w:tblHeader'))
for row,block in zip(t.rows[1:],data.split('\n\n')):
 row._tr.get_or_add_trPr().append(OxmlElement('w:cantSplit'))
 p=row.cells[1].paragraphs[0]
 p.clear()
 p.alignment=WD_ALIGN_PARAGRAPH.LEFT
 p.paragraph_format.line_spacing=1.15
 for i,line in enumerate(block.splitlines()):
  a,b=line.split('|')
  p.add_run(('\n' if i else '')+a+'. ').bold=True
  p.add_run(b)
 for r in p.runs:r.font.size=Pt(13)
with ZipFile(f) as z,ZipFile('outputs/phan-cong-20261223205850/new-pc.docx','w') as out:
 for item in z.infolist():
  v=z.read(item)
  if item.filename=='word/document.xml':
   root=etree.fromstring(v)
   old=root.findall('./{*}body/{*}tbl')[2]
   old.getparent().replace(old,t._tbl)
   v=etree.tostring(root,encoding='UTF-8',xml_declaration=True,standalone=True)
  out.writestr(item,v)
