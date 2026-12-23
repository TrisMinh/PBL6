from pathlib import Path
import zipfile,docx,sys,re,json,collections
from lxml import etree as E
o=Path('outputs/TableStyle')
src=Path('Bao-cao-PBL6_Kien-truc-he-thong.docx')
dest=Path('Bao-cao-PBL6_Kien-truc-he-thong-Bang.docx') if len(sys.argv)>1 else o/'review.docx'
d=docx.Document(src)
cells=d._element.xpath('.//w:tc/w:p[w:pPr/w:pStyle[@w:val="bangstyle"]]')
sp=0
for p in cells:
 for el in p.xpath('./w:pPr/w:spacing'):
  sp+=1;el.getparent().remove(el)
print(len(cells),sp)
if len(sys.argv)>1:
 pg=json.loads((o/'pages.json').read_text(encoding='utf-8-sig'))
 count=0
 for p in d.paragraphs:
  m=re.search(r'PAGEREF\s+(\w+)',' '.join(p._p.xpath('.//w:instrText/text()')))
  if not m:continue
  t=p._p.xpath('.//w:t')[-1]
  assert t.text.isdigit() and m[1] in pg,m[1]
  t.text=str(pg[m[1]]);count+=1
 print(count)
with zipfile.ZipFile(src) as a,zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as b:
 for n in a.namelist():b.writestr(n,E.tostring(d._element,encoding='UTF-8',xml_declaration=True,standalone=True) if n=='word/document.xml' else a.read(n))
with zipfile.ZipFile(src) as a,zipfile.ZipFile(dest) as b:
 assert b.testzip()==None and all(b.read(n)==a.read(n) for n in a.namelist() if n!='word/document.xml')
v=docx.Document(dest)
assert not v._element.xpath('.//w:tc/w:p[w:pPr/w:pStyle[@w:val="bangstyle"]]/w:pPr/w:spacing')
assert v._element.xpath('.//w:tc//w:t/text()')==docx.Document(src)._element.xpath('.//w:tc//w:t/text()')
print(len(v.tables),len(v.styles))
