import bpy,json,hashlib,struct,math
from pathlib import Path
src=Path('Master-V43.glb')
for ext in ('glb','blend'):
 p=Path('Master-V43.'+ext)
 assert b''.join(f.read_bytes() for f in sorted(Path('.').glob('V43.'+ext+'.part*')))==p.read_bytes()
b=src.read_bytes()
d=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
assert not d.get('animations') and not d.get('skins')
assert all('bufferView' in i and 'uri' not in i for i in d['images'])
assert not [i.name for i in bpy.data.images if i.source=='FILE' and not i.packed_file and i.users]
materials=len(d['materials'])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(src.absolute()))
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
v=[o.matrix_world@p.co for o in meshes for p in o.data.vertices]
assert all(math.isfinite(x) for pt in v for x in pt)
z=[p.z for p in v]
t=sum(len(o.data.polygons) for o in meshes)
assert t==235110 and abs(min(z))<.001 and 1.76<max(z)<1.78
out=dict(triangles=t,materials=materials,images=[i.get('name') for i in d['images']],pieces=len(meshes),min_z=min(z),max_z=max(z),sha256=hashlib.sha256(b).hexdigest())
print(out)
Path('roundtrip.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
