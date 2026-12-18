import bpy
from mathutils import Vector
s=bpy.context.scene
r=next(o for o in s.objects if o.type=='ARMATURE')
assert len(r.data.bones)==62
assert len([b for b in r.data.bones if b.use_deform])==43
print('unpacked',[(im.name,im.filepath) for im in bpy.data.images if im.filepath and not im.packed_file][:8])
for side in ['.L','.R']:
 for part in ['Hand','Foot']:
  key='IK_'+part+side
  for t in (0,.5,1.):
   r[key]=t;r.update_tag();bpy.context.view_layer.update()
   error=(r.pose.bones[part+side].head-r.pose.bones[key].head).length
   print(key,t,error)
   assert error<.001
  r[key]=0.;r.update_tag()
# Relative spread about the knee axis on the original band of vertices.
o=next(o for o in s.objects if o.name.startswith('21'))
ids=[v.index for v in o.data.vertices if (o.matrix_world@v.co).x>0 and abs((o.matrix_world@v.co).z-.538)<.009]
for f in [1,16,31]:
 r.animation_data.action=bpy.data.actions['Flexion'];s.frame_set(f)
 b=r.pose.bones['Knee.L']
 obj=o.evaluated_get(bpy.context.evaluated_depsgraph_get())
 samples=[b.matrix.inverted()@obj.matrix_world@obj.data.vertices[i].co for i in ids]
 print('knee',f,len(samples),[round(max(v[a] for v in samples)-min(v[a] for v in samples),4) for a in [0,2]])
