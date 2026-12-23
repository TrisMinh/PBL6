import fitz,sys
from PIL import Image
from pathlib import Path
o=Path('outputs/evidence')
f=fitz.open(o/('proof'+str(len(sys.argv)>1)+'.pdf'))
im=Image.new('RGB',(900,1290),'#ddd')
for j in range(9):
 p=f[92+j];px=p.get_pixmap(matrix=fitz.Matrix(.5,.5));im.paste(Image.frombytes('RGB',(px.width,px.height),px.samples),(j%3*300,j//3*430))
 if 'KẾT LUẬN' in p.get_text():break
im.crop((0,0,900,430*(1+(j-1)//3))).save(o/'out.png')
a=fitz.open();a.insert_pdf(f,from_page=92,to_page=91+j);a.save(o/'Kiem-thu.pdf',garbage=4,deflate=True)
import docx,json,re,zipfile
d=docx.Document('Bao-cao-PBL6_Kiem-thu.docx')
pg=json.loads((o/'pages.json').read_text(encoding='utf-8-sig'))
for q in d.paragraphs:
 m=re.search(r'PAGEREF\s+(\w+)',' '.join(q._p.xpath('.//w:instrText/text()')))
 if m:assert q._p.xpath('.//w:t')[-1].text==str(pg[m[1]]),q.text
assert 'Bảng 66.' in f[92].get_text()
for i in range(95,98):print(i+1,len(f[i].get_image_info()),f[i].get_text().count('Hình '))
with zipfile.ZipFile('Bao-cao-PBL6_Trien-khai-he-thong.docx') as a,zipfile.ZipFile('Bao-cao-PBL6_Kiem-thu.docx') as b:
 assert all(a.read(n)==b.read(n)for n in a.namelist() if n!='word/document.xml')
print(len(f),len(d.styles))
