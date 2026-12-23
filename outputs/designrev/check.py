import docx,fitz,json,re,zipfile
from PIL import Image
from pathlib import Path
o=Path('outputs/designrev')
src=Path('Bao-cao-PBL6_Hoan-thien.docx')
dest=Path('Bao-cao-PBL6_Thiet-ke.docx')
d=docx.Document(dest)
pg=json.loads((o/'pages.json').read_text(encoding='utf-8-sig'))
for i,p in enumerate(d.paragraphs):
 m=re.search(r'PAGEREF\s+(\w+)',' '.join(p._p.xpath('.//w:instrText/text()')))
 if m:assert p._p.xpath('.//w:t')[-1].text==str(pg[m[1]]),i
with zipfile.ZipFile(src) as a,zipfile.ZipFile(dest) as b:
 assert b.testzip()==None and all(a.read(n)==b.read(n) for n in a.namelist() if n!='word/document.xml')
orig=docx.Document(src)
assert [t._tbl.xml for t in orig.tables[80:]]==[t._tbl.xml for t in d.tables[80:]]
assert [p.text for p in orig.paragraphs[478:]]==[p.text for p in d.paragraphs[478:]]
pdf=fitz.open(o/'final.pdf')
print(len(pdf),len(d.tables),len(d.styles))
a=fitz.open()
im=Image.new('RGB',(960,690),'#eee')
for j,i in enumerate([22,23,40,41,83,84,86,87]):
 a.insert_pdf(pdf,from_page=i-1,to_page=i-1)
 px=pdf[i-1].get_pixmap(matrix=fitz.Matrix(.395,.395));im.paste(Image.frombytes('RGB',(px.width,px.height),px.samples),(240*(j%4),345*(j//4)))
a.save(o/'GUC-11-12.pdf',garbage=4,deflate=True)
im.save(o/'pages.png')

