from pathlib import Path
import zipfile,docx,hashlib,io
from PIL import Image
o=Path('outputs/C4Light')
src=Path('Bao-cao-PBL6_Sequence-C4.docx');dest=Path('Bao-cao-PBL6_Sequence-C4-Light.docx')
with zipfile.ZipFile(src) as z, zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as w:
 repl={(Path('outputs/C4')/f'C{i}.png').read_bytes():(o/f'C{i}.png').read_bytes() for i in (1,2,3)}
 for name in z.namelist():
  raw=z.read(name)
  w.writestr(name,repl.get(raw,raw))
with zipfile.ZipFile(src) as z,zipfile.ZipFile(dest) as w:
 diff=[name for name in z.namelist() if z.read(name)!=w.read(name)]
 print(diff)
 assert len(diff)==3 and w.testzip()==None
 for name in diff:assert Image.open(io.BytesIO(z.read(name))).size==Image.open(io.BytesIO(w.read(name))).size
d=docx.Document(dest);print(len(d.styles),len(d.tables))
