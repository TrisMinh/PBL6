from pathlib import Path
import zipfile,copy,re,json,docx,io,sys
from lxml import etree as et
from docx.oxml.ns import qn
from docx.shared import Cm,Pt
from PIL import Image
o=Path('outputs/C4')
source=Path('Bao-cao-PBL6_Khoi-phuc-bang-Sequence.docx')
d=docx.Document(source);ps=d.paragraphs
sections=['Bối cảnh hệ thống (C1)','Kiến trúc container (C2)','Thành phần của Booking Service (C3)']
captions=['Hình 1. Bối cảnh nền tảng đặt vé xe trực tuyến (C1)','Hình 2. Các container và luồng trao đổi dữ liệu (C2)','Hình 3. Các thành phần chính của Booking Service (C3)']
for p in ps:
 for e in p._p.xpath('.//w:t'):
  if e.text:
   e.text=re.sub(r'^Hình (\d+)\.',lambda m:f'Hình {int(m[1])+2}.' if int(m[1])>1 else 'Hình 1.',e.text)
   e.text=e.text.replace('Hình 1. Kiến trúc logic hệ thống',captions[0]).replace('Sơ đồ thiết kế hệ thống','Kiến trúc hệ thống theo mô hình C4')
def bm(p,name,id):
 a=et.Element(qn('w:bookmarkStart'));a.set(qn('w:name'),name);a.set(qn('w:id'),str(id))
 b=et.Element(qn('w:bookmarkEnd'));b.set(qn('w:id'),str(id))
 p._p.insert(1,a);p._p.append(b)
def index(tpl,before,name,title):
 ln=copy.deepcopy(ps[tpl]._p)
 for a in list(ln.attrib):del ln.attrib[a]
 ln.xpath('.//w:hyperlink')[0].set(qn('w:anchor'),name)
 ln.xpath('.//w:t')[0].text=title
 ln.xpath('.//w:t')[-1].text='13'
 ln.xpath('.//w:instrText')[0].text=' PAGEREF '+name+' '+chr(92)+'h '
 ps[before]._p.addprevious(ln)
def body(anchor,t):
 p=ps[anchor].insert_paragraph_before(t,'Normal');fmt(p)
 return p
def fmt(p):
 f=p.paragraph_format;f.space_before=Pt(2);f.space_after=Pt(5);f.line_spacing=1.1
 for r in p.runs:r.font.size=Pt(12)
def heading(anchor,i):
 p=ps[anchor].insert_paragraph_before(sections[i],'.h3');f=p.paragraph_format
 f.page_break_before=i>0;f.keep_with_next=True;f.space_after=Pt(5);f.space_before=Pt(3)
 bm(p,f'C4Head{i}',8500+i);index(34,33,f'C4Head{i}',f'2.2.{i+1}. '+sections[i])
def addfig(i,width):
 p=ps[249].insert_paragraph_before('','Normal');pf=p.paragraph_format;pf.first_line_indent=Pt(0);pf.keep_with_next=True;pf.line_spacing=1;pf.space_before=Pt(3);pf.space_after=Pt(2);p.alignment=1
 p.add_run().add_picture(str(o/f'C{i+1}.png'),width=Cm(width))
 p._p.xpath('.//wp:docPr')[0].set('descr',captions[i])
 cap=ps[249].insert_paragraph_before(captions[i],'.note-hinh')
 cap.alignment=1;cap.paragraph_format.keep_with_next=False;cap.paragraph_format.space_after=Pt(5)
 bm(cap,f'C4Figure{i}',8510+i);index(95,96,f'C4Figure{i}',captions[i])
ps[244].paragraph_format.page_break_before=True
heading(245,0)
ps[245].text='Khách tìm chuyến, đặt vé và theo dõi đơn trên nền tảng. Nhà xe và tài xế dùng cùng hệ thống để điều hành chuyến và kiểm vé. SePay xác nhận giao dịch qua IPN. Các dịch vụ email, SMS và Power BI hỗ trợ xác minh tài khoản và xem báo cáo khi được cấu hình.'
fmt(ps[245])
p=ps[246]
p.paragraph_format.line_spacing=1;p.paragraph_format.space_before=Pt(1)
part=d.part.related_parts[p._p.xpath('.//a:blip/@r:embed')[0]]
picname=str(part.partname).lstrip('/')
assert picname.endswith('.png')
part._blob=(o/'C1.png').read_bytes()
for e in p._p.xpath('.//wp:extent|.//a:xfrm/a:ext'):
 e.set('cx',str(int(Cm(15.85))));e.set('cy',str(int(Cm(15.85*960/1440))))
p._p.xpath('.//wp:docPr')[0].set('descr',captions[0])
t=ps[248]._p.getprevious()
paragraph=body(249,'Bên trong nền tảng, sáu dịch vụ nghiệp vụ phân chia trách nhiệm như sau.')
t.addprevious(paragraph._p)
heading(249,1)
body(249,'Ba cổng web và ứng dụng di động gửi yêu cầu qua API Gateway. Mỗi dịch vụ quản lý một cơ sở dữ liệu PostgreSQL riêng. Nét liền biểu thị lời gọi trực tiếp. Nét đứt màu xanh lá biểu thị các sự kiện tiêu biểu trao đổi qua RabbitMQ.')
addfig(1,15.8)
heading(249,2)
body(249,'Booking Service nhận yêu cầu từ API Gateway và sự kiện từ RabbitMQ. Cả hai luồng đều gọi BookingService để áp dụng các quy tắc giữ ghế, đặt chỗ, hủy vé và phát hành vé.')
addfig(2,15.75)
body(249,'Khi nhận TripPublished, BookingEventHandlers chuyển thông tin chuyến cho BookingService để khởi tạo tồn ghế. BookingRepository lưu dữ liệu vào cơ sở dữ liệu booking. Sau khi khởi tạo thành công, BookingEvents chuyển sự kiện TripInventoryReady cho OutboxWriter ghi vào bảng outbox_messages.')
body(249,'Tác vụ nền OutboxDispatchHostedService gọi OutboxRelay để đọc và phát sự kiện lên RabbitMQ. Transport nhận sự kiện này để xác nhận tồn ghế đã sẵn sàng trước khi mở bán.')
ps[249].paragraph_format.page_break_before=True

if len(sys.argv)>1:
 pages=json.loads((o/'pages.json').read_text(encoding='utf-8-sig'));done=0
 for p in d.paragraphs:
  r=re.search(r'PAGEREF\s+(\w+)',' '.join(p._p.xpath('.//w:instrText/text()')))
  if r:
   t=p._p.xpath('.//w:t')[-1]
   if r[1] in pages and t.text.isdigit():t.text=str(pages[r[1]]);done+=1
   else:print('missing',r[1])
 print('refs',done)
buf=io.BytesIO();d.save(buf)
dest=o/'review.docx' if len(sys.argv)==1 else Path('Bao-cao-PBL6_Sequence-C4.docx')
with zipfile.ZipFile(source) as a,zipfile.ZipFile(buf) as b,zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as out:
 for n in a.namelist():
  out.writestr(n,b.read(n) if n in ['word/document.xml','word/_rels/document.xml.rels',picname] else a.read(n))
 for n in set(b.namelist())-set(a.namelist()):
  assert n.startswith('word/media/')
  out.writestr(n,b.read(n))
with zipfile.ZipFile(source) as a,zipfile.ZipFile(dest) as b:
 assert b.testzip()==None and all(b.read(n)==a.read(n) for n in a.namelist() if n not in ('word/document.xml','word/_rels/document.xml.rels',picname))
check=docx.Document(dest)
print(len(check.tables),len(check.styles),len(check.inline_shapes))
for style in ('PBLIndex1','.note-hinh'):
 arr=[int(m[1]) for p in check.paragraphs if p.style.name==style and (m:=re.match(r'Hình (\d+)\.',p.text))]
 print(style,len(arr),arr==list(range(1,53)))

