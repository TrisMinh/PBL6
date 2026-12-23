import docx,glob,collections,re
d=docx.Document(glob.glob('Bao-cao-PBL6_Thiet-ke.docx')[0])
ps=d.paragraphs
for i in [269,303,405,436,457,469,471,474,475,476,477]:print(i,[(r.bold,r.italic,r.text[:12])for r in ps[i].runs[:4]])
