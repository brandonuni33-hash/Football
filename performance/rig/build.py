"""blender -b STP-U15-165-170.blend --python-exit-code 1 -P game/performance/rig/build.py"""
import bpy,json,struct
from pathlib import Path
from mathutils import Vector
from math import pi
s=bpy.context.scene
r=next(o for o in s.objects if o.type=='ARMATURE')
s.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=r
r.select_set(True)
assert len(r.data.bones)==21
r.data.name='STP Master Rig v1'
controls=r.data.collections.new('IK • Goals & poles')
bpy.ops.object.mode_set(mode='EDIT')
bones=r.data.edit_bones
pairs=[]
for side in ['.L','.R']:
 for joint,target,d in [('Shin','Foot',-1),('Forearm','Hand',1)]:
  name=joint+side
  b=bones[name]
  goal='IK_'+target+side
  pole='Pole_'+joint+side
  for key,pos in [(goal,b.tail.copy()),(pole,b.head+Vector((0,d*.36,0)))]:
   c=bones.new(key);c.head=pos;c.tail=pos+Vector((0,0,.07));c.use_deform=False
   controls.assign(c);c.color.palette='THEME04' if d<0 else 'THEME03'
  pairs.append((name,goal,pole))
bpy.ops.object.mode_set(mode='POSE')
for name,goal,pole in pairs:
 b=r.pose.bones[name]
 con=b.constraints.new('IK');con.name='STP • IK / FK';con.target=r;con.subtarget=goal
 con.chain_count=2;con.use_stretch=False;con.pole_target=r;con.pole_subtarget=pole
 a=b.parent.bone
 axis=b.bone.tail_local-a.head_local
 norm=axis.cross(r.data.bones[pole].head_local-a.head_local)
 pole_x=norm.cross(a.tail_local-a.head_local)
 x=a.matrix_local.to_3x3().col[0]
 con.pole_angle=x.angle(pole_x)*(-1 if x.cross(pole_x).dot(a.tail_local-a.head_local)>0 else 1)
 b.ik_stiffness_y=.93;b.ik_stiffness_z=.8
 b.use_ik_limit_x=True;b.ik_min_x=-2.65;b.ik_max_x=2.65
 r[goal]=0.;r.id_properties_ui(goal).update(min=0.,max=1.,description='0 FK • 1 IK')
 drv=con.driver_add('influence').driver
 drv.type='AVERAGE';v=drv.variables.new();v.name='blend';v.targets[0].id=r;v.targets[0].data_path='["'+goal+'"]'
bpy.ops.object.mode_set(mode='OBJECT')
for frame,label in [(1,'Bind A'),(10,'T'),(13,'Run'),(85,'Cut'),(157,'Carry'),(229,'Shoot'),(272,'Impact')]:
 s.timeline_markers.new(label,frame=frame)
for _,g,_ in pairs:
 r[g]=1.;r.update_tag();bpy.context.view_layer.update()
 print('IK residual',g,(r.pose.bones[g].head-r.pose.bones[g[3:]].head).length)
 r[g]=0.;r.update_tag()
s.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(Path('STP-Master-Rig-V1.blend').absolute()),compress=True)
# disposable export copy. FK animation unchanged.
for n,g,p in pairs:r.pose.bones[n].constraints.remove(r.pose.bones[n].constraints[0])
for f in list(r.animation_data.drivers): r.animation_data.drivers.remove(f)
bpy.ops.object.mode_set(mode='EDIT')
for n,g,p in pairs:
 for key in [g,p]:bones.remove(bones[key])
bpy.ops.object.mode_set(mode='OBJECT')
def export(path,anim=False):
 bpy.ops.export_scene.gltf(filepath=str(Path(path).absolute()),export_format='GLB',use_visible=True,export_vertex_color='ACTIVE',export_animations=anim,export_animation_mode='ACTIVE_ACTIONS',export_skins=True,export_yup=True,export_frame_range=True,export_force_sampling=True)
 fn=Path(path);data=fn.read_bytes();end=20+struct.unpack_from('<I',data,12)[0]
 doc=json.loads(data[20:end])
 for mat in doc['materials']:
  if mat['name']=='Duvet':mat.update(alphaMode='MASK',alphaCutoff=.46,doubleSided=True)
 js=json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
 fn.write_bytes(struct.pack('<4s4I',b'glTF',2,len(data)-end+20+len(js),len(js),0x4e4f534a)+js+data[end:])
 print(path,'triangles',sum(doc['accessors'][p['indices']]['count']//3 for m in doc['meshes']for p in m['primitives']))
for o in bpy.context.scene.objects:
 if o.type!='MESH' or o.hide_render:continue
 n=int(o.name[:2])
 if n in [13,29] or 'Nuances' in o.name:o.hide_viewport=True;o.hide_render=True;continue
 ratio={1:.23,3:.066,4:.48,9:.32,15:.22,21:.32,11:.42,16:.54,23:.56,17:.55}.get(n,.38)
 mod=o.modifiers.new('Mobile','DECIMATE');mod.ratio=ratio
 bpy.context.view_layer.objects.active=o
 bpy.ops.object.modifier_move_to_index(modifier=mod.name,index=0)
 bpy.ops.object.modifier_apply(modifier=mod.name)
export('STP-Runtime-V1.glb',True)
