from pathlib import Path
import cairosvg,io,re
from lxml import etree as et
src=Path('outputs/c4.py').read_text(encoding='utf8')
exec(src[:src.index('def node(')].replace("outputs/C4","outputs/C4Light"))
ink='#102E4E';blue='#254BC2';dim='#183A61';border='#6681A5';sky='#F6F9FF';bg='#FFFFFF';teal='#006D58';mint='#EBFBF4';grey='#F5F8FC'
O=Path('outputs/Architecture');O.mkdir(exist_ok=True)
seen=set()
def icon(name,x,y,size):
 assert name not in seen,name
 seen.add(name)
 if name=='PowerBI':
  for i,(m,col) in enumerate([(1,'#F2C811'),(.73,'#F4A900'),(.47,'#D78300')]):
   rect(x+size*(.1+.26*(2-i)),y+size*(1-m),size*.29,size*m,col,r=size*.055)
  return
 raw=(Path('outputs/C4Light')/'icons'/f'{name}.svg').read_text(encoding='utf8').replace('#61DAFB','#0087B4')
 root=et.fromstring(raw.encode());assert not root.xpath('//*[local-name()="script"]')
 z=round(size*S)
 a=Image.open(io.BytesIO(cairosvg.svg2png(bytestring=raw.encode(),output_width=z,output_height=z))).convert('RGBA')
 im.paste(a,(round(x*S),round(y*S)),a)
 for attr,v in dict(x=x,y=y,width=size,height=size).items():root.set(attr,str(v))
 svg.append(et.tostring(root,encoding='unicode'))
def node(x,y,w,h,name,kind,desc='',theme='normal'):
 palette={'normal':(sky,'#426693'),'sys':('#ECF1FF','#486AEE'),'dark':('#EEF2FF','#5576DC'),'ext':('#F7F9FC','#627DA3'),'msg':(mint,'#23A082')}
 f,e=palette[theme]
 if name=='SePay':f,e='#FFF8E9','#D49A35'
 if name=='Power BI':f,e='#FFFBF0','#D6AB40'
 if name=='SMS Provider':f,e=mint,'#23A082'
 if name=='Email Provider':f,e='#F0F4FF','#6580D8'
 rect(x,y,w,h,f,e,9,2.7)
 logo={'API Gateway':'dotnetcore','RabbitMQ':'rabbitmq','Power BI':'PowerBI','Email Provider':'Mail','SMS Provider':'MessageSquareText','SePay':'CreditCard','BookingEndpoints':'Webhook','BookingEventHandlers':'Radio','TicketQr':'QrCode','BookingService':'csharp','BookingRepository':'DatabaseZap','BookingEvents':'Send','OutboxWriter':'FileOutput','OutboxRelay':'rabbitmq'}.get(name,'react' if 'React' in kind else 'dotnetcore')
 if idx==2 and name!='RabbitMQ':
  if desc:
   text(x+w/2,y+h/2-22,name,34,True,ink,w-26)
   text(x+w/2,y+h/2+23,desc,28,False,dim,w-32)
  else:
   text(x+w/2,y+h/2-21,name,33,True,ink,w-24)
   text(x+w/2,y+h/2+22,kind,26,False,dim,w-26)
  return
 if idx==3:
  if name=='API Gateway':logo='Network'
  if name=='RabbitMQ':
   text(x+w/2,y+h/2-21,name,34,True,ink,w-24)
   text(x+w/2,y+h/2+22,kind,26,False,dim,w-26)
   return
  if name=='OutboxRelay':logo='Layers3'
 if w>900:
  X=x+w/2+46
  icon(logo,X-258,y+(h-72)/2,72)
  text(X,y+h/2-22,name,36,True,ink,355)
  text(X,y+h/2+23,kind,27,False,dim,425)
  return
 sz=58 if w<=350 else 62
 mid=y+h/2
 if idx==3 and desc:
  sz=49
  tw=min(w-sz-48,font(31,True).getlength(name)/S)
  left=x+(w-tw-sz-15)/2
  icon(logo,left,y+11,sz)
  text(left+sz+15,y+36,name,31,True,ink,w-sz-48,True)
  text(x+w/2,mid+6,kind,25,False,blue,w-20)
  text(x+w/2,y+h-28,desc,26,False,ink,w-25)
 elif desc:
  icon(logo,x+18,mid-sz*.5,sz)
  X=x+sz+35;L=w-sz-50
  text(X,mid-37,name,32,True,ink,L,True)
  text(X,mid+2,kind,25,False,dim,L,True)
  text(X,mid+39,desc,26,False,ink,L,True)
 else:
  X=x+sz+34;L=w-sz-46
  icon(logo,x+16,mid-sz/2,sz)
  text(X,mid-20,name,31,True,ink,L,True)
  text(X,mid+21,kind,25,False,dim,L,True)
def label(x,y,t,w=320,c=dim,n=26):text(x,y,t,n,True,c,w)
def db(x,y,w,h,name,kind='PostgreSQL'):
 rect(x,y+15,w,h-30,white,border,0)
 oval(x+w/2,y+h-15,w/2,15,white,border)
 rect(x+2.5,y+h-40,w-5,25,white,r=0)
 oval(x+w/2,y+15,w/2,15,'#EAF1FA',border)
 if idx==2:
  text(x+w/2,y+h*.55,name,32,True,ink,w-30)
 else:
  text(x+w/2,y+h*.48,name,32,True,ink,w-30)
  text(x+w/2,y+h*.74,kind,26,False,dim,w-30)
def person(y,name):
 rect(18,y,322,112,sky,dim,9)
 icon({'Guest':'UserRound','Customer':'UserRoundCheck','Operator Staff':'ContactRound','Driver':'BusFront','Administrator':'ShieldCheck'}[name],35,y+28,54)
 text(106,y+35,name,29,True,ink,220,True);text(106,y+75,'[Person]',24,False,dim,220,True)
s=src[src.index('begin(1,960'):]
s=s.replace('316,793,blue,blue,15',"316,793,'#EEF3FF','#486AEE',12")
s=s[:s.index('rect(639,192')]+"""icon('TicketCheck',637,206,158)
"""+s[s.index('for y,t in [(330'):]
s=s.replace('True,white,294','True,ink,294').replace('False,white,294','False,ink,294').replace("'#E1EEFF'","blue").replace('550+43*i','550+43*i')
s=s.replace("text(1146,y+173,'Redis  ·  bộ nhớ đệm',25,True,teal,315)","icon('redis',1003,y+152,44);text(1176,y+173,'Redis  ·  bộ nhớ đệm',24,True,ink,245)")
s=s.replace("330,51,mint,'#60A999'","330,51,'#FFF5F2','#DE7464'")
s=s.replace("theme='msg')","theme='msg')").replace("'RabbitMQ','Trao đổi sự kiện qua AMQP'","'RabbitMQ','Trao đổi sự kiện qua AMQP'")
s=s.replace('(330,','(390,').replace('(378,','(438,').replace('716,439','716,499').replace('598,490','598,550').replace('834,490','834,550').replace('550+43*i','610+43*i')
s=s.replace('begin(2,1940','begin(2,2048').replace("end()\nbegin(3",'''for x,logo,title,scope in [(41,'react','React / React Native','Web và di động'),(525,'dotnetcore','ASP.NET Core','Gateway và 6 dịch vụ'),(1002,'postgresql','PostgreSQL','6 cơ sở dữ liệu')]:
 icon(logo,x,1951,72)
 text(x+93,1965,title,29,True,ink,370,True)
 text(x+93,2005,scope,26,False,dim,358,True)
end()
begin(3''')
exec(s)
print(sorted(seen))

