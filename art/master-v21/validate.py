import bpy,bmesh,json,struct
from mathutils import Vector
from pathlib import Path
import numpy as np
from collections import Counter
import os
os.chdir(Path(__file__).parent)
data=Path('Master-V21.glb').read_bytes()
mg,v,n,l,tag=struct.unpack_from('<4s4I',data)
assert mg==b'glTF' and n==len(data) and v==2
g=json.loads(data[20:20+l])
P=[p for m in g['meshes'] for p in m['primitives']]
triangles=sum(g['accessors'][p['indices']]['count']//3 for p in P)
assert not g.get('skins') and not g.get('animations')
assert all('uri' not in im for im in g['images'])
assert all('TEXCOORD_0' in p['attributes'] and 'NORMAL' in p['attributes'] for p in P)
visible=[o for o in bpy.context.scene.objects if o.type=='MESH' and not o.hide_render]
points=np.array([v.co[:] for o in visible for v in o.data.vertices])
assert np.isfinite(points).all()
assert abs(np.ptp(points[:,2])-1.77)<.001
res={'height_m':round(float(np.ptp(points[:,2])),4),'vertices_blender':len(points),'triangles':triangles,'glb_bytes':n,'meshes':len(g['meshes']),'primitives':len(P),'exported_materials':len(g['materials']),'textures':len(g['images']),'components':{}}
for o in sorted(visible,key=lambda o:o.name):
 bm=bmesh.new();bm.from_mesh(o.data)
 nb=sum(not e.is_manifold for e in bm.edges)
 if o.name.startswith(('01 ','15 ')):assert nb==0,(o.name,nb)
 res['components'][o.name]={'quads':sum(len(f.verts)==4 for f in bm.faces),'other_faces':sum(len(f.verts)!=4 for f in bm.faces),'nonmanifold_edges_including_open_borders':nb}
 bm.free()
Path('checks.json').write_text(json.dumps(res,ensure_ascii=False,indent=2))
