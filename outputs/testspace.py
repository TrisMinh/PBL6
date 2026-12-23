import docx,glob,collections,re
from docx.oxml.ns import qn
for fn in glob.glob('*C4-Light.docx')+glob.glob('*Kien-truc-he-thong.docx'):
 print(fn)
 try:d=docx.Document(fn)
 except Exception as e:print(e);continue
 print(d.styles['_bangstyle'].element.xml[-590:])
 print('style',collections.Counter((p.xpath('./w:pPr/w:pStyle/@w:val') or ['Normal'])[0] for p in d._element.xpath('.//w:tc/w:p')))
 def fmt(p):
  return tuple((k.split('}')[1],v) for el in p.xpath('./w:pPr/w:spacing') for k,v in el.attrib.items())
 print('spacing',collections.Counter(fmt(p) for p in d._element.xpath('.//w:tc/w:p')))
 print('fonts',collections.Counter(d._element.xpath('.//w:tc/w:p/w:r/w:rPr/w:sz/@w:val')))
 prev=''
 for i,t in enumerate(d.tables):
  style=t.style.name+str(set(fmt(p) for p in t._tbl.xpath('.//w:tc/w:p')))
  if style!=prev:print(i+1,style[:180]);prev=style
 print('p',len(d.paragraphs),'tbl',len(d.tables),'rowheight',len(d._element.xpath('.//w:trHeight')))
