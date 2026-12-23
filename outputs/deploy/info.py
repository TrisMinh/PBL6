import docx,glob,collections,re
d=docx.Document(glob.glob('outputs/deploy/base.docx')[0])
ps=d.paragraphs
for i,p in enumerate(ps):
 if 470<=i<527 or 70<i<95:print(i,p.style.name,p.text[:145])
print([(i,t.cell(0,0).text[:30]) for i,t in enumerate(d.tables) if i>75])

