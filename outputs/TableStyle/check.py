import json,fitz,math,re
from pathlib import Path
from PIL import Image
o=Path('outputs/TableStyle')
pg=json.loads((o/'pages.json').read_text(encoding='utf-8-sig'))
print('seq',[(i,pg.get(f'SeqPBL6{11+i}'),pg.get(f'SeqTable{i}')) for i in range(1,17)])
d=fitz.open(o/'proof.pdf')
print('pages',len(d))
for j in range(0,len(d),36):
 im=Image.new('RGB',(1140,6*266),'#cccccc')
 for i,p in enumerate(d[j:j+36] if False else [d[k] for k in range(j,min(j+36,len(d)))]):
  t=p.get_text();b=p.get_text('blocks')
  if (len(t)<230 and not p.get_images()) or 'Error!' in t:print('short',p.number+1,len(t),t[60:140])
  pix=p.get_pixmap(matrix=fitz.Matrix(.31,.31));im.paste(Image.frombytes('RGB',(pix.width,pix.height),pix.samples),((i%6)*190,(i//6)*266))
 im.save(o/f'sheet{j}.png')
