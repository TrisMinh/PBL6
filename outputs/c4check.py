import fitz,json,zipfile
from pathlib import Path
from PIL import Image
from lxml import etree
o=Path('outputs/C4')
pg=json.loads((o/'pages.json').read_text(encoding='utf-8-sig'))
print({k:v for k,v in pg.items() if k.startswith('C4') or k in ['PBL6New926','PBL6New927','PBL6New928','PBL6New929']})
d=fitz.open(o/'proof.pdf')
st=pg['C4Head0']-1
en=pg['PBL6New929']-1
print(len(d),st,en)
im=Image.new('RGB',(440*(en-st),630),'white')
for i in range(st,en):
 p=d[i];print(i+1,p.get_text()[60:147],p.get_text()[-47:])
 pix=p.get_pixmap(matrix=fitz.Matrix(.73,.73));im.paste(Image.frombytes('RGB',(pix.width,pix.height),pix.samples),((i-st)*440,0))
im.save(o/'check.png')
d.select(list(range(st,en)));d.save(o/'PBL6-C4.pdf',garbage=4,deflate=True)
with zipfile.ZipFile(o/'PBL6-C4.zip','w',zipfile.ZIP_DEFLATED) as z:
 for i,title in enumerate(['System-Context','Container','Booking-Component'],1):
  etree.parse(str(o/f'C{i}.svg'))
  for ext in ['svg','png']:z.write(o/f'C{i}.{ext}',f'C{i}-{title}.{ext}')
