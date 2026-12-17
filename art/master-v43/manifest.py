import os,json,hashlib
a=[]
for name in 'Front.webp Reference.webp Source.png Master-A.glb V42.glb.part00 V42.glb.part01 V42.glb.part02 THREE-LICENSE.txt V43.glb.part00 V43.glb.part01 V43.glb.part02 index.html viewer.js cost.json'.split():
 data=open(name,'rb').read()
 a.append(dict(file=name,sha=hashlib.sha1(data).hexdigest(),size=len(data)))
open('manifest.json','w').write(json.dumps(a))
