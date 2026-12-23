import docx,glob,collections,re
d=docx.Document(glob.glob('*Full-Style.docx')[0])
ps=d.paragraphs
import json
pg=json.load(open('outputs/spaced.json',encoding='utf-8-sig'))
for i,p in enumerate(ps):
 if i>885 and ('Bảng ' in p.text or 'kiểm thử' in p.text.lower()) and len(p.text)<100: print(i,p.text[:60],[pg.get(x) for x in p._p.xpath('.//w:bookmarkStart/@w:name')])
print(max(pg.values()))
print([(p.text[-18:],pg.get(m[1])) for p in ps if (m:=re.search('PAGEREF (\\w+)',p._p.xml)) and p.text.split('\t')[-1]!=str(pg.get(m[1]))][:15])
