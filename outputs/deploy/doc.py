import docx,re,json,sys,zipfile,io
from pathlib import Path
from docx.shared import Cm,Pt
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from copy import deepcopy
o=Path('outputs/deploy')
src=o/'base.docx'
d=docx.Document(src); ps=d.paragraphs
dest=Path('Bao-cao-PBL6_Trien-khai-he-thong.docx') if len(sys.argv)>1 else o/'review.docx'
def rm(p):p._p.getparent().remove(p._p)
def body(i,s):
 p=ps[i];p.style='Normal'
 if i==486:p._p.xpath('.//w:t')[0].text=s
 else:p.text=s
 f=p.paragraph_format;f.space_after=Pt(5);f.line_spacing=1.14;f.keep_with_next=False
for i,t in enumerate(['Kiến trúc triển khai trên máy chủ','Hạ tầng và tài nguyên','Cấu hình và bảo mật','Môi trường phát triển','Kết nối Web và ứng dụng di động','Trình tự khởi động','Kiểm tra sau triển khai','Giám sát và xử lý sự cố','Sao lưu và phục hồi']):
 p=ps[[480,484,487,492,497,501,507,511,515][i]]
 p._p.xpath('.//w:t')[0].text=t
 ps[78+i]._p.xpath('.//w:t')[0].text=f'5.{i+1}. '+t
 if i in (1,5):p.paragraph_format.page_break_before=True
for p in ps:
 if p.style.name in ('.note-hinh','.note-bang','PBLIndex1','PBLIndex2'):
  for a in p._p.xpath('.//w:t'):
   a.text=(a.text or '').replace('Luồng HTTPS theo hostname','Định tuyến HTTPS theo tên miền')
   a.text=re.sub(r'^(Hình|Bảng) (\d+)\.',lambda m:m[1]+' '+str(int(m[2])+(int(m[2])>=(48 if m[1]=='Hình' else 64)))+'.',a.text or '')
def cap(p,s,k):
 key=['DeployFigure','DeployTable'][k];j=[145,216][k]
 p.style=['.note-hinh','.note-bang'][k];p.text=s
 a=OxmlElement('w:bookmarkStart');a.set(qn('w:name'),key);a.set(qn('w:id'),str(9700+k));p._p.insert(1,a)
 a=OxmlElement('w:bookmarkEnd');a.set(qn('w:id'),str(9700+k));p._p.append(a)
 b=deepcopy(ps[j]._p);b.attrib.clear();b.xpath('.//w:t')[0].text=s
 b.xpath('.//w:hyperlink')[0].set(qn('w:anchor'),key);b.xpath('.//w:instrText')[0].text=' PAGEREF '+key+' \\h '
 ps[j]._p.addprevious(b)
body(479,'Trên VPS Linux, Nginx tiếp nhận kết nối HTTPS và chọn ứng dụng Web theo tên miền. Docker Compose quản lý các container trong mạng nội bộ platform.')
p=ps[481];p.clear();p.alignment=1
f=p.paragraph_format;f.first_line_indent=Pt(0);f.keep_with_next=True;f.line_spacing=1;f.space_after=Pt(1)
pic=p.add_run().add_picture(str(o/'C5.png'),width=Cm(15.9))
pic._inline.docPr.set('descr','Nginx chuyển yêu cầu đến ba ứng dụng Web. Gateway định tuyến đến sáu dịch vụ, trong đó Payment có hai bản chạy song song.')
cap(ps[482].insert_paragraph_before(),'Hình 48. Mô hình triển khai hệ thống bằng Docker Compose',0)
body(482,'Ba cổng Web trên VPS chỉ nhận kết nối từ máy chủ qua địa chỉ 127.0.0.1. Nginx trong từng container phục vụ giao diện React và chuyển yêu cầu API đến Gateway.')
body(485,'Máy chủ sử dụng Docker Engine và Docker Compose từ phiên bản 2.24.4. PowerShell dùng để kiểm tra cấu hình trước khi triển khai. Ba tên miền cùng trỏ về VPS và phải có chứng chỉ TLS hợp lệ.')
body(486,'PostgreSQL 17 lưu sáu cơ sở dữ liệu trong cùng một container. Mỗi dịch vụ quản lý dữ liệu riêng. Hai bản Payment dùng chung cơ sở dữ liệu thanh toán nên có thể xử lý các yêu cầu do Gateway phân phối luân phiên.')
body(488,'RabbitMQ chuyển sự kiện giữa các dịch vụ. Transport dùng Redis để lưu các kết quả tra cứu thường dùng. PostgreSQL, RabbitMQ và Redis có vùng lưu trữ riêng để giữ dữ liệu khi tạo lại container.')
body(489,'Cấu hình vận hành chỉ cho phép truy cập các API và kho dữ liệu qua mạng nội bộ. Danh sách tên miền được phép phải khớp với địa chỉ HTTPS của từng ứng dụng Web. Các cổng trên VPS được đặt theo Bảng 63.')
body(490,'Tệp cấu hình được lưu ngoài kho mã nguồn và giới hạn quyền đọc. Tệp này chứa mật khẩu cơ sở dữ liệu, tài khoản RabbitMQ, khóa ký JWT và thông tin đăng nhập máy chủ thư.')
body(491,'Với SePay, cần chọn đúng môi trường giao dịch và dùng khóa tương ứng để xác minh thông báo thanh toán. Địa chỉ nhận thông báo phải đi qua Nginx và Gateway đến Payment.')
ps[487]._p.addprevious(ps[488]._p)
body(493,'Trên Windows, Docker Desktop chạy các container Linux. Bộ cài của dự án có thể dựng cả hạ tầng, dịch vụ và giao diện Web. Khi máy đã có dữ liệu, quy trình khởi động sử dụng lại các vùng lưu trữ hiện có.')
body(494,'Để gỡ lỗi từng dịch vụ, nhóm có thể chạy Gateway và các API trực tiếp trên máy, đồng thời giữ PostgreSQL, RabbitMQ, Redis và Mailpit trong Docker. Mailpit nhận thư thử nghiệm để tránh gửi đến người dùng thật.')
body(495,'Bộ công cụ phát triển gồm Git, .NET SDK 10.0.401, Node.js 24.22.0 và pnpm 10.34.7. Ứng dụng Android cần thêm JDK, Android SDK và thiết bị thử nghiệm.')
body(498,'Ở môi trường cục bộ, giao diện khách hàng, nhà xe và quản trị lần lượt sử dụng cổng 5173, 5174 và 5175. Cả ba kết nối đến Gateway trên cổng 5080 khi sử dụng API của dự án.')
body(500,'Ứng dụng React Native chạy trên thiết bị. Trình giả lập Android truy cập máy phát triển qua địa chỉ 10.0.2.2, cổng 5080. Điện thoại thật dùng địa chỉ mạng LAN của máy phát triển khi cả hai cùng kết nối một mạng.')

body(502,'Sau khi kiểm tra cấu hình, người vận hành kết hợp ba lớp cấu hình Compose cho hạ tầng, ứng dụng và môi trường vận hành. PostgreSQL và RabbitMQ phải sẵn sàng, đồng thời tác vụ khởi tạo cơ sở dữ liệu phải hoàn tất trước khi các API chạy.')
body(504,'Gateway chờ Identity, Transport, Booking, Notification và Reporting hoạt động. Với Payment, Compose chỉ yêu cầu hai container đã khởi động. Vì vậy, cần kiểm tra riêng khả năng nhận yêu cầu của từng bản trước khi mở luồng thanh toán.')
body(506,'Khi Gateway hoạt động, Compose khởi động ba ứng dụng Web. Người vận hành kiểm tra lần lượt từng tên miền qua HTTPS để xác nhận toàn bộ đường truyền từ trình duyệt đến dịch vụ.')
rows=[['Phạm vi','Thao tác kiểm tra','Kết quả mong đợi'],['Truy cập','Mở lần lượt ba tên miền trong Bảng 63.','Chứng chỉ hợp lệ và giao diện đúng với từng vai trò.'],['Tra cứu','Tìm chuyến theo tuyến và ngày có dữ liệu mẫu.','Danh sách chuyến và sơ đồ ghế hiển thị đúng.'],['Đặt vé','Giữ một ghế thử, kiểm tra từ phiên khác rồi hủy giữ.','Phiên thứ hai chỉ có thể chọn ghế sau khi ghế được trả lại.'],['Thanh toán','Kiểm tra cả hai bản Payment và gửi lại cùng một thông báo thử.','Hai bản đều sẵn sàng. Hệ thống chỉ ghi nhận giao dịch một lần.']]
tb=d.add_table(rows=len(rows),cols=3);tb.style=d.tables[80].style;tb.autofit=False
for j,w in enumerate([3.1,5.9,7]):
 tb.columns[j].width=Cm(w)
 for i,r in enumerate(rows):
  c=tb.cell(i,j);c.width=Cm(w);p=c.paragraphs[0];p.style='_bangstyle';p.add_run(r[j]);p.alignment=0
  if i==0:p.runs[0].bold=True
ps[510]._p.addprevious(tb._tbl)
cap(ps[510],'Bảng 64. Kiểm tra sau triển khai trên môi trường thử nghiệm',1)
body(512,'Nếu giao diện tải được nhưng không tra cứu được chuyến, cần đối chiếu nhật ký của Nginx, Gateway và Transport tại cùng thời điểm. Nếu vé đã thanh toán nhưng chưa có thư xác nhận, cần kiểm tra hàng đợi RabbitMQ, dịch vụ Notification và kết nối đến máy chủ thư.')
body(514,'Mỗi container API được giới hạn ở một CPU và 768 MB bộ nhớ. Khi phản hồi chậm, cần đối chiếu mức sử dụng tài nguyên của từng container với số yêu cầu và độ dài hàng đợi.')
body(516,'Tác vụ sao lưu tạo sáu tệp dữ liệu và tính giá trị SHA‑256 cho từng tệp. Người vận hành cần lập lịch chạy và lưu thêm một bản ngoài VPS để có thể phục hồi khi máy chủ gặp sự cố.')
body(518,'Quy trình kiểm tra phục hồi nạp từng bản sao vào cơ sở dữ liệu tạm, kiểm tra sự hiện diện của các bảng rồi xóa dữ liệu tạm. Trước khi sử dụng bản phục hồi, cần đối chiếu thêm trạng thái vé và giao dịch thanh toán tương ứng.')
for i in [496,499,503,505,508,509,513,517,519,520,521]:rm(ps[i])
if len(sys.argv)>1:
 pg=json.loads((o/'pages.json').read_text(encoding='utf-8-sig'))
 for p in d.paragraphs:
  m=re.search(r'PAGEREF\s+(\w+)',' '.join(p._p.xpath('.//w:instrText/text()')))
  if m:
   t=p._p.xpath('.//w:t')[-1];assert t.text.isdigit() and m[1] in pg,m[1]; t.text=str(pg[m[1]])
for p in d.paragraphs:
 if p.style.name=='PBLIndex1':p.paragraph_format.line_spacing=0.96
buf=io.BytesIO();d.save(buf)
with zipfile.ZipFile(src) as a,zipfile.ZipFile(buf) as x,zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as b:
 for n in a.namelist():b.writestr(n,(x if n in ['word/document.xml','word/_rels/document.xml.rels'] else a).read(n))
 for n in set(x.namelist())-set(a.namelist()):b.writestr(n,x.read(n))
v=docx.Document(dest);print(len(v.tables),len(v.styles))


