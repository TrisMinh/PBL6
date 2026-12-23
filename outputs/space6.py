from pathlib import Path
src=Path('outputs/fitted.py').read_text(encoding='utf8').rsplit('doc=docx.Document',1)[0]
src=src.replace('outputs/fitted','outputs/space6_').replace('H=round(H*.55)-48',"""H=round(.55*dict(identity=1190,transport=1280,booking=1300,payment=1170,notification=965,reporting=1130)[db])""")
src=src.replace('h=46+36*len(rows)',"""h=50+42*len(rows)
 db=pages[-1][0]
 mapping={'identity':{100:93,270:287,308:312,368:390,638:690,930:1025},
 'transport':{95:93,408:437,876:936},
 'booking':{100:93,454:468,425:437,635:675,872:925},
 'payment':{106:93,500:490,855:872},
 'notification':{100:95,530:590},'reporting':{99:95,405:435,711:775}}
 y=mapping[db][y]""").replace('w,25,ink','w,27.5,ink').replace('*.55+13','*.55+14').replace('y+62+i*36','y+70+i*42').replace('y+63+i*36','y+71+i*42').replace('cy-9.6,w-4,19','cy-10.7,w-4,22.5')
src=src.replace(' drawedge(scale(p),scale(q),k,*map(scale,mid))',""" db=pages[-1][0]
 shift={'identity':{551:599,593:642},'transport':{329:352,325:352,364:397,782:842,810:868,836:892,804:858,1150:1240},'booking':{391:410,408:428,235:248,271:290,766:840,374:398,971:1038,1175:1270},'payment':{434:448,423:435,462:468,797:814}}
 mid=[(x,shift.get(db,{}).get(y,y)) for x,y in mid]
 drawedge(scale(p),scale(q),k,*map(scale,mid))""").replace('341,196,18,9','341,214,18,9').replace('200.2','218.35')
exec(src)

from zipfile import ZipFile
from lxml import etree as et
from docx.oxml.ns import qn
from PIL import Image
import json
source=Path('Bao-cao-PBL6_Khoi-phuc-Full-Style.docx')
z=ZipFile(source)
root=et.fromstring(z.read('word/document.xml'))
ns=dict(root.nsmap,a="http://schemas.openxmlformats.org/drawingml/2006/main")
def xp(p,s):return p.xpath(s,namespaces=ns)
change={}
for p in xp(root,'//w:tc/w:p[not(w:pPr/w:pStyle)]'):
 pr=xp(p,'./w:pPr')[0]
 st=et.Element(qn('w:pStyle'));st.set(qn('w:val'),'_bangstyle');pr.insert(0,st)
for i,(rid,num) in enumerate(zip([52,53,54,56,57,58],[36,37,38,40,41,42])):
 pic=Path(f'outputs/space6_{i+1}.png')
 change[f'word/media/image{num}.png']=pic.read_bytes()
 w,h=Image.open(pic).size
 dr=xp(root,f'//w:drawing[.//a:blip[@r:embed="rId{rid}"]]')[0]
 width=round(360000*[14.85,14.85,15.1,15.1,15.55,15.55][i])
 for el in xp(dr,'.//wp:extent|.//a:xfrm/a:ext'):
  el.set('cx',str(width));el.set('cy',str(round(width*h/w)))
def emit(dest):
 change['word/document.xml']=et.tostring(root,encoding='UTF-8',xml_declaration=True,standalone=True)
 with ZipFile(dest,'w') as target:
  for e in z.infolist():target.writestr(__import__('copy').copy(e),change[e.filename] if e.filename in change else z.read(e))
 with ZipFile(dest) as out:
  assert out.testzip()==None
  assert all(out.read(n)==z.read(n) for n in z.namelist() if n not in change)
emit('outputs/spaced.docx')

pg=json.load(open('outputs/spaced.json',encoding='utf-8-sig'))
updated=0
for pr in xp(root,'//w:body/w:p[w:r/w:instrText or w:hyperlink/w:r/w:instrText]'):
 match=re.search(r'PAGEREF (\w+)',' '.join(xp(pr,'.//w:instrText/text()')))
 if match and match[1] in pg:
  t=xp(pr,'.//w:t')[-1]
  if t.text.isdigit() and t.text!=str(pg[match[1]]):
   t.text=str(pg[match[1]]);updated+=1
dest='Bao-cao-PBL6_Full-Style-ERD.docx'
emit(dest)
print(updated,len(xp(root,'//w:tc/w:p/w:pPr/w:pStyle[@w:val="_bangstyle"]')))
assert len(xp(root,'//w:tc/w:p'))==len(xp(root,'//w:tc/w:p/w:pPr/w:pStyle[@w:val="_bangstyle"]'))
print(len(docx.Document(dest).styles),len(docx.Document(dest).tables))
