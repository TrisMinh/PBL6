import docx,zipfile,json,re,sys
from pathlib import Path
from lxml import etree as E
o=Path('outputs/indent')
src=Path('Bao-cao-PBL6_Ket-luan.docx')
dest=Path('Bao-cao-PBL6_Can-le.docx')
d=docx.Document(src)
ids=[306,310,314,318,319,323,327,331,333,488,490,492,493,494,496,497,498,555,556,557]
for i,p in enumerate(d.paragraphs):
 if i in ids:
  assert p.style.name=='Normal' and len(p.text)>30
  pr=p._p.pPr
  assert pr.xpath('w:ind')
  for e in pr.xpath('w:ind|w:jc'):pr.remove(e)
 if len(sys.argv)>1:
  pg=json.loads((o/'pages.json').read_text(encoding='utf-8-sig'))
  m=re.search(r'PAGEREF\s+(\w+)',' '.join(p._p.xpath('.//w:instrText/text()')))
  if m:p._p.xpath('.//w:t')[-1].text=str(pg[m[1]])
with zipfile.ZipFile(src) as a,zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as b:
 for n in a.namelist():b.writestr(n,E.tostring(d._element,encoding='UTF-8',xml_declaration=True,standalone=True) if n=='word/document.xml' else a.read(n))

