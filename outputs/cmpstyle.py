import docx,glob,collections
a,b=[docx.Document(glob.glob('*'+n+'.docx')[0]) for n in ['C4-Light','Kien-truc-he-thong']]
def t(d):return [x.text or "" for x in d._element.xpath('.//w:tc//w:t')]
print(len(t(a)),len(t(b)),''.join(t(a))==''.join(t(b)))
print([(i,x.text[:52],y.text[:52]) for i,(x,y) in enumerate(zip(a.paragraphs,b.paragraphs)) if x.text!=y.text][:14])
print(b.styles['_bangstyle'].element.xml[-510:])
print(collections.Counter((p.xpath('./w:pPr/w:pStyle/@w:val') or ['Normal'])[0] for p in b._element.xpath('.//w:tc/w:p[w:drawing or w:r/w:drawing]')))

