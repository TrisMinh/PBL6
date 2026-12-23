import docx,zipfile,json,re,fitz
from pathlib import Path
o=Path('outputs/indent')
src=Path('Bao-cao-PBL6_Ket-luan.docx')
dest=Path('Bao-cao-PBL6_Can-le.docx')
d=docx.Document(dest)
pg=json.loads((o/'pages.json').read_text(encoding='utf-8-sig'))
mismatches=[]
for i,p in enumerate(d.paragraphs):
 m=re.search(r'PAGEREF\s+(\w+)',' '.join(p._p.xpath('.//w:instrText/text()')))
 if m and p._p.xpath('.//w:t')[-1].text!=str(pg[m[1]]):mismatches.append((i,p.text[:25],pg[m[1]]))
print(mismatches[:15])
with zipfile.ZipFile(src) as a,zipfile.ZipFile(dest) as b:
 assert b.testzip()==None and all(a.read(n)==b.read(n) for n in a.namelist() if n!='word/document.xml')
assert [p.text for p in d.paragraphs[222:]]==[p.text for p in docx.Document(src).paragraphs[222:]]
pdf=fitz.open(o/'proofTrue.pdf')
print(len(pdf),[i+1 for i,p in enumerate(pdf) if len(p.get_text())<90 and not p.get_image_info()])
for i,p in enumerate(pdf):
 if 'RabbitMQ chuyển sự kiện' in p.get_text():
  print(i+1);p.get_pixmap(matrix=fitz.Matrix(1.3,1.3),clip=fitz.Rect(65,55,560,356)).save(o/'section.png')
  a=fitz.open();a.insert_pdf(pdf,from_page=i-1,to_page=i+1);a.save(o/'Chuong-5.pdf',garbage=4,deflate=True)

