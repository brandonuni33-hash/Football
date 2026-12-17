import json,struct,hashlib
from pathlib import Path
def analyse(path):
 data=Path(path).read_bytes()
 d=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
 assert all('uri' not in s for s in d['images'])
 groups=['Corps','Visage','Cheveux','Tenue','Chaussures']
 result=dict.fromkeys(groups,0);pieces={};prims=0
 for node in d['nodes']:
  if 'mesh' not in node:continue
  name=node['name'];i=int(name[:2])
  group=1 if i<=7 or i==10 else 2 if i in (8,9) else 0 if i in (10,14,15,18,19,20,21,30) else 3 if i<24 else 4
  entries=d['meshes'][node['mesh']]['primitives']
  prims+=len(entries)
  assert all(p.get('mode',4)==4 for p in entries)
  t=sum(d['accessors'][p['indices']]['count']//3 for p in entries)
  result[groups[group]]+=t;pieces[name]=t
 print(path,result,sum(result.values()),prims)
 return dict(total=sum(result.values()),regions=result,pieces=pieces,primitives=prims,materials=len(d['materials']),bytes=len(data),sha256=hashlib.sha256(data).hexdigest())
if __name__=='__main__':
 a=analyse('../master-v1/Master-A.glb')
 if Path('Master-V43.glb').exists():
  Path('cost.json').write_text(json.dumps({'A01':a,'V4.2':analyse('../master-v42/Master-V42.glb'),'V4.3':analyse('Master-V43.glb')},ensure_ascii=False,indent=2))
 else: print(a['pieces'])
