"""STP Studio • Blender 4.3 • lancement explicite depuis l'éditeur de texte."""
import bpy, json, math, hashlib
import numpy as np
from mathutils.bvhtree import BVHTree
FEINT='STP • Feinte droite puis gauche'
DRIBBLE='STP • Conduite serrée'
BALLS={'Frappe':('Témoin frappe • hors export',[(43,'cou-de-pied')]),DRIBBLE:('STP • Ballon témoin uniquement',[(9,'intérieur'),(33,'extérieur')])}
def rig():
 return next(o for o in bpy.context.scene.objects if o.type=='ARMATURE' and o.name=='STP • Terrain')
def actions():
 return [a for a in list(bpy.data.actions) if any('pose.bones[' in f.data_path for f in a.fcurves)]
def sig(a):
 return hashlib.sha256(str([(c.data_path,c.array_index,[(k.co[:],k.handle_left[:],k.handle_right[:],k.interpolation) for k in c.keyframe_points]) for c in a.fcurves]).encode()).hexdigest()
def text(name,body):
 block=bpy.data.texts.get(name) or bpy.data.texts.new(name)
 block.clear();block.write(body)
def show(name):
 sc=bpy.context.scene
 for ob,_ in BALLS.values():
  obj=bpy.data.objects[ob];off=BALLS.get(name,[None])[0]!=ob
  obj.hide_set(off);obj.hide_render=off
def select(a):
 sc=bpy.context.scene;rig().animation_data.action=a
 sc.frame_start,sc.frame_end=map(int,a.frame_range)
 show(a.name);sc.frame_set(sc.frame_start)
def spans(values,start):
 out=[]
 for i,yes in enumerate(values):
  if yes:
   if not i or not values[i-1]:out.append([start+i,start+i])
   out[-1][1]=start+i
 return out
def ball_check(a):
 if a.name not in BALLS:return []
 sc=bpy.context.scene;ob,marks=BALLS[a.name];o=bpy.data.objects[ob]
 shoes=[m for m in sc.objects if m.name.startswith(('24','25','26','27','28','29'))]
 gaps=[]
 for j in range(sc.frame_start*4,sc.frame_end*4+1):
  sc.frame_set(j//4,subframe=j%4/4)
  dg=bpy.context.evaluated_depsgraph_get()
  nearest=min((BVHTree.FromObject(m,dg).find_nearest(m.matrix_world.inverted()@o.matrix_world.translation)[3],m.name) for m in shoes)
  gaps.append((j/4,round(1000*(nearest[0]-.11),3),nearest[1]))
 return [dict(frame=f,foot='R',surface=z,closest_mesh=min((p for p in gaps if abs(p[0]-f)<=1),key=lambda p:p[1])[2],gap_mm=gaps[4*(f-sc.frame_start)][1],before_mm=gaps[4*(f-sc.frame_start)-1][1],after_mm=gaps[4*(f-sc.frame_start)+1][1],min_clip_mm=min(p[1] for p in gaps)) for f,z in marks]
def record(a):
 select(a);sc=bpy.context.scene;P=rig().pose.bones
 name=a.name;fps=sc.render.fps/sc.render.fps_base
 start,end=sc.frame_start,sc.frame_end
 boots={u:next(o for o in sc.objects if o.name.startswith('26') and o.name.endswith(s)) for u,s in [('L','G'),('R','D')]}
 contacts=[];hips=[];yaw=[];angles=[];poses=[];motion=[];old={};spin={};slip={'L':0.,'R':0.};last={}
 for i in range(start,end+1):
  sc.frame_set(i);dg=bpy.context.evaluated_depsgraph_get()
  hip=P['Hips'].head.copy();hips.append(list(hip))
  def heading(k):
   b=P[k];q=b.matrix@b.bone.matrix_local.inverted()
   return math.atan2(q[0][1]*-1,q[1][1])
  yaw.append(heading('Hips'));foot=[];sides=[]
  for u,o in boots.items():
   m=o.evaluated_get(dg).data
   v=np.empty(len(m.vertices)*3,'f');m.vertices.foreach_get('co',v)
   vertices=v.reshape(-1,3)@np.array(o.matrix_world)[:3,:3].T+np.array(o.matrix_world)[:3,3]
   z=vertices[:,2];ground=z<=.003
   foot.append(float(z.min()))
   if ground.any():sides.append(u)
   if u in last:
    prev,mask=last[u];both=mask&ground
    if both.any():slip[u]=max(slip[u],float(np.linalg.norm((vertices-prev)[both,:2],axis=1).max()))
   last[u]=(vertices,ground)
  contacts.append(foot)
  angles.append([math.degrees(P[b+'.'+u].vector.angle(P[c+'.'+u].vector)) for b,c in [('Thigh','Shin'),('UpperArm','Forearm')] for u in 'LR'])
  for b in P:
   if not b.bone.use_deform:continue
   q=b.matrix_basis.to_quaternion()
   if b.name in old:spin[b.name]=max(spin.get(b.name,0),math.degrees(2*math.acos(min(1,abs(q.dot(old[b.name]))))))
   old[b.name]=q
  motion.append([i,round(hip.z,4),round(math.degrees(yaw[-1]),2),round(math.degrees(heading('Chest')),2),*[round(1000*x,2) for x in foot]])
  if i in (start,end):
   poses.append(dict(frame=i,ground=sides,root_m=list(hip),heading_deg=round(math.degrees(yaw[-1]),2),relative_m={b.name:[round(x,4) for x in b.head-hip] for b in P if b.bone.use_deform},local_wxyz={k:[round(x,6) for x in v] for k,v in old.items()}))
 z=np.array(contacts);ang=np.array(angles)
 candidates=spans((z<=.003).any(axis=1),start)
 events=ball_check(a)
 support={u:spans(z[:,k]<=.003,start) for k,u in enumerate('LR')}
 sole={u:spans((z[:,k]<=.003)&(z[:,1-k]>.003),start) for k,u in enumerate('LR')}
 active='R' if events or name==FEINT else 'alterné ou bilatéral'
 locks={'Frappe':[(22,53)],DRIBBLE:[(6,12),(30,36)],FEINT:[(4,22)]}.get(name,[])
 windows=spans([any(l<=i<=h for l,h in candidates) and not any(l<=i<=h for l,h in locks) and (i<=start+2 or i>=end-2 or (z[i-start]<=.003).all()) for i in range(start,end+1)],start)
 return dict(name=name,hash=sig(a),duration_s=round((end-start)/fps,5),fps=fps,active_foot=active,support_at_ball='L' if events else None,ground=support,single_support=sole,events=events,entry=poses[0],exit=poses[-1],delta_m=np.round(np.subtract(hips[-1],hips[0]),5).tolist(),yaw_delta_deg=round(math.degrees(np.unwrap(yaw)[-1]-np.unwrap(yaw)[0]),2),interrupt_candidates=windows,locked=locks,min_mm=round(z.min()*1000,3),max_ground_travel_mm_frame={k:round(v*1000,3) for k,v in slip.items()},flex_deg={k:[round(float(v.min()),1),round(float(v.max()),1)] for k,v in zip(['kneeL','kneeR','elbowL','elbowR'],ang.T)},max_local_step_deg=round(max(spin.values()),2),bone_max=max(spin,key=spin.get),samples=motion,review='référence protégée' if name==FEINT else 'revue humaine requise')
def audit():
 sc=bpy.context.scene;r=rig();original=r.animation_data.action;state=sc.frame_start,sc.frame_end,sc.frame_current,sc.frame_subframe
 vis=[(bpy.data.objects[k],bpy.data.objects[k].hide_get(),bpy.data.objects[k].hide_render) for k,_ in BALLS.values()]
 try:
  clips=[record(a) for a in actions()]
 finally:
  r.animation_data.action=original;sc.frame_start,sc.frame_end=state[:2];sc.frame_set(state[2],subframe=state[3])
  for ob,h,v in vis:ob.hide_set(h);ob.hide_render=v
 for c in clips:
  n=c["name"]
  c["active_foot"]={"Equilibre":"R","Deroule":"L"}.get(n,c["active_foot"])
  c["support_sequence"]={"L":"gauche","R":"droite","estimate":"single_support puis double appui à confirmer"}
  c["support_cues"]={FEINT:[["L",1,10],["R",11,20],["L",21,33]],"Frappe":[["L",22,53]],DRIBBLE:[["L",2,12],["R",14,23],["L",26,36],["R",38,47]]}.get(n,[])
  c["flags"]=[]
  if c["min_mm"] < -2 or any(e["min_clip_mm"] < -1 or e["gap_mm"]>3 for e in c["events"]):
   c["review"]="hors sélection"
   c["flags"].append("sol ou ballon")
   c["interrupt_candidates"]=[]
  if max(c["max_ground_travel_mm_frame"].values())>5:c["flags"].append("déplacement au sol à revoir")
  if c["max_local_step_deg"]>30:c["flags"].append("variation rapide")
  if c["flags"] and c["review"]=="revue humaine requise":c["review"]="contrôle ciblé"
 for c in clips:
  options=[]
  for d in clips:
   if 'hors sélection' in (c['review'],d['review']):continue
   end=c['exit'];start=d['entry']
   if not set(end['ground'])&set(start['ground']):continue
   def align(p):
    t=math.radians(p['heading_deg']);x,y=math.cos(t),math.sin(t)
    return np.array([p['relative_m'][k] for k in ['Foot.L','Foot.R','Hand.L','Hand.R','Shin.L','Shin.R','Head']])@np.array([[x,-y,0],[y,x,0],[0,0,1]])
   distance=float(np.sqrt(np.mean(np.sum((align(end)-align(start))**2,axis=1))))
   height=abs(end['root_m'][2]-start['root_m'][2])
   if distance<=.16 and height<=.06 and c!=d:options.append((round(distance,4),d['name']))
  c['candidate_links']=sorted(options)[:4]
 report=dict(version=1,axis='Blender Z up / -Y forward',samples=['frame','pelvis_m','pelvis_deg','chest_deg','left_mm','right_mm'],clips=clips)
 text('STP • Clips.json',json.dumps(report,ensure_ascii=False,indent=1))
 return report

class STP_OT_Select(bpy.types.Operator):
 bl_idname="stp.inspect_clip"
 bl_label="Inspecter le mouvement"
 clip:bpy.props.StringProperty()
 def execute(self,ctx):
  select(bpy.data.actions[self.clip])
  return {'FINISHED'}

class STP_OT_Speed(bpy.types.Operator):
 bl_idname="stp.review_speed"
 bl_label="Vitesse de revue"
 slow:bpy.props.BoolProperty()
 def execute(self,ctx):
  ctx.scene.render.fps_base=2 if self.slow else 1
  return {'FINISHED'}

class STP_OT_Audit(bpy.types.Operator):
 bl_idname="stp.refresh_audit"
 bl_label="Recalculer les fiches"
 def execute(self,ctx):
  if ctx.scene.render.fps_base!=1 or ctx.scene.render.fps!=30:
   self.report({'ERROR'},'Revenir à 30 i/s avant le calcul')
   return {'CANCELLED'}
  if sig(bpy.data.actions[FEINT])!=ctx.scene['STP_reference']:
   self.report({'ERROR'},'Feinte modifiée. Reprendre la version stable.')
   return {'CANCELLED'}
  audit();return {'FINISHED'}

class STP_PT_QA(bpy.types.Panel):
 bl_space_type='VIEW_3D'
 bl_region_type='UI'
 bl_category='STP'
 bl_label='STP • Contrôle des mouvements'
 def draw(self,ctx):
  layout=self.layout
  row=layout.row(align=True)
  for title,slow in [('1×',False),('0,5×',True)]:
   row.operator('stp.review_speed',text=title).slow=slow
  layout.operator('stp.refresh_audit')
  a=rig().animation_data.action
  if a:
   layout.label(text=a.name)
   entry=next((x for x in json.loads(bpy.data.texts['STP • Clips.json'].as_string())['clips'] if x['name']==a.name),None)
   if entry:
    box=layout.box();box.label(text=entry['review'])
    box.label(text=f"Durée {entry['duration_s']:.2f} s   /   sol min {entry['min_mm']:.2f} mm")
    for e in entry['events']:box.label(text=f"Image {e['frame']} • {e['surface']} • {e['gap_mm']} mm")
    for side in ['L','R']:
     planted=any(l<=ctx.scene.frame_current<=h for l,h in entry['ground'][side])
     box.label(text=('Gauche' if side=='L' else 'Droit')+(' • au sol' if planted else ' • libre'))
   else:layout.label(text='Fiche à créer')
  for action in actions():
   layout.operator('stp.inspect_clip',text=action.name,depress=action==a).clip=action.name
def register():
 for cls in (STP_OT_Select,STP_OT_Speed,STP_OT_Audit,STP_PT_QA):
  old=getattr(bpy.types,cls.__name__,None)
  if old:bpy.utils.unregister_class(old)
  bpy.utils.register_class(cls)
if __name__=='__main__':register()
