from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import docx,re
from lxml import etree
o=Path('outputs/Architecture')
src=Path('Bao-cao-PBL6_Sequence-C4.docx');dest=Path('Bao-cao-PBL6_Kien-truc-he-thong.docx')
try:
 with ZipFile('Bao-cao-PBL6_Sequence-C4-Light.docx') as f:
  if f.testzip()==None:src=Path('Bao-cao-PBL6_Sequence-C4-Light.docx')
except PermissionError:pass
print(src)
d=docx.Document(src)
replace={}
for i in [1,2,3]:
 p=next(p for p in d.paragraphs if p.style.name=='.note-hinh' and p.text.startswith('Hình '+str(i)+'.'))
 drawing=p._p.getprevious()
 rid=drawing.xpath('.//a:blip/@r:embed')[0]
 replace[str(d.part.related_parts[rid].partname).lstrip('/')]=(o/f'C{i}.png').read_bytes()
 if i==2:
  for e in drawing.xpath('.//wp:extent|.//a:xfrm/a:ext'):e.set('cx',str(round(int(e.get('cy'))*1440/2048)))
 if i==1:drawing.xpath('.//wp:docPr')[0].set('descr','Bối cảnh hệ thống theo mô hình C4 (C1)')
for p in d.paragraphs:
 for t in p._p.xpath('.//w:t'):
  if not t.text:continue
  t.text=t.text.replace('Kiến trúc hệ thống theo mô hình C4','Kiến trúc hệ thống').replace('Hình 1. Bối cảnh nền tảng đặt vé xe trực tuyến (C1)','Hình 1. Bối cảnh hệ thống theo mô hình C4 (C1)')
  if p.style.name in ['.h3','toc 3']:t.text=re.sub(r' \(C[123]\)$','',t.text)
replace['word/document.xml']=etree.tostring(d._element,xml_declaration=True,encoding='UTF-8',standalone=True)
with ZipFile(src) as a,ZipFile(dest,'w',ZIP_DEFLATED) as z:
 for n in a.namelist():z.writestr(n,replace[n] if n in replace else a.read(n))
with ZipFile(src) as a,ZipFile(dest) as z:
 assert z.testzip()==None and all(a.read(n)==z.read(n) for n in a.namelist() if n not in replace)
d=docx.Document(dest)
print([p.text for p in d.paragraphs if p.text.startswith(('2.2.','Hình 1.'))]);print(len(d.styles),len(d.tables))
