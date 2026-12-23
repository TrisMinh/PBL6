from pathlib import Path
import zipfile,copy,re,json,docx,io,sys
from lxml import etree as et
from docx.oxml.ns import qn
from docx.shared import Cm,Pt
from PIL import Image
from docx.enum.text import WD_ALIGN_PARAGRAPH
o=Path('outputs/sequence')
figs=json.loads((o/'list.json').read_text(encoding='utf8'))
source=Path('Bao-cao-PBL6_Dac-ta-chi-tiet.docx')
d=docx.Document(source)
ps=d.paragraphs
assert len(figs)==40 and set(i[0] for i in figs)==set(range(1,17))
target=ps[296]
for p in ps:
 for t in p._p.xpath('.//w:t'):
  if t.text:t.text=re.sub(r'^Hình (\d+)\.',lambda m:f'Hình {int(m[1])+(40 if int(m[1])>=12 else 0)}.',t.text)
def para(value='',style='Normal',above=0,below=0,sz=11):
 p=target.insert_paragraph_before(value,style)
 f=p.paragraph_format;f.first_line_indent=Pt(0);f.line_spacing=1.0;f.space_before=Pt(above);f.space_after=Pt(below)
 if value:p.runs[0].font.size=Pt(sz)
 return p
p=para('Các đường dẫn API công khai được viết gọn, lược tiền tố /api/v1. Mũi tên nét đứt biểu thị phản hồi. Mũi tên nét liền đầu mở biểu thị thông điệp bất đồng bộ. Một số sơ đồ lược bỏ API Gateway để làm rõ trao đổi giữa các dịch vụ.',below=6)
p.paragraph_format.keep_with_next=True
names=[]
for i,(guc,title) in enumerate(figs):
 k=i+12;cap=f'Hình {k}. {title}';name=f'SeqPBL6{k}';names.append(name)
 src=o/f's{k}.png';w,h=Image.open(src).size
 p=para(above=9 if i%2 else 0,below=2)
 p.alignment=WD_ALIGN_PARAGRAPH.CENTER;p.paragraph_format.keep_with_next=True
 if i and i%2==0:p.paragraph_format.page_break_before=True
 shape=p.add_run().add_picture(str(src),width=Cm(min(15.9,(9.35 if i<2 else 10.12)*w/h)))
 wp=p._p.xpath('.//wp:docPr')[0];wp.set('descr',f'GUC-{guc:02d}. {title}');wp.set('name',name)
 caption=para(cap,'.note-hinh',above=2,below=7,sz=11)
 caption.alignment=WD_ALIGN_PARAGRAPH.CENTER
 caption.paragraph_format.keep_with_next=False
 caption.paragraph_format.keep_together=True
 start=et.Element(qn('w:bookmarkStart'));start.set(qn('w:name'),name);start.set(qn('w:id'),str(5000+k))
 end=et.Element(qn('w:bookmarkEnd'));end.set(qn('w:id'),str(5000+k))
 caption._p.insert(1,start);caption._p.append(end)
 line=copy.deepcopy(ps[113]._p)
 for a in list(line.attrib):del line.attrib[a]
 line.xpath('.//w:hyperlink')[0].set(qn('w:anchor'),name)
 line.xpath('.//w:t')[0].text=cap
 line.xpath('.//w:t')[-1].text=str(28+i//2)
 line.xpath('.//w:instrText')[0].text=' PAGEREF '+name+' '+chr(92)+'h '
 ps[114]._p.addprevious(line)
target._p.getparent().remove(target._p)
if len(sys.argv)>1:
 pages=json.loads((o/'pages.json').read_text(encoding='utf-8-sig'))
 done=0
 for p in d.paragraphs:
  r=re.search(r'PAGEREF\s+(\w+)',' '.join(p._p.xpath('.//w:instrText/text()')))
  if r:
   t=p._p.xpath('.//w:t')[-1]
   if r[1] in pages and t.text.isdigit():t.text=str(pages[r[1]]);done+=1
   else:print('missing',r[1])
 print('refs',done)
buf=io.BytesIO();d.save(buf)
dest=o/'review.docx' if len(sys.argv)==1 else Path('Bao-cao-PBL6_Dac-ta-chi-tiet-Sequence.docx')
with zipfile.ZipFile(source) as a,zipfile.ZipFile(buf) as b,zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as out:
 for n in a.namelist():
  out.writestr(n,b.read(n) if n in ['word/document.xml','word/_rels/document.xml.rels'] else a.read(n))
 for n in set(b.namelist())-set(a.namelist()):
  assert n.startswith('word/media/')
  out.writestr(n,b.read(n))
with zipfile.ZipFile(source) as a,zipfile.ZipFile(dest) as b:
 assert b.testzip()==None and all(b.read(n)==a.read(n) for n in a.namelist() if n not in ('word/document.xml','word/_rels/document.xml.rels'))
check=docx.Document(dest)
print(len(check.tables),len(check.styles),len(check.inline_shapes))
for style in ('PBLIndex1','.note-hinh'):
 arr=[int(m[1]) for p in check.paragraphs if p.style.name==style and (m:=re.match(r'Hình (\d+)\.',p.text))]
 print(style,len(arr),arr==list(range(1,75)))
