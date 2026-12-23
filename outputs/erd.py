from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import docx,re,glob,shutil
from docx.shared import Cm,Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
from functools import lru_cache
S=3
ink='#112c43'; line='#506986'; bg='#f6f9fc'
@lru_cache(None)
def font(name,size):return ImageFont.truetype('C:/Windows/Fonts/'+name+'.ttf',size*S)
def txt(x,y,s,size=23,name='consola',color=ink,limit=1000,anchor='lm'):
 while font(name,size).getlength(s)>limit*S:size-=1
 assert size>=15,(s,size)
 g.text((x*S,y*S),s,font=font(name,size),fill=color,anchor=anchor)
def rect(x,y,w,h,c,edge=None,r=0):
 g.rounded_rectangle((x*S,y*S,(x+w)*S,(y+h)*S),radius=r*S,fill=c,outline=edge,width=4)
def path(*ps):
 g.line([(x*S,y*S) for x,y in ps],fill=line,width=6,joint='curve')
def oval(x,y,w,h,c=bg):
 g.ellipse(((x-w)*S,(y-h)*S,(x+w)*S,(y+h)*S),fill=c,outline=line,width=5)
def end(x,y,a,b,k):
 def pt(u,v=0):return x+a*u-b*v,y+b*u+a*v
 def bar(u):path(pt(u,-9),pt(u,9))
 if k=='m':path(pt(0,-10),pt(19),pt(0,10))
 else:bar(9)
 if k=='1':bar(19)
 else:oval(*pt(26),6,6)
def edge(p,q,k='1m',*mid):
 pts=[p,*mid,q]
 for (x,y),(u,v) in zip(pts,pts[1:]):assert (x==u)!=(y==v),(p,q)
 path(*pts)
 for (x,y),(u,v),c in [(p,pts[1],k[0]),(q,pts[-2],k[1])]:
  l=abs(x-u)+abs(y-v)
  assert l>=37
  end(x,y,(u-x)/l,(v-y)/l,c)
colors={'P':('#ffefbd','#805600','PK'),'F':('#e1ebff','#204aa9','FK'),'U':('#d5f6e9','#086345','UQ')}
def badge(x,y,k):
 c,t,s=colors[k];rect(x,y-13,39,26,c,r=4);txt(x+19,y,s,16,'arialbd',t,anchor='mm')
pages=[]
def start(db,title,note,H=1150):
 global im,g,boxes
 pages.append((title,note));boxes={}
 im=Image.new('RGB',(1080*S,(H+1)*S),'white');g=ImageDraw.Draw(im)
 rect(3,3,1074,H-6,bg,r=19)
 for y in [3,H-3]:
  for x in range(18,1050,21):path((x,y),(x+12,y))
 for x in [3,1077]:
  for y in range(18,H-18,21):path((x,y),(x,y+12))
 oval(54,60,18,7);rect(36,39,36,21,bg);path((36,37),(36,60));path((72,37),(72,60));g.arc((36*S,40*S,72*S,55*S),0,180,line,5);oval(54,36,18,7)
 txt(89,48,db,32,'arialbd')
 txt(1045,48,'POSTGRESQL     /     ERD  %02d'%len(pages),21,'arialbd',line,anchor='rm')
def finish(rel=True):
 h=im.height//S-1
 y=h-(115 if rel else 62)
 path((32,y-39),(1048,y-39))
 for x,k,s in [(40,'P','Khóa chính'),(375,'F','Khóa ngoại'),(723,'U','Duy nhất')]:
  badge(x,y,k);txt(x+51,y,s,23,'arial')
 if rel:
  for x,k,s in [(42,'1','Đúng một'),(377,'o','Không hoặc một'),(725,'m','Không hoặc nhiều')]:
   path((x+(0 if k=="m" else 9),y+55),(x+65,y+55));end(x,y+55,1,0,k);txt(x+79,y+55,s,23,'arial')
 im.save('outputs/erd%d.png'%len(pages))
def T(c,y,name,fields,w=292):
 x=[38,394,750][c] if w==292 else c
 rows=fields.split();h=46+36*len(rows)
 assert y+h<im.height/S-90
 for a,b,u,v in boxes.values():assert x>=a+u or x+w<=a or y>=b+v or y+h<=b
 boxes[name]=(x,y,w,h)
 rect(x,y,w,h,'white',line);rect(x,y,w,45,ink)
 txt(x+11,y+23,name,24 if w==292 else 27,'consolab','white',w-21)
 for i,f in enumerate(rows):
  k,_,s=f.rpartition(':');cy=y+63+i*36
  if i%2:rect(x+2,cy-18,w-4,35,bg)
  for j,t in enumerate(k):badge(x+7+41*j,cy,t)
  off=10+41*max(1,len(k))
  txt(x+off,cy,s,23 if w==292 else 26,'consola',ink,w-off-6)
 return lambda side,i=0: (x+(w if side=='r' else 0),y+63+i*36) if side in 'lr' else (x+w//2+i,y+(h if side=='b' else 0))

start('identity','Tài khoản và phân quyền','Mỗi cặp vai trò và quyền chỉ xuất hiện một lần trong role_permissions. Một phiên có thể tham chiếu đến phiên thay thế qua replaced_by_session_id.',1240)
r=T(1,100,'roles','P:id U:code scope description')
rp=T(2,100,'role_permissions','PF:role_id PF:permission_id')
p=T(2,308,'permissions','P:id U:code scope resource action')
ur=T(1,368,'user_roles','P:id F:role_id F:user_id active')
u=T(1,638,'users','P:id full_name email phone status')
m=T(0,638,'organization_memberships','P:id F:user_id organization_id_external status')
a=T(2,638,'auth_challenges','P:id F:user_id challenge_type U:token_hash status')
s=T(0,270,'refresh_sessions','P:id F:user_id U:token_hash expires_at F:replaced_by_session_id')
au=T(0,100,'security_audits','P:id action result')
pr=T(1,930,'customer_preferences','PF:user_id preferences')
edge(r('r'),rp('l'));edge(p('t'),rp('b'));edge(r('b'),ur('t'));edge(u('t'),ur('b'))
edge(u('l',1),m('r',1));edge(u('r',1),a('l',1),'om');edge(u('b'),pr('t'),'1o')
edge(u('t',-101),s('b',82),'1m',(439,593),(266,593))
edge(s('b',-68),s('b',12),'om',(116,551),(196,551))
finish()


start('transport','Nhà xe, tuyến và chuyến xe','Mỗi tuyến và mỗi chuyến đều có hai khóa ngoại đến stops. Hai đường nối lần lượt biểu diễn điểm đi và điểm đến. Một điểm dừng có thể không thuộc nhà xe nào.',1340)
o=T(1,95,'organizations','P:id U:code name status')
b=T(0,95,'buses','P:id F:organization_id plate_number seat_count')
d=T(2,95,'driver_profiles','P:id F:organization_id employee_code status')
se=T(0,408,'seats','P:id F:bus_id code seat_type active')
a=T(2,408,'driver_assignments','P:id F:trip_id F:driver_profile_id assignment_role active')
t=T(1,408,'trips','P:id F:organization_id F:bus_id F:route_id F:origin_stop_id F:destination_stop_id departure_at')
s=T(0,876,'stops','P:id F:organization_id name code')
r=T(1,876,'routes','P:id F:organization_id F:origin_stop_id F:destination_stop_id code')
rs=T(2,876,'route_stops','P:id F:route_id F:stop_id sequence_no stop_role')
edge(o('l',1),b('r',1));edge(o('r',1),d('l',1));edge(b('b',-70),se('t',-70));edge(d('b'),a('t'));edge(t('r',1),a('l',1))
edge(o('b'),t('t'));edge(b('b',64),t('t',-84),'1m',(248,364),(456,364))
edge(o('b',-106),s('t',-102),'om',(434,329),(350,329),(350,782),(82,782))
rect(341,356,18,16,bg);path((340,364),(360,364))
edge(o('b',100),r('t',105),'1m',(640,325),(717,325),(717,804),(645,804))
edge(r('t',28),t('b',28))
for i in range(2):
 edge(s('r',i+2),r('l',i+2))
 edge(s('t',100-i*80),t('b',-110+i*60),'1m',(284-i*80,810+i*26),(430+i*60,810+i*26))
edge(r('r',1),rs('l',1));edge(s('b'),rs('b'),'1m',(184,1150),(896,1150))
finish()
start('booking','Giữ ghế và tồn chỗ','Khóa chính ghép của seat_hold_items ngăn một ghế lặp lại trong cùng lượt giữ. active_hold_id và active_booking_item_id chỉ tham chiếu đến lượt giữ hoặc mục đặt đang có hiệu lực.',1130)
ss=T(36,101,'trip_snapshots','P:trip_id route_id_external bus_id_external departure_at status',441)
h=T(603,101,'seat_holds','P:id F:trip_id U:hold_token_hash status expires_at',441)
ts=T(36,454,'trip_seats','P:id F:trip_id seat_code status F:active_hold_id F:active_booking_item_id',441)
hi=T(603,454,'seat_hold_items','PF:seat_hold_id PF:trip_seat_id seat_code unit_price',441)
bi=T(36,811,'booking_items','P:id F:trip_seat_id seat_code',441)
edge(ss('r',1),h('l',1));edge(ss('b'),ts('t'));edge(h('b'),hi('t'));edge(ts('r',1),hi('l',1))
edge(h('b',-137),ts('t',135),'om',(686,390),(391,390))
edge(ts('b',-100),bi('t',-100));edge(bi('t',100),ts('b',100),'om')
txt(604,799,'Tham chiếu trên ghế',25,'arialbd')
for i,s in enumerate(['HELD     active_hold_id','BOOKED   active_booking_item_id']):txt(604,856+i*46,s,23,'consola',ink,438)
finish()
start('booking','Đơn đặt chỗ và phát hành vé','Một lượt giữ tạo tối đa một đơn. Mỗi mục đặt có tối đa một hành khách và một vé. Sau khi hủy, ghế có thể được bán lại mà vẫn giữ lịch sử đặt trước đó.',1230)
h=T(0,100,'seat_holds','P:id status expires_at')
ss=T(2,100,'trip_snapshots','P:trip_id departure_at status')
b=T(1,100,'bookings','P:id FU:seat_hold_id F:trip_id U:booking_code contact_name')
cp=T(0,425,'cancellation_previews','P:id F:booking_id fee_amount refund_amount')
bi=T(1,425,'booking_items','P:id F:booking_id F:trip_seat_id seat_code line_total')
ts=T(2,425,'trip_seats','P:id seat_code status')
p=T(2,770,'passengers','P:id FU:booking_item_id full_name phone')
t=T(1,770,'tickets','P:id F:booking_id FU:booking_item_id U:public_code U:qr_token_hash status')
co=T(0,770,'coupons','P:code percent cap expires_at')
edge(h('r',1),b('l',1),'1o');edge(ss('l',2),b('r',2));edge(b('b'),bi('t'));edge(ts('l',2),bi('r',2));edge(bi('b'),t('t'),'1o')
edge(b('l',4),cp('t'),'1m',(184,307))
edge(b('b',-98),t('l',1),'1m',(442,374),(352,374),(352,869))
edge(bi('b',88),p('t'),'1o',(628,710),(896,710))
finish()
start('payment','Thanh toán và đối soát','Một khoản thanh toán có thể có nhiều lần thử và nhiều khoản hoàn. Biên nhận đối soát dùng settlement_id làm cả khóa chính và khóa ngoại nên mỗi bản quyết toán có tối đa một biên nhận.',1250)
p=T(1,106,'payments','P:id booking_id_external U:logical_reference provider amount status')
a=T(0,106,'payment_attempts','P:id F:payment_id attempt_no provider status')
r=T(2,106,'refunds','P:id F:payment_id refund_reference amount status')
l=T(0,500,'ledger_entries','P:id F:settlement_id F:payment_id entry_type amount')
s=T(1,500,'booking_settlements','P:id F:payment_id U:booking_id_external gross_amount operator_net')
w=T(2,500,'webhook_receipts','P:id F:payment_id provider external_event_id status')
c=T(2,855,'reconciliation_cases','P:id F:payment_id discrepancy_type status severity')
o=T(0,855,'operator_payouts','P:id organization_id_external period_start period_end payable_amount')
rc=T(1,855,'operator_settlement_receipts','PF:settlement_id reference amount confirmed_at')
edge(p('l',1),a('r',1));edge(p('r',1),r('l',1));edge(p('b'),s('t'),'om');edge(s('l',1),l('r',1));edge(s('b'),rc('t'),'1o')
edge(p('b',-96),l('t'),'om',(444,434),(184,434))
edge(p('b',108),w('t'),'om',(648,423),(896,423))
edge(p('b',66),c('t'),'om',(606,462),(716,462),(716,797),(896,797))
finish()
start('notification','Thông báo và lịch sử gửi','Một thông báo có thể chưa được gửi hoặc đã được gửi nhiều lần. Mẫu thông báo được chọn theo nghiệp vụ. Cơ sở dữ liệu không khai báo khóa ngoại từ notifications đến templates.',1010)
n=T(36,100,'notifications','P:id user_id_external source_message_id notification_type title created_at read_at expires_at',442)
a=T(602,100,'delivery_attempts','P:id F:notification_id channel attempt_no provider_message_id status next_attempt_at completed_at',442)
edge(n('r',1),a('l',1))
T(36,530,'templates','P:id code channel locale version active',442)
T(602,530,'customer_requests','P:id customer_id kind U:reference payload created_at',442)
finish()
start('reporting','Dữ liệu tổng hợp và tiến độ xử lý','Reporting nhận dữ liệu từ các dịch vụ qua sự kiện. Các bảng dưới đây không có khóa ngoại. Khóa chính của revenue_projections gồm mã nhà xe, ngày và loại tiền.',1110)
T(36,99,'booking_projections','P:booking_id U:booking_code organization_id_external trip_id_external status departure_at',480)
T(564,99,'occupancy_projections','P:trip_id organization_id_external capacity available_count held_count status',480)
T(36,405,'revenue_projections','P:organization_id_external P:period_date P:currency gross_revenue refund_amount net_revenue',480)
T(564,405,'revenue_movements','P:movement_key payment_id organization_id_external kind effective_at amount',480)
T(36,711,'revenue_payment_booking','P:organization_id_external P:payment_id booking_id',480)
T(564,711,'projection_checkpoints','P:projection_name consumer_name last_message_id last_processed_at status',480)
finish(False)
doc=docx.Document('Bao-cao-PBL6_Cai-tien-UseCase.docx')
ps=doc.paragraphs
for p in ps:
 for el in p._p.xpath('.//w:t'):
  if el.text and 'Sơ đồ lớp' in el.text:
   el.text=el.text.replace('Sơ đồ lớp','ERD' if 'Hình ' in el.text else 'Sơ đồ thực thể – liên kết (ERD)').replace('nhóm 1','giữ ghế').replace('nhóm 2','đặt chỗ và phát hành vé')
ps[444].text='Các sơ đồ trình bày những bảng và cột chính của từng dịch vụ. Đường nối biểu thị khóa ngoại trong cùng cơ sở dữ liệu. Các cột cùng mang nhãn PK trong một bảng tạo thành khóa chính ghép.'
ps[443].paragraph_format.page_break_before=True
for i,j in enumerate([446,449,452,454,457,460,463]):
 title,note=pages[i]
 p=ps[j];pf=p.paragraph_format
 pf.line_spacing=1.0;pf.space_before=Pt(2);pf.space_after=Pt(3);pf.first_line_indent=Pt(0)
 if i:ps[j if i==3 else j-1].paragraph_format.page_break_before=True
 pic=Path(f'outputs/erd{i+1}.png')
 doc.part.related_parts['rId'+str(52+i)]._blob=pic.read_bytes()
 w,h=Image.open(pic).size
 width=Cm(15.95)
 for e in p._p.xpath('.//wp:extent|.//a:xfrm/a:ext'):
  e.set('cx',str(width));e.set('cy',str(round(width*h/w)))
 p._p.xpath('.//wp:docPr')[0].set('descr',title+'. '+note)
 cap=ps[j+1];cap.paragraph_format.keep_with_next=True
 q=ps[j+2].insert_paragraph_before(note,style='Normal')
 q.paragraph_format.line_spacing=1.1;q.paragraph_format.space_before=Pt(3);q.paragraph_format.space_after=Pt(3);q.paragraph_format.first_line_indent=Pt(0)
 q.runs[0].font.size=Pt(12)
doc.save('outputs/report.docx')
