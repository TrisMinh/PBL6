from pathlib import Path
import zipfile,fitz
from PIL import Image
from lxml import etree
o=Path('outputs/Architecture')
with zipfile.ZipFile(o/'PBL6-Architecture.zip','w',zipfile.ZIP_DEFLATED) as z:
 for i,title in enumerate(['System-Context','Container','Booking-Component'],1):
  etree.parse(str(o/f'C{i}.svg'))
  for ext in ['svg','png']:z.write(o/f'C{i}.{ext}',f'C{i}-{title}.{ext}')
 z.write('node_modules/lucide-react/LICENSE','Licenses/Lucide.txt')
 z.write(Path('outputs/C4Light/icons/license.svg'),'Licenses/Devicon.txt')
 z.writestr('Licenses/Sources.txt','Technology icons from https://github.com/devicons/devicon (React color adjusted) and line icons from https://lucide.dev. Trademarks belong to their respective owners.')
d=fitz.open(o/'proof.pdf')
assert len(d)==3
im=Image.new('RGB',(1350,640),'white')
for i,p in enumerate(d):
 print(len(p.get_images()),'(C%d)'%(i+1) in p.get_text())
 pix=p.get_pixmap(matrix=fitz.Matrix(.75,.75));im.paste(Image.frombytes('RGB',(pix.width,pix.height),pix.samples),(i*450,0))
im.save(o/'review.png')

