from pathlib import Path
s=Path('outputs/seqdoc.py').read_text(encoding='utf-8-sig').replace('outputs/sequence','outputs/groups').replace('==40','==16').replace('+(40 if','+(16 if').replace('range(1,75)','range(1,51)').replace('chi-tiet-Sequence.docx','chi-tiet-Sequence-GUC.docx')
s=s.replace('for i,(guc,title)', 'for i,(guc,title,rows)').replace('above=9 if i%2 else 0','above=0').replace('if i and i%2==0:','if i:').replace('(9.35 if i<2 else 10.12)','(14.7 if i==0 else 15.6)').replace('str(28+i//2)','str(28+i)')
s=s[:s.index("p=para('Các đường")]+"""p=para('Mỗi sơ đồ mô tả một nhóm Use Case. Số trên mũi tên tương ứng với cột Bước trong bảng. Đường nét đứt chỉ phản hồi. Mũi tên đầu mở chỉ thông điệp bất đồng bộ. Sơ đồ lược bỏ các bước chuyển tiếp qua API Gateway và hàng đợi khi không cần mô tả riêng.',below=5)
"""+s[s.index('p.paragraph_format.keep_with_next=True'):]
s=s.replace('for t in p._p.xpath(\'.//w:t\'):',"""for t in p._p.xpath('.//w:t'):
  if t.text:t.text=re.sub(r'^Bảng (\\d+)\\.',lambda m:f'Bảng {int(m[1])+(16 if int(m[1])>=23 else 0)}.',t.text)""")
s=s.replace('target._p.getparent().remove(target._p)',""" table=docx.table.Table if False else d.add_table(rows=1+len(rows),cols=3)
 table.style='PBL6 - Bảng tổng hợp'
 table.alignment=1;table.autofit=False
 widths=[1.55,3.65,10.7]
 for col,cm in zip(table.columns,widths):col.width=Cm(cm)
 for ri,row in enumerate([['Bước','Nghiệp vụ','Điều kiện và kết quả']]+rows):
  for ci,val in enumerate(row):
   cell=table.cell(ri,ci);cell.width=Cm(widths[ci]);cell.vertical_alignment=1
   pp=cell.paragraphs[0];pp.style='_bangstyle';pf=pp.paragraph_format
   pf.space_before=Pt(2.5);pf.space_after=Pt(2.5);pf.line_spacing=1.0;pf.first_line_indent=Pt(0)
   pf.keep_with_next=True;pp.alignment=1 if ci==0 else 0
   rr=pp.add_run(val);rr.font.size=Pt(10.5 if i in [0,2] else 11);rr.bold=ri==0
   shade=et.SubElement(cell._tc.get_or_add_tcPr(),qn('w:shd'));shade.set(qn('w:fill'),'E6EDF4' if not ri else ('F4F7FA' if not ri%2 else 'FFFFFF'))
 target._p.addprevious(table._tbl)
 tname=f'SeqTable{guc}';tt=f'Bảng {guc+22}. Diễn giải GUC-{guc:02d} – {title[0].lower()+title[1:]}'
 cp=para(tt,'.note-bang',above=3,below=0,sz=11);cp.alignment=1;cp.paragraph_format.keep_with_next=False
 st=et.Element(qn('w:bookmarkStart'));st.set(qn('w:name'),tname);st.set(qn('w:id'),str(6000+k))
 e=et.Element(qn('w:bookmarkEnd'));e.set(qn('w:id'),str(6000+k))
 cp._p.insert(1,st);cp._p.append(e)
 line=copy.deepcopy(ps[161]._p)
 for a in list(line.attrib):del line.attrib[a]
 line.xpath('.//w:hyperlink')[0].set(qn('w:anchor'),tname)
 line.xpath('.//w:t')[0].text=tt
 line.xpath('.//w:t')[-1].text=str(28+i)
 line.xpath('.//w:instrText')[0].text=' PAGEREF '+tname+' '+chr(92)+'h '
 ps[162]._p.addprevious(line)
target._p.getparent().remove(target._p)""")
exec(s)

