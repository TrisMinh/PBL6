from pathlib import Path
p=Path('outputs/full.py').read_text(encoding='utf-8-sig')
p='\n'.join(l for l in p.splitlines() if not l.startswith('txt(397,'))
p=p.replace('outputs/full','outputs/fitted')
p=p.replace(' assert (y+h)',""" big=w>300
 center=x+w//2
 if big:center=300 if center<540 else 780
 title=23 if big else 21
 body=21 if big else 19
 def measure(s,f,size):return font(f,size).getlength(s)/S
 natural=measure(name,'consolab',title)+26
 for f in rows:
  k,_,s=f.rpartition(':')
  natural=max(natural,measure(s,'consola',body)+33*max(1,len(k))+24)
 w=min(414 if big else 304, max(176,2*int((natural+1)//2)))
 x=center-w//2
 assert (y+h)""").replace('name,21,','name,title,').replace('cy,s,19,','cy,s,body,')
p=p.replace(' return lambda side,i=0:',''' def port(side,i=0):
  if side in 'tb':assert abs(i)<=w//2-10,(name,i,w)
  return''').replace('exec(old[old.index("start(\'identity', ''' return port
old=old.replace("-101","-54").replace("439,593","486,593").replace("-106","-74").replace("434,329","466,329").replace("o('b',100)","o('b',74)").replace("640,325","614,325").replace("-102","-76").replace("82,782","108,782").replace("100-i*80","73-i*62").replace("284-i*80","257-i*62")
exec(old[old.index("start('identity''')
p=p.replace("bi('t',105)","bi('t',79)").replace('289,766','263,766').replace("b('b',-90)","b('b',-80)").replace("806,374","816,374")
Path('outputs/fitted.py').write_text(p,encoding='utf8')
