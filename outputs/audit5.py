from pathlib import Path
from collections import Counter
import docx
old=Path('outputs/erd.py').read_text(encoding='utf-8-sig')
def audit(src):
 fields=set();edges=set();db=''
 def start(n,*args):
  nonlocal db
  db=n
 def T(x,y,n,f,*args):
  for c in f.split():fields.add((db,n,c))
  return lambda *args:n
 def edge(p,q,k='1m',*args):edges.add((db,p,q,k))
 def noop(*a):pass
 finish=txt=rect=path=noop
 bg=ink=''
 exec(src,dict(locals(),old=old))
 print(len(set(x[:2] for x in fields)),len(fields),len(edges),Counter(x[0] for x in edges))
 return fields,edges
base=audit(old[old.index("start('identity'"):old.index('doc=docx.Document')])
for name in ('compact','fitted'):
 s=Path('outputs/'+name+'.py').read_text(encoding='utf-8-sig')
 a=audit(s[s.index('exec(old[old.index'):s.rindex('doc=docx.Document')])
 print(name,base[0]-a[0],base[1]-a[1])
 if name=='fitted':assert a==base
v2=docx.Document('Bao-cao-PBL6-ERD-v2.docx')
v4=docx.Document('outputs/fitted.docx')
assert all(v2.paragraphs[i].text in {p.text for p in v4.paragraphs} for i in (444,448,452,456,459,463,467,471))


