import bpy,json,numpy as np,math
exec(bpy.data.texts['stp_standard.py'].as_string())
D=json.loads(bpy.data.texts['STP • Clips.json'].as_string())['clips']
assert len(D)==55
assert sig(bpy.data.actions[FEINT])==bpy.context.scene['STP_reference']
boots=[o for o in bpy.context.scene.objects if o.name.startswith('26')]
r=rig();P=r.pose.bones
stats={}
for c in D:
 a=bpy.data.actions[c['name']]
 assert sig(a)==c['hash']
 if not a.name.startswith('LOC • '):continue
 select(a)
 vals=[]
 for i in range(2*int(a.frame_range[1])-1):
  bpy.context.scene.frame_set(1+i//2,subframe=i%2/2)
  dg=bpy.context.evaluated_depsgraph_get()
  axis=(P['Hips'].matrix@P['Hips'].bone.matrix_local.inverted()).to_3x3().col[0].copy()
  axis.z=0;axis.normalize()
  row=[(P[b+'.L'].head-P[b+'.R'].head).dot(axis) for b in ['Foot','Shin']]+[(P['Hand.'+u].head-P['Chest'].head).dot(axis)*d for u,d in [('L',1),('R',-1)]]
  for o in boots:
   m=o.evaluated_get(dg).data
   v=np.empty(len(m.vertices)*3,'f');m.vertices.foreach_get('co',v)
   row.append(v[2::3].min())
  vals.append(row)
 stat=np.min(vals,axis=0)
 stats[c['name']]=stat.tolist()
 assert min(stat[:4])>0 and min(stat[4:])>-.002,(a.name,stat)
 if a.name.startswith('LOC • Coupe'):
  assert abs(abs(c['yaw_delta_deg'])-int(a.name.split()[-2]))<.1
print('stat',len(stats),np.min(list(stats.values()),axis=0))
