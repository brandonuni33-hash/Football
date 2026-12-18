import json,numpy as np
db=json.load(open('d6.json'))
D={x['name'][6:]:x for x in db['clips'] if x['name'].startswith('LOC • ')}
pairs={'Départ progressif':('Attente','Course'),'Départ explosif':('Attente','Sprint'),'Accélération':('Course','Sprint'),'Freinage':('Sprint','Attente'),'Arrêt course':('Course','Attente'),'Marche vers trot':('Marche','Trot'),'Trot vers course':('Trot','Course'),'Départ marche':('Attente','Marche'),'Arrêt marche':('Marche','Attente'),'Course vers trot':('Course','Trot'),'Trot vers marche':('Trot','Marche')}
def diff(a,b):
 def pose(p):
  t=np.radians(p['heading_deg']);x=np.cos(t);y=np.sin(t)
  v=np.array(list(p['relative_m'].values()))
  v[:,2]+=p['root_m'][2]
  return v@np.array([[x,-y,0],[y,x,0],[0,0,1]])
 return round(1000*np.max(np.linalg.norm(pose(D[a]['exit'])-pose(D[b]['entry']),axis=1)),2)
import bpy,os
exec(bpy.data.texts['stp_standard.py'].as_string())
assert all(sig(bpy.data.actions[c['name']])==c['hash'] for c in json.load(open('data.json'))['clips'])
meta=json.loads(bpy.data.texts['STP • Locomotion.json'].as_string())
for k,v in D.items():
 a,b=pairs.get(k,('Trot','Trot') if k.startswith('Coupe') else (k,k))
 m=meta['LOC • '+k]
 m.update(entry='LOC • '+a,exit='LOC • '+b,entry_mm=diff(a,k),exit_mm=diff(k,b),loop=k==a==b)
 assert max(m['entry_mm'],m['exit_mm'])<1.5
text('STP • Locomotion.json',json.dumps(meta,indent=1,ensure_ascii=False))
text('STP • Bilan 06',open('Bilan-Locomotion-06.md').read())
select(bpy.data.actions['LOC • Départ explosif'])
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('Yanis-Locomotion-06.blend'),compress=True)
