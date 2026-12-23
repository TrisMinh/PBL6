import fitz,json,re
from pathlib import Path
from PIL import Image
o=Path('outputs/sequence')
d=fitz.open(o/'proof.pdf')
pg=json.loads((o/'pages.json').read_text(encoding='utf-8-sig'))
start=pg['SeqPBL612']
print('pages',len(d),start,[pg['SeqPBL6'+str(i)] for i in range(12,52)])
allpages=[]
im=Image.new('RGB',(1250,1420),'white')
for p in d:
 t=p.get_text()
 if len(p.get_image_info())==2 and re.search('Hình (1[2-9]|[234]\\d|5[01])\\.',t):
  i=len(allpages);allpages.append(p.number)
  pix=p.get_pixmap(matrix=fitz.Matrix(.415,.415));im.paste(Image.frombytes('RGB',(pix.width,pix.height),pix.samples),((i%5)*250,(i//5)*355))
print(allpages)
im.save(o/'all.png')
if len(allpages)==20:
 d.select(allpages)
 d.save(o/'PBL6-Sequence.pdf',garbage=4,deflate=True)
