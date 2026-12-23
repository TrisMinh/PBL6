import docx,glob,re
d=docx.Document(glob.glob('*.docx')[0])
for i,p in enumerate(d.paragraphs):
 if re.search(r'\berd\b|thực thể|lược đồ|sơ đồ cơ sở|thiết kế cơ sở',p.text,re.I):print(i,p.text[:130])
