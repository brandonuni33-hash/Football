"""Use planes at identical heights in both exported GLBs. Widths include fabric."""
import json,struct
from pathlib import Path
import numpy as np
from PIL import Image
def sections(path):
 raw=Path(path).read_bytes()
 off=20+struct.unpack_from('<I',raw,12)[0]
 g=json.loads(raw[20:off])
 result={}
 for item,ids,h in [('épaules',(16,11),1.37),('poitrine',(11,),1.28),('cou',(1,10),1.49),('biceps',(15,),1.21),('avant-bras',(15,),1.135),('cuisse',(21,),.654),('mollet habillé',(22,),.407)]:
  X=[]
  for n in g['nodes']:
   if 'mesh' not in n or int(n['name'][:2]) not in ids:continue
   assert not any(key in n for key in ('matrix','scale','rotation','translation'))
   for p in g['meshes'][n['mesh']]['primitives']:
    def read(idx):
     a=g['accessors'][idx]
     v=g['bufferViews'][a['bufferView']]
     assert not v.get('byteStride')
     return np.frombuffer(raw,{5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],count=a['count']*(3 if a['type']=='VEC3' else 1),offset=off+8+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,3)
    v=read(p['attributes']['POSITION'])[read(p['indices'])]
    a=v.reshape(-1,3);b=np.roll(v,1,axis=1).reshape(-1,3)
    pos=(a[:,1]<=h)&(b[:,1]>h)
    a=a[pos];b=b[pos]
    X.extend((a+(b-a)*((h-a[:,1])/(b[:,1]-a[:,1]))[:,None])[:,0])
  if 15 in ids or 21 in ids or 22 in ids:X=[x for x in X if x>0]
  result[item]={'y_m':h,'largeur_mm':round(1000*float(np.ptp(X)),1)}
 return result
d={'A01':sections('../master-v1/Master-A.glb'),'V21':sections('Master-V21.glb')}
d['A01_chin_cap_RGB']=list(Image.open('../master-v1/Atlas.png').convert('RGB').getpixel((10,2045)))
Path('sections.json').write_text(json.dumps(d,ensure_ascii=False,indent=2))
print(d)
