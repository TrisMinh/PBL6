from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
from functools import lru_cache
from html import escape
import math
O=Path('outputs/C4');O.mkdir(exist_ok=True)
S=2;W=1440
ink='#102E4A';blue='#225895';dim='#486685';border='#708EAF';sky='#EAF3FF';bg='#F7FAFE';white='#FFFFFF';teal='#117768';mint='#E5F6F0';grey='#F1F4F8';gold='#925A12'
@lru_cache(None)
def font(n,b):return ImageFont.truetype('C:/Windows/Fonts/segoeui'+('b' if b else '')+'.ttf',n*S)
def begin(i,H,title):
 global im,g,svg,idx
 idx=i;im=Image.new('RGB',(W*S,H*S),white);g=ImageDraw.Draw(im)
 svg=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-labelledby="title"><title id="title">{title}</title><rect width="100%" height="100%" fill="white"/>']
def end():
 im.save(O/f'C{idx}.png');(O/f'C{idx}.svg').write_text('\n'.join(svg+['</svg>']),encoding='utf8')
def rect(x,y,w,h,fill=white,stroke=None,r=10,sw=2.5):
 g.rounded_rectangle((x*S,y*S,(x+w)*S,(y+h)*S),radius=r*S,fill=fill,outline=stroke,width=int(sw*S))
 svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill or "none"}" stroke="{stroke or "none"}" stroke-width="{sw}"/>')
def text(x,y,t,n=28,b=False,c=ink,limit=1400,left=False):
 while font(n,b).getlength(t)/S>limit:n-=1
 assert n>=21,(n,t)
 g.text((x*S,y*S),t,font=font(n,b),anchor='lm' if left else 'mm',fill=c)
 svg.append(f'<text x="{x}" y="{y+n*.33}" font-family="Segoe UI,Arial,sans-serif" font-size="{n}" font-weight="{700 if b else 400}" fill="{c}" text-anchor="{"start" if left else "middle"}">{escape(t)}</text>')
def oval(x,y,w,h,c,stroke=None):
 g.ellipse(((x-w)*S,(y-h)*S,(x+w)*S,(y+h)*S),fill=c,outline=stroke,width=4)
 svg.append(f'<ellipse cx="{x}" cy="{y}" rx="{w}" ry="{h}" fill="{c or "none"}" stroke="{stroke or "none"}" stroke-width="2"/>')
def line(*points,c=dim,w=3,dash=False):
 for a,b in zip(points,points[1:]):
  x,y=a;X,Y=b;L=math.hypot(X-x,Y-y)
  if not L:continue
  for j in range(0,int(L)+1,19 if dash else int(L)+2):
   u=j/L;v=min(1,(j+11)/L) if dash else 1
   g.line((((1-u)*x+u*X)*S,((1-u)*y+u*Y)*S,((1-v)*x+v*X)*S,((1-v)*y+v*Y)*S),fill=c,width=int(S*w))
 svg.append('<polyline points="'+' '.join(f'{x},{y}' for x,y in points)+f'" stroke="{c}" stroke-width="{w}" fill="none" stroke-dasharray="{"11 8" if dash else "none"}"/>')
def head(p,q,c):
 x,y=p;X,Y=q;L=math.hypot(X-x,Y-y);u=(X-x)/L;v=(Y-y)/L
 pts=[(X,Y),(X-17*u+8*v,Y-17*v-8*u),(X-17*u-8*v,Y-17*v+8*u)]
 g.polygon([(a*S,b*S) for a,b in pts],fill=c)
 svg.append('<polygon points="'+' '.join(f'{a},{b}' for a,b in pts)+f'" fill="{c}"/>')
def link(*pts,c=dim,both=False,dash=False):
 line(*pts,c=c,dash=dash);head(pts[-2],pts[-1],c)
 if both:head(pts[1],pts[0],c)
def boundary(x,y,w,h,title):
 rect(x,y,w,h,bg,r=14)
 line((x,y),(x+w,y),(x+w,y+h),(x,y+h),(x,y),dash=True,c=border,w=2.5)
 x=x+389 if idx==3 else x
 l=font(26,True).getlength(title)/S
 rect(x+22,y-20,l+32,40,white,r=6);text(x+38,y-1,title,26,True,blue,left=True)
def node(x,y,w,h,name,kind,desc='',theme='normal'):
 f,e,t,d={'normal':(sky,'#5987BB',ink,blue),'dark':(ink,ink,white,'#BFDDFB'),'sys':(blue,blue,white,'#D4E9FF'),'ext':(grey,'#8295A9',ink,dim),'msg':(mint,'#4B978B',ink,teal)}[theme]
 rect(x,y,w,h,f,e,12,2.5)
 X=x+w/2;Y=y+h/2
 text(X,Y-(37 if desc else 20),name,33,True,t,w-22)
 text(X,Y+(2 if desc else 21),kind,25,False,d,w-20)
 if desc:text(X,Y+40,desc,27,False,t,w-20)
def label(x,y,t,w=320,c=dim,n=26):text(x,y,t,n,True,c,w)
def db(x,y,w,h,name,kind='PostgreSQL'):
 rect(x,y+17,w,h-34,grey,border,0)
 oval(x+w/2,y+h-17,w/2,17,grey,border)
 rect(x+2.5,y+h-40,w-5,23,grey,r=0)
 oval(x+w/2,y+17,w/2,17,'#E2EAF4',border)
 text(x+w/2,y+h*.48,name,31,True,ink,w-20)
 text(x+w/2,y+h*.75,kind,25,False,dim,w-18)
def person(y,name):
 rect(18,y,322,112,ink,ink,12)
 oval(58,y+40,14,14,'#DBECFF');rect(34,y+59,48,27,'#DBECFF',r=13);rect(32,y+78,52,11,ink,r=0)
 text(98,y+36,name,29,True,white,228,True);text(98,y+76,'[Person]',24,False,'#BFDDFB',220,True)
begin(1,960,'System Context · Online Bus Ticket Platform')
for x,s in [(179,'NGƯỜI SỬ DỤNG'),(710,'HỆ THỐNG'),(1250,'TÍCH HỢP BÊN NGOÀI')]:text(x,31,s,25,True,dim)
rect(558,94,316,793,blue,blue,15)
for i,(name,a,b) in enumerate([('Guest','Tìm chuyến,','tra cứu vé'),('Customer','Đặt vé,','yêu cầu hủy'),('Operator Staff','Quản lý xe,','lịch và đơn'),('Driver','Kiểm vé,','chạy chuyến'),('Administrator','Phân quyền,','đối soát')]):
 y=95+i*170;person(y,name);link((340,y+56),(558,y+56))
 label(449,y+23,a,200);label(449,y+83,b,200)
for i,(name,desc,op,proto) in enumerate([('SePay','Xử lý thanh toán','Tra soát','HTTPS'),('Email Provider','Gửi thư xác minh','Gửi email','SMTP'),('SMS Provider','Gửi mã xác minh','Gửi OTP','HTTPS'),('Power BI','Nhúng báo cáo','Yêu cầu nhúng','HTTPS')]):
 y=94+i*213
 node(1080,y,342,154,name,'[External System]',desc,'ext')
 if i==0:
  link((874,y+55),(1080,y+55));label(977,y+24,'Tra soát',184)
  link((1080,y+112),(874,y+112));label(977,y+83,'Gửi IPN',184)
 else:
  link((874,y+77),(1080,y+77));label(977,y+44,op,190);text(977,y+103,proto,25,False,dim)
rect(639,192,154,84,None,white,12,4)
for x in (639,793):oval(x,234,13,13,blue,white);rect(x-17 if x==639 else x,216,17,36,blue,r=0)
line((746,194),(746,274),c=white,dash=True,w=3)
line((667,224),(722,224),c=white,w=4);line((667,245),(705,245),c=white,w=4)
for y,t in [(330,'Online Bus'),(378,'Ticket Platform')]:text(716,y,t,37,True,white,294)
text(716,439,'[Software System]',28,False,'#E1EEFF')
line((598,490),(834,490),c='#80AEDD',w=2)
for i,t in enumerate(['Đặt vé xe trực tuyến,','vận hành chuyến','và quản lý doanh thu']):text(716,550+43*i,t,28,False,white,294)
end()

begin(2,1940,'Container · Online Bus Ticket Platform')
boundary(13,28,1414,1896,'Online Bus Ticket Platform  /  Software System')
for i,(name,tech) in enumerate([('Customer Web','React'),('Operator Web','React'),('Admin Web','React'),('Mobile App','React Native')]):
 x=42+346*i;node(x,69,316,111,name,tech,theme='normal')
 link((x+158,180),(x+158,260));label(x+242,219,'HTTPS',135)
node(42,260,1354,115,'API Gateway','ASP.NET Core  /  YARP',theme='dark')
line((80,375),(80,1615),c=blue)
line((1360,594),(1360,1773),c=teal,dash=True)
for i,(service,desc,ev,flow) in enumerate([
 ('Identity','Tài khoản và quyền','UserRegistered','out'),
 ('Transport','Xe, tuyến và chuyến','Phát TripPublished  ·  Nhận TripInventoryReady','both'),
 ('Booking','Ghế, đơn và vé','Phát BookingCreated  ·  Nhận PaymentSucceeded','both'),
 ('Payment','Thu tiền và hoàn tiền','Phát PaymentSucceeded  ·  Nhận RefundRequested','both'),
 ('Notification','Thông báo và trạng thái đọc','TicketIssued  /  BookingCancelled','in'),
 ('Reporting','Doanh thu và tỷ lệ lấp đầy','BookingPaid  /  RevenueMovementRecorded','in')]):
 y=418+210*i+(0 if i<2 else 80)
 node(278,y,456,136,service+' Service','ASP.NET Core',desc,'sys' if i==2 else 'normal')
 link((80,y+67),(278,y+67),c=blue);oval(80,y+67,6,6,blue)
 label(176,y+38,'HTTP',145,blue)
 link((734,y+67),(981,y+67));label(856,y+38,'SQL',158)
 db(981,y-3,330,125,service.lower())
 ey=y+176
 if i==1:
  rect(981,y+149,330,51,mint,'#60A999',8)
  text(1146,y+173,'Redis  ·  bộ nhớ đệm',25,True,teal,315)
  link((734,y+110),(858,y+110),(858,y+174),(981,y+174))
  label(917,y+147,'RESP',105)
  ey+=55
 pts=[(655,y+136),(655,ey),(1360,ey)]
 if flow=='in':pts.reverse()
 link(*pts,c=teal,both=flow=='both',dash=True)
 label(1020,ey-23 if i!=1 else ey+21,ev,629,teal,24)
link((1360,1731),(1360,1773),c=teal,both=True)
node(42,1773,1354,119,'RabbitMQ','Trao đổi sự kiện qua AMQP',theme='msg')
end()
begin(3,1480,'Component · Booking Service')
boundary(16,249,1408,1000,'Booking Service  /  ASP.NET Core')
node(75,18,474,132,'API Gateway','[Container · YARP]',theme='dark')
node(870,18,500,132,'RabbitMQ','[Container · AMQP]',theme='msg')
node(75,316,474,145,'BookingEndpoints','API · Minimal API','Kiểm tra yêu cầu và quyền')
node(780,316,475,145,'BookingEventHandlers','Infrastructure · Consumer','Chuyến, thanh toán và hoàn tiền')
link((312,150),(312,316));label(413,285,'HTTP',145)
link((1018,150),(1018,316),c=teal,dash=True)
label(851,197,'Sự kiện đầu vào',295,teal)
node(466,572,521,158,'BookingService','Application · C#','Giữ ghế, tạo đơn, hủy và cấp vé','sys')
link((420,461),(420,517),(565,517),(565,572));label(283,511,'Gọi nghiệp vụ',230)
link((1018,461),(1018,517),(895,517),(895,572));label(1149,511,'Xử lý sự kiện',220,teal)
node(43,592,290,118,'TicketQr','Application · C#')
link((466,651),(333,651));label(399,617,'Tạo, ký QR',119,dim,25)
node(44,856,392,150,'BookingRepository','IBookingRepository','Đọc và ghi dữ liệu')
node(502,856,401,150,'BookingEvents','IBookingEvents','Tạo sự kiện nghiệp vụ')
link((576,730),(576,785),(240,785),(240,856));label(390,755,'Truy cập dữ liệu',266)
link((702,730),(702,856));label(857,795,'Ghi nhận sự kiện',278)
node(502,1073,401,132,'OutboxWriter','Infrastructure · Npgsql')
link((702,1006),(702,1073));label(797,1039,'Ghi sự kiện',157)
node(963,1030,342,175,'OutboxRelay','Infrastructure · AMQP','Chuyển sự kiện đã lưu','msg')
link((1134,1030),(1134,795),(1343,795),(1343,150),c=teal,dash=True)
label(1225,758,'Phát sự kiện',208,teal)
db(106,1320,1184,146,'booking','[Container · PostgreSQL]')
link((240,1006),(240,1324));label(331,1164,'SQL',138)
link((702,1205),(702,1320));label(830,1282,'Ghi outbox',208)
link((1134,1205),(1134,1324));label(1263,1282,'Đọc và đánh dấu',244)
end()
for j in range(1,4):
 a=Image.open(O/f'C{j}.png');a.thumbnail((660,880));a.save(O/f't{j}.png')
