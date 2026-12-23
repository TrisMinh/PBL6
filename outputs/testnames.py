import docx,re,glob,zipfile
from PIL import Image
d=docx.Document(glob.glob('*Sequence-GUC.docx')[0])
for st in ['PBLIndex2','.note-bang']:
 ids=[int(m[1]) for p in d.paragraphs if p.style.name==st and (m:=re.match(r'Bảng (\d+)\.',p.text))]
 print(st,len(ids),ids==list(range(1,len(ids)+1)))
print([p.text for p in d.paragraphs if 'Bảng 38.' in p.text])
for i in [12,27]:
 im=Image.open(f'outputs/groups/s{i}.png');im.thumbnail((650,780));im.save(f'outputs/last{i}.png')
