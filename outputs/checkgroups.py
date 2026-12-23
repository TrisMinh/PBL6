from pathlib import Path
import json,fitz,zipfile,re,docx
from PIL import Image
o=Path('outputs/groups')
pg=json.loads((o/'pages.json').read_text(encoding='utf-8-sig'))
print([(pg[f'SeqPBL6{12+i}'],pg[f'SeqTable{i+1}']) for i in range(16)])
d=fitz.open(o/'proof.pdf')
pages=[pg[f'SeqPBL6{12+i}']-1 for i in range(16)]
im=Image.new('RGB',(1200,1710),'white')
for i,j in enumerate(pages):
 p=d[j];pix=p.get_pixmap(matrix=fitz.Matrix(.5,.5))
 im.paste(Image.frombytes('RGB',(pix.width,pix.height),pix.samples),(i%4*300,i//4*427))
 if f'GUC-{i+1:02d}' not in p.get_text():print('check',j+1)
im.save(o/'check.png')
d.select(pages);d.save(o/'Sequence-GUC.pdf',garbage=4,deflate=True)
with zipfile.ZipFile(o/'Sequence-GUC-PNG.zip','w',zipfile.ZIP_DEFLATED) as z:
 for i in range(16):z.write(o/f's{12+i}.png',f'GUC-{i+1:02d}.png')
