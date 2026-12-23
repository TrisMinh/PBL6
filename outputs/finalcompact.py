import docx,json,re,fitz,zipfile
from PIL import Image
d=docx.Document('outputs/compact.docx')
pg=json.load(open('outputs/compact.json',encoding='utf-8-sig'))
n=0
for p in d.paragraphs:
 m=re.search(r'PAGEREF (\w+)',p._p.xml)
 if not m:continue
 t=p._p.xpath('.//w:t')[-1]
 if not t.text.isdigit() or m[1] not in pg:print('skip',m[1]);continue
 t.text=str(pg[m[1]]);n+=1
print(n)
out='Bao-cao-PBL6-ERD-v3.docx'
d.save(out)
assert zipfile.ZipFile(out).testzip()==None
