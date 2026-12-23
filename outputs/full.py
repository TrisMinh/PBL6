from pathlib import Path
old=Path('outputs/erd.py').read_text(encoding='utf-8-sig')
exec(old.split('def start(')[0].replace('return x+a*u-b*v,y+b*u+a*v','return x+.68*(a*u-b*v),y+.68*(b*u+a*v)').replace('pt(26),6,6','pt(26),4.5,4.5').replace('assert l>=37','assert l>=19').replace('width=6','width=5'))
def badge(x,y,k):
 c,t,s=colors[k];rect(x,y-9,31,18,c,r=3);txt(x+15,y,s,15,'arialbd',t,anchor='mm')
def start(db,title,note,H):
 global im,g,boxes
 pages.append((db,title));boxes={}
 H=round(H*.55)-48
 im=Image.new('RGB',(1080*S,H*S),'white');g=ImageDraw.Draw(im)
 rect(3,3,1074,H-6,bg,r=15)
 for y in [3,H-3]:
  for x in range(18,1050,21):path((x,y),(x+12,y))
 for x in [3,1077]:
  for y in range(18,H-16,21):path((x,y),(x,y+10))
 oval(36,33,12,5);rect(24,18,24,15,bg);path((24,18),(24,33));path((48,18),(48,33));oval(36,18,12,5)
 txt(60,26,db,25,'arialbd')
 for x,k,s in [(235,'P','Khóa chính'),(372,'F','Khóa ngoại'),(510,'U','Duy nhất')]:
  badge(x,26,k);txt(x+36,26,s,17,'arial')
 if db!='reporting':
  for x,k,s in [(663,'1','1'),(755,'o','0..1'),(880,'m','0..N')]:
   path((x+(0 if k=='m' else 6),26),(x+42,26));end(x,26,1,0,k);txt(x+49,26,s,20,'consolab')
def finish(rel=True):
 im.save(f'outputs/full{len(pages)}.png')
drawedge=edge
def edge(p,q,k='1m',*mid):
 def scale(t):return t[0],t[1]*.55
 drawedge(scale(p),scale(q),k,*map(scale,mid))
def T(c,y,name,fields,w=292):
 x=[38,394,750][c] if w==292 else c
 rows=fields.split();h=46+36*len(rows)
 assert (y+h)*.55<im.height/S-6,(name,y+h)
 for a,b,u,v in boxes.values():assert x>=a+u or x+w<=a or y>=b+v or y+h<=b
 boxes[name]=(x,y,w,h)
 rect(x,y*.55,w,h*.55+1,'white',line);rect(x,y*.55,w,25,ink)
 txt(x+10,y*.55+13,name,21,'consolab','white',w-18)
 for i,f in enumerate(rows):
  k,_,s=f.rpartition(':');cy=(y+62+i*36)*.55
  if i%2:rect(x+2,cy-9.6,w-4,19,bg)
  for j,t in enumerate(k):badge(x+6+33*j,cy,t)
  off=8+33*max(1,len(k))
  txt(x+off,cy,s,19,'consola',ink,w-off-5)
 return lambda side,i=0: (x+(w if side=='r' else 0),y+63+i*36) if side in 'lr' else (x+w//2+i,y+(h if side=='b' else 0))
exec(old[old.index("start('identity'"):old.index("start('booking'")].replace('341,356,18,16','341,196,18,9').replace('340,364','340,200.2').replace('360,364','360,200.2').replace('1240)','1200)').replace('1340)','1290)'))

start('booking','Giữ ghế, đặt chỗ và phát hành vé','',1300)
hi=T(0,100,'seat_hold_items','PF:seat_hold_id PF:trip_seat_id seat_code unit_price')
h=T(1,100,'seat_holds','P:id F:trip_id U:hold_token_hash status expires_at')
b=T(2,100,'bookings','P:id FU:seat_hold_id F:trip_id U:booking_code contact_name')
ts=T(0,454,'trip_seats','P:id F:trip_id seat_code status F:active_hold_id F:active_booking_item_id')
ss=T(1,454,'trip_snapshots','P:trip_id route_id_external bus_id_external departure_at status')
cp=T(2,425,'cancellation_previews','P:id F:booking_id fee_amount refund_amount')
co=T(2,635,'coupons','P:code percent cap expires_at')
bi=T(0,872,'booking_items','P:id F:booking_id F:trip_seat_id seat_code line_total')
p=T(1,872,'passengers','P:id FU:booking_item_id full_name phone')
t=T(2,872,'tickets','P:id F:booking_id FU:booking_item_id U:public_code U:qr_token_hash status')
edge(h('l'),hi('r'));edge(h('r',1),b('l',1),'1o');edge(ts('t',-67),hi('b',-67));edge(ss('l',1),ts('r',1));edge(ss('t'),h('b'))
edge(h('b',-98),ts('t',76),'om',(442,391),(260,391))
edge(ss('t',90),b('l',2),'1m',(630,408),(701,408),(701,235))
edge(b('b',62),cp('t',62))
edge(b('l',3),bi('t',105),'1m',(715,271),(715,766),(289,766))
edge(b('b',-90),t('t',-52),'1m',(806,374),(730,374),(730,835),(844,835))
edge(ts('b',-89),bi('t',-89));edge(bi('t'),ts('b'),'om')
edge(bi('r',1),p('l',1),'1o')
txt(397,593,'HELD     active_hold_id',17,'consola',ink,288)
txt(397,616,'BOOKED   active_booking_item_id',17,'consola',ink,288)
edge(bi('b'),t('b'),'1o',(184,1175),(896,1175))
finish()
exec(old[old.index("start('payment'"):old.index('doc=docx.Document')].replace('1250)','1230)').replace('1010)','940)').replace('1110)','1080)'))
doc=docx.Document('Bao-cao-PBL6-ERD-v2.docx')
ps=doc.paragraphs
for p in ps:
 for e in p._p.xpath('.//w:t'):
  if not e.text:continue
  e.text=re.sub(r'Hình (\d+)\.',lambda m:'Hình '+str(int(m[1])-(int(m[1])>9))+'.',e.text).replace('ERD Booking – giữ ghế','ERD Booking')
for j in [184,457,458]:
 p=ps[j]._p;p.getparent().remove(p)
doc.part.drop_rel('rId55')
#'Đường nối biểu thị khóa ngoại. Các cột cùng mang nhãn PK tạo thành khóa chính ghép.'
def space(p,n=0):
 pf=p.paragraph_format;pf.space_before=Pt(n);pf.space_after=Pt(2);pf.line_spacing=1.0
for n in [448,452,456,459,463,467,471]:
 q=ps[n];space(q);q.paragraph_format.line_spacing=Pt(12.5)
 for run in q.runs:run.font.size=Pt(11)
ps[456].paragraph_format.keep_with_next=True
space(ps[443]);space(ps[444]);ps[444].runs[0].font.size=Pt(11)
ps[444].paragraph_format.first_line_indent=Pt(0)
for i,j in enumerate([446,450,454,461,465,469]):
 head,p,cap=ps[j-1:j+2]
 space(head,5);space(p);space(cap,2)
 head.paragraph_format.page_break_before=i in (2,4)
 head.paragraph_format.keep_with_next=True
 cap.paragraph_format.keep_with_next=True
 cap.paragraph_format.keep_together=True
 pic=Path(f'outputs/full{i+1}.png')
 doc.part.related_parts[p._p.xpath('.//a:blip/@r:embed')[0]]._blob=pic.read_bytes()
 w,h=Image.open(pic).size;width=Cm(15.55)
 for e in p._p.xpath('.//wp:extent|.//a:xfrm/a:ext'):
  e.set('cx',str(width));e.set('cy',str(round(width*h/w)))
 p._p.xpath('.//wp:docPr')[0].set('descr',pages[i][1])
doc.save('outputs/full.docx')
