import fitz,json
from pathlib import Path
from PIL import Image
o=Path('outputs/deploy')
pg=json.loads((o/'pages.json').read_text(encoding='utf-8-sig'))
a,b=pg['PBL6New1044']-1,pg['PBL6New1057']-1
pdf=fitz.open(o/'proof.pdf')
print(len(pdf),a,b)
im=Image.new('RGB',(380*min(b-a,3),545*((b-a+2)//3)),'#ddd')
for j,i in enumerate(range(a,b)):
 p=pdf[i];print(i+1,p.get_text()[:60],p.get_text()[-75:])
 pix=p.get_pixmap(matrix=fitz.Matrix(.63,.63));im.paste(Image.frombytes("RGB",(pix.width,pix.height),pix.samples),(380*(j%3),545*(j//3)))
im.save(o/'review.png')
out=fitz.open();out.insert_pdf(pdf,from_page=a,to_page=b-1);out.save(o/'Trien-khai.pdf',garbage=4,deflate=True)
import docx,zipfile,re
z=zipfile.ZipFile('Bao-cao-PBL6_Trien-khai-he-thong.docx')
old=zipfile.ZipFile(o/'base.docx')
assert z.testzip()==None and all(z.read(n)==old.read(n) for n in old.namelist() if n not in ['word/_rels/document.xml.rels','word/document.xml'])
d=docx.Document(z.filename)
refs=0
for p in d.paragraphs:
 m=re.search(r'PAGEREF\s+(\w+)',' '.join(p._p.xpath('.//w:instrText/text()')))
 if m:
  assert p._p.xpath('.//w:t')[-1].text==str(pg[m[1]]),m[1]
  refs+=1
print(refs,pdf[4].get_text()[-128:])
with zipfile.ZipFile(o/'Docker-Compose.zip','w',8) as b:
 for ext in ['png','svg']:b.write(o/('C5.'+ext),'Docker-Compose.'+ext)
 b.write(o/'Lucide-LICENSE.txt','Lucide-LICENSE.txt')
 b.write('outputs/C4Light/icons/license.svg','Devicon-LICENSE.txt')

