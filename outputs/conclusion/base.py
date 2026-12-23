from pathlib import Path
import docx,json,re,zipfile,sys
from lxml import etree as E
from docx.shared import Pt
o=Path('outputs/evidence')
src=Path('Bao-cao-PBL6_Trien-khai-he-thong.docx')
dest=Path('outputs/conclusion/base.docx') if len(sys.argv)>1 else o/'review.docx'
d=docx.Document(src);p=d.paragraphs
assert p[536].text=='Đánh giá và hạn chế'
def txt(i,s):
 a=p[i]._p.xpath('.//w:t');a[0].text=s
 for x in a[1:]:x.text=''
def remove(i):p[i]._p.getparent().remove(p[i]._p)
txt(516,'Nhóm thực hiện 69 ca kiểm thử cục bộ với dữ liệu mẫu.')
remove(517)
txt(519,'Đính kèm ở tài liệu: Software_Test_Documentation_Final.docx và Test_Report_Summary.xlsx.')
p[519].paragraph_format.alignment=0
txt(521,'Nhóm kết hợp kiểm thử thủ công và tự động trên API, Web và ứng dụng Android.')
txt(523,'Môi trường kiểm thử sử dụng Docker Compose với PostgreSQL, Redis, RabbitMQ và Mailpit.')
txt(531,'Cả 10 kịch bản hiệu năng đều đạt ngưỡng đặt ra và không ghi nhận lỗi ngoài dự kiến.')
txt(534,'AUTH-01 có thời gian phản hồi cao nhất ở cả p95 (1.039,56 ms) và p99 (1.617,22 ms). Trong nhóm giữ ghế, SEAT-04 có p99 cao nhất (867,20 ms).')
txt(537,'Ở vòng cuối, cả 69 ca kiểm thử đều đạt trên môi trường cục bộ. Nhóm chưa kiểm thử trên iOS, đo tải tối đa trên máy chủ vận hành, kiểm thử xâm nhập toàn diện hoặc xác minh giao dịch thanh toán và hoàn tiền thực tế.')
remove(538);remove(539)
p[537].paragraph_format.keep_with_next=True
for i in [540,542,544,546,548]:
 p[i].paragraph_format.keep_with_next=True
 p[i].paragraph_format.space_after=Pt(2)
 p[i+1].paragraph_format.keep_together=True
txt(521,'Nhóm kết hợp kiểm thử thủ công và tự động trên Docker Compose.')
remove(523)
for i,s in enumerate(['Kiểm tra phản hồi và luồng nghiệp vụ qua Gateway.','Tự động kiểm tra thao tác và hiển thị trên Web.','Kiểm tra ứng dụng Expo trên Android 15.','Đo thời gian phản hồi, p95, p99 và tỷ lệ lỗi.','Kiểm tra SQL Injection, bảo vệ dữ liệu và mật khẩu.'],1):
 a=d.tables[-3].cell(i,2)._tc.xpath('.//w:t');a[0].text=s
 for x in a[1:]:x.text=''
txt(525,'Nhóm thực hiện ba vòng kiểm thử để phát hiện lỗi, xác nhận bản sửa và kiểm tra lại các chức năng liên quan.')
txt(529,'Số ca đạt tăng từ 44/69 (63,8%) ở vòng 1 lên 55/69 (79,7%) ở vòng 2 và 69/69 (100%) ở vòng 3. Các lỗi trong hai vòng đầu chủ yếu thuộc nhóm API, Web và ứng dụng di động.')
p[530].paragraph_format.page_break_before=True
p[536].paragraph_format.page_break_before=True
if len(sys.argv)>1:
 pg=json.loads((o/'pages.json').read_text(encoding='utf-8-sig'))
 for q in d.paragraphs:
  m=re.search(r'PAGEREF\s+(\w+)',' '.join(q._p.xpath('.//w:instrText/text()')))
  if m and q.text.startswith('Bảng 66.'):pg[m[1]]=93
  if m:q._p.xpath('.//w:t')[-1].text=str(pg[m[1]])
with zipfile.ZipFile(src) as a,zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as b:
 for n in a.namelist():b.writestr(n,E.tostring(d._element,encoding='UTF-8',xml_declaration=True,standalone=True) if n=='word/document.xml' else a.read(n))





