import json,zipfile,re,unicodedata
from pathlib import Path
o=Path('outputs/sequence')
with zipfile.ZipFile(o/'PBL6-Sequence-PNG.zip','w',zipfile.ZIP_DEFLATED) as z:
 for i,(n,title) in enumerate(json.loads((o/'list.json').read_text(encoding='utf8')),12):
  slug=re.sub('[^a-z0-9]+','-',unicodedata.normalize('NFD',title.lower().replace('đ','d')).encode('ascii','ignore').decode()).strip('-')
  z.write(o/f's{i}.png',f'Hinh-{i}-GUC-{n:02d}-{slug}.png')
with zipfile.ZipFile(o/'PBL6-Sequence-PNG.zip') as z:assert len(z.namelist())==40 and not z.testzip()
