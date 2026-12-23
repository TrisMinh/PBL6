import docx,json,re,fitz,zipfile
from PIL import Image
d=docx.Document('outputs/report.docx')
pg=json.load(open('outputs/pages.json',encoding='utf-8-sig'))
n=0
for p in d.paragraphs:
 m=re.search(r'PAGEREF (\w+)',p._p.xml)
 if not m:continue
 t=p._p.xpath('.//w:t')[-1]
 if not t.text.isdigit() or m[1] not in pg:print('skip',m[1]);continue
 t.text=str(pg[m[1]]);n+=1
print(n)
out='Bao-cao-PBL6_Cai-tien-UseCase-ERD.docx'
d.save(out)
assert zipfile.ZipFile(out).testzip()==None
pdf=fitz.open('outputs/PBL6-ERD.pdf')
im=Image.new('RGB',(1080,770),'white')
for i,p in enumerate(pdf):
 pix=p.get_pixmap(matrix=fitz.Matrix(.45,.45))
 im.paste(Image.frombytes('RGB',(pix.width,pix.height),pix.samples),(270*(i%4),385*(i//4)))
im.save('outputs/review.png')
