import struct,json,bpy,sys
from pathlib import Path
for name in ['STP-Runtime-V1','STP-Animations-V1']:
 f=Path('assets/'+name+'.glb')
 data=f.read_bytes();doc=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
 assert len(doc['skins'][0]['joints'])==21
 assert len(doc['animations'])==(21 if 'Animations' in name else 1)
 assert all('bufferView' in img for img in doc['images'])
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(f.absolute()))
 arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
 assert len(arm.data.bones)==21
 meshes=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.find_armature()==arm]
 assert len(meshes)==len(doc['meshes'])
 for o in meshes:
  if any(not v.groups for v in o.data.vertices):print("MISSING",o.name,len(o.data.vertices),sum(not v.groups for v in o.data.vertices),o.parent_type,len(o.modifiers))
 verts=[v for o in meshes for v in o.data.vertices]
 errors=[abs(1-sum(g.weight for g in v.groups)) for v in verts]
 print('STP_VALID',name,len(meshes),len(verts),len(bpy.data.actions),max(errors),max(len(v.groups) for v in verts))
 assert max(errors)<.001 and max(len(v.groups) for v in verts)<=4
