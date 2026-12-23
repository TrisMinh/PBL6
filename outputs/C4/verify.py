import docx,glob,zipfile,hashlib
from pathlib import Path
d=docx.Document('Bao-cao-PBL6_Sequence-C4.docx')
print([(i,p.text[:90]) for i,p in enumerate(d.paragraphs) if i<160 and ('(C1)' in p.text or '(C2)' in p.text or '(C3)' in p.text)])
with zipfile.ZipFile('Bao-cao-PBL6_Sequence-C4.docx') as z:
 media={hashlib.sha256(z.read(n)).hexdigest() for n in z.namelist() if n.startswith('word/media')}
 for i in range(1,4):assert hashlib.sha256(Path(f'outputs/C4/C{i}.png').read_bytes()).hexdigest() in media
print('media OK')
