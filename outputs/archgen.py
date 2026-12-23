from pathlib import Path
p=Path('outputs/light.py').read_text(encoding='utf8')
p=p.replace('def icon(name,x,y,size):',"""O=Path('outputs/Architecture');O.mkdir(exist_ok=True)
seen=set()
def icon(name,x,y,size):
 assert name not in seen,name
 seen.add(name)""").replace("raw=(O/'icons'", "raw=(Path('outputs/C4Light')/'icons'")
p=p.replace(" if w>900:", """ if idx==2 and name!='RabbitMQ':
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
 if w>900:""")
p=p[:p.index(' xx=x+29')]+""" if idx==2:
  text(x+w/2,y+h*.55,name,32,True,ink,w-30)
 else:
  text(x+w/2,y+h*.48,name,32,True,ink,w-30)
  text(x+w/2,y+h*.74,kind,26,False,dim,w-30)
"""+p[p.index('def person'):]
p=p.replace('exec(s)',"""s=s.replace('begin(2,1940','begin(2,2048').replace("end()\\nbegin(3",'''for x,logo,title,scope in [(41,'react','React / React Native','Web và di động'),(525,'dotnetcore','ASP.NET Core','Gateway và 6 dịch vụ'),(1002,'postgresql','PostgreSQL','6 cơ sở dữ liệu')]:
 icon(logo,x,1951,72)
 text(x+93,1965,title,29,True,ink,370,True)
 text(x+93,2005,scope,26,False,dim,358,True)
end()
begin(3''')
exec(s)
print(sorted(seen))""")
Path('outputs/arch.py').write_text(p,encoding='utf8')
