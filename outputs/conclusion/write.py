from pathlib import Path
import docx,zipfile
from lxml import etree as E
from docx.shared import Pt
o=Path('outputs/conclusion')
src=o/'base.docx'
dest=Path('Bao-cao-PBL6_Ket-luan.docx')
d=docx.Document(src);ps=d.paragraphs
assert ps[547].text=='Kết luận'
ps[548].text='Đề tài đã xây dựng hệ thống đặt vé xe khách gồm sáu dịch vụ nghiệp vụ, ba cổng Web và ứng dụng di động. Hệ thống kết nối quy trình tìm chuyến, giữ ghế và thanh toán của hành khách với quy trình quản lý chuyến và kiểm soát vé của nhà xe.'
def para(i,head,detail='',last=False):
 p=ps[i] if last else ps[i].insert_paragraph_before(style='Normal')
 p.clear();p.add_run(head).bold=True
 if detail:p.add_run(' '+detail)
 else:
  p.paragraph_format.keep_with_next=True
  p.paragraph_format.space_after=Pt(3)
  p.paragraph_format.space_before=Pt(3)
 p.paragraph_format.first_line_indent=Pt(0)
 return p
para(549,'Ưu điểm')
ps[549].insert_paragraph_before('Khi nhiều khách cùng chọn một ghế, Booking khóa các bản ghi ghế trong giao dịch và chỉ xác nhận khi toàn bộ ghế đã chọn còn trống. Cơ chế này ngăn giữ trùng ghế và tránh tình trạng khách chỉ giữ được một phần số ghế yêu cầu.',style='Normal')
ps[549].insert_paragraph_before('Payment nhận diện thông báo trùng từ SePay bằng mã sự kiện. Việc lưu kết quả thanh toán và sự kiện cần gửi trong cùng một giao dịch giúp hệ thống có thể gửi lại sự kiện khi kết nối với RabbitMQ bị gián đoạn.',style='Normal')
para(549,'Hạn chế')
ps[549].insert_paragraph_before('Booking và Payment đồng bộ trạng thái qua sự kiện nên khách có thể đã thanh toán nhưng chưa nhận được vé khi hàng đợi bị ùn tắc. Ngoài ra, cả hai bản Payment và các kho dữ liệu đều chạy trên cùng một VPS. Nếu máy chủ gặp sự cố, toàn bộ quy trình đặt vé có thể bị gián đoạn.',style='Normal')
para(550,'Rút ngắn thời gian chờ vé.', 'Theo dõi khoảng thời gian từ lúc xác nhận thanh toán đến lúc phát hành vé. Khi quá hạn, hệ thống cần tự đối chiếu giao dịch với đơn đặt vé và cảnh báo cho bộ phận vận hành nếu trạng thái vẫn chưa khớp.')
para(550,'Giảm phụ thuộc vào một máy chủ.', 'Phân bố các bản dịch vụ trên nhiều máy chủ, thiết lập PostgreSQL dự phòng và triển khai cụm RabbitMQ để duy trì luồng đặt vé khi một máy chủ gặp sự cố.')
para(550,'Bổ sung chức năng đổi vé.', 'Cho phép hành khách chọn chuyến mới và xem phần chênh lệch giá trước khi xác nhận. Hệ thống chỉ giải phóng ghế cũ sau khi giữ được ghế mới và hoàn tất xử lý chênh lệch.',True)
with zipfile.ZipFile(src) as a,zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as b:
 for n in a.namelist():b.writestr(n,E.tostring(d._element,encoding='UTF-8',xml_declaration=True,standalone=True) if n=='word/document.xml' else a.read(n))

