"""Blender 4.3: blender -b Yanis-LF1.blend -t 2 -P build.py -- public/anatomy"""
import bpy, json, math, sys, os, hashlib
from collections import Counter
from mathutils import Vector
from math import degrees
out=os.path.abspath(sys.argv[sys.argv.index('--')+1]); os.makedirs(out,exist_ok=True)
scene=bpy.context.scene
rig=bpy.data.objects['STP • Terrain']
rig.animation_data_clear()
scene.frame_set(1)
for p in rig.pose.bones:p.matrix_basis.identity()
bpy.context.view_layer.update()
names=['LOC • Marche','LOC • Course','LOC • Course • LF1','Flexion','Transfert','Micro','STP • Feinte droite puis gauche']
labels=['Marche','Course V6','Course LF1','Flexion','Transfert de poids','Micro-appuis','Feinte droite-gauche']
def meters(o):return {b.name:list(o.matrix_world@b.head_local) for b in o.data.bones if b.use_deform}
def angles(o):
 return {b.name:{'parent':b.parent.name if b.parent else None,'direction':list((b.tail_local-b.head_local).normalized()),'basis':[list(row) for row in b.matrix_local.to_3x3()]} for b in o.data.bones if b.use_deform}
def keep(objects):
 bpy.ops.object.select_all(action='DESELECT')
 for o in objects:o.hide_set(False);o.select_set(True)
 bpy.context.view_layer.objects.active=objects[0]
def export(file,objs,animations=False):
 keep(objs)
 bpy.ops.export_scene.gltf(filepath=os.path.join(out,file),use_selection=True,export_def_bones=True,export_rest_position_armature=True,export_animations=animations,export_animation_mode='NLA_TRACKS',export_force_sampling=True,export_all_influences=False,export_materials='NONE')
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
raw0=meters(rig);axes0=angles(rig)
rawactions=[(bpy.data.actions[n],label) for n,label in zip(names,labels)]
ad=rig.animation_data_create()
clips=[]
for action,label in rawactions:
 tr=ad.nla_tracks.new();tr.name=label
 f0,f1=action.frame_range
 tr.strips.new(label,int(f0),action)
 clips.append(dict(label=label,source=action.name,frames=[f0,f1],seconds=(f1-f0)/scene.render.fps,cycle=label in labels[:3]))
def object_from(name,coll):
 o=rig.copy();o.data=rig.data.copy();o.name=name;o.animation_data_clear();coll.objects.link(o)
 for pb in o.pose.bones:
  for c in list(pb.constraints):pb.constraints.remove(c)
  pb.matrix_basis.identity()
 return o
def newCollection(name):
 c=bpy.data.collections.new(name);scene.collection.children.link(c);return c
ca=newCollection('STP • Mannequin C · pivots LF1')
cd=newCollection('STP • Mannequin D · variante genoux')
current=object_from('Mannequin C',ca);candidate=object_from('Mannequin D',cd)
# Candidate only: shift knee along the hip-ankle chord, preserve off-axis offsets and endpoints.
keep([candidate]);bpy.ops.object.mode_set(mode='EDIT')
eb=candidate.data.edit_bones
# Temporarily disconnect to make movements explicit.
for b in eb:b.use_connect=False
for side in ('L','R'):
 H,K,A=[eb[n+'.'+side].head.copy() for n in ('Thigh','Shin','Foot')]
 axis=(A-H).normalized()
 delta=axis*((A-H).length*.505-(K-H).dot(axis))
 old=K.copy()
 for b in eb:
  if (b.head-old).length<1e-5:b.head+=delta
  if (b.tail-old).length<1e-5:b.tail+=delta
bpy.ops.object.mode_set(mode='OBJECT')
def component(parts,h,t,r):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=12)
 o=bpy.context.object; h=Vector(h);t=Vector(t);d=t-h
 o.location=(h+t)*.5
 o.scale=(r[0],r[1],d.length*.5+r[2])
 o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
 parts.append(o)
def blob(parts,center,rad):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=14,location=center)
 o=bpy.context.object;o.scale=rad;parts.append(o)
def tube(parts,rings):
 # Closed loft: the three rings at each anatomical hinge keep a continuous deformation band.
 verts=[];faces=[];N=20
 for i,(p,w,d) in enumerate(rings):
  v=(rings[min(i+1,len(rings)-1)][0]-rings[max(0,i-1)][0]).normalized()
  x=(Vector((1,0,0))-v*v.x).normalized();y=v.cross(x)
  for j in range(N):
   a=math.tau*j/N;verts.append(p+x*(math.cos(a)*w)+y*(math.sin(a)*d))
 for i in range(len(rings)-1):
  for j in range(N):
   a=i*N+j;b=i*N+(j+1)%N;faces.append((a,b,b+N,a+N))
 faces.extend([tuple(reversed(range(N))),tuple(range((len(rings)-1)*N,len(rings)*N))])
 m=bpy.data.meshes.new('Loft anatomical');m.from_pydata(verts,[],faces);m.update()
 o=bpy.data.objects.new('Loft anatomical',m);bpy.context.collection.objects.link(o);parts.append(o)
def mannequin(o,coll):
 P={b.name:b.head_local.copy() for b in o.data.bones}
 q=[]
 for center,r in [((0,0,.881),(.148,.087,.121)),((0,.012,.984),(.133,.081,.132)),((0,-.004,1.138),(.163,.090,.177)),((0,.012,1.247),(.180,.079,.102)),((0,0,1.401),(.052,.049,.103)),((0,-.006,1.534),(.077,.085,.113)),((0,-.030,1.481),(.061,.069,.055))]:
  blob(q,center,r)
 for side in ('L','R'):
  x=1 if side=='L' else -1
  def p(n):return P[n+'.'+side]
  def seg(n1,n2,r,a=.06,b=.95):
   s,e=p(n1),p(n2);component(q,s.lerp(e,a),s.lerp(e,b),r)
  h,k,ank=p('Thigh'),p('Shin'),p('Foot')
  tube(q,[(h+Vector((0,0,.048)),.052,.049),(h,.070,.067),(h.lerp(k,.23),.075,.067),(h.lerp(k,.55),.060,.057),
   (h.lerp(k,.83),.049,.045),(k,.044,.042),(k.lerp(ank,.13),.041,.039),
   (k.lerp(ank,.34)+Vector((0,.011,0)),.049,.046),(k.lerp(ank,.58)+Vector((0,.008,0)),.038,.036),(k.lerp(ank,.83),.026,.028),(ank,.032,.030),(ank+Vector((0,0,-.050)),.026,.029)])
  sh,el,ha=p('UpperArm'),p('Forearm'),p('Hand')
  tube(q,[(sh+Vector((-x*.032,0,.028)),.046,.044),(sh,.051,.047),
   (sh.lerp(el,.27),.044,.040),(sh.lerp(el,.60),.039,.036),(el,.030,.028),
   (el.lerp(ha,.20),.034,.029),(el.lerp(ha,.44),.032,.025),(el.lerp(ha,.78),.024,.020),(ha,.023,.019),(ha.lerp(p('Middle'),.45),.026,.018)])
  seg('Hand','Middle',(.032,.019,.012))
  ankle=p('Foot');blob(q,ankle,(.038,.040,.054))
  toe=p('Toe')
  blob(q,(ankle.x,ankle.y,.046),(.037,.050,.046))
  component(q,(ankle.x,ankle.y,.048),(toe.x,toe.y-.036,.028),(.046,.027,.014))
  sh=p('UpperArm');blob(q,(sh.x+x*.012,sh.y,sh.z-.016),(.052,.050,.064))
  hand=p('Hand')
  for name in ('Thumb','Index','Middle','Ring','Little'):
   point=p(name)
   component(q,hand.lerp(point,.43),point,(.010,.010,.008))
 keep(q);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);bpy.ops.object.join()
 m=bpy.context.object;m.name='STP Athletic Mannequin'
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
 m.data.remesh_voxel_size=.007
 bpy.ops.object.voxel_remesh()
 mod=m.modifiers.new('Lissage volume','SMOOTH');mod.factor=.8;mod.iterations=5
 bpy.ops.object.modifier_apply(modifier=mod.name)
 mod=m.modifiers.new('Budget mobile','DECIMATE');mod.ratio=.55
 bpy.ops.object.modifier_apply(modifier=mod.name)
 for p in m.data.polygons:p.use_smooth=True
 # Deliberately local weights: joint transitions use two neighboring segments.
 groups={n:m.vertex_groups.new(name=n) for n in P}
 def smooth(x):x=max(0,min(1,x));return x*x*(3-2*x)
 def blend(n,a,t):return {n:1-t,a:t}
 def region(v):
  x,y,z=v;s='L' if x>=0 else 'R'
  th,kn,ft,arm,el,hand=[n+'.'+s for n in ('Thigh','Shin','Foot','UpperArm','Forearm','Hand')]
  if z<.815 or (z<.945 and abs(x)>.045 and abs(x)<.19):
   if z<.16:return blend(ft,'Toe.'+s,smooth((-.057-y)/.072)) if z<.086 else blend(ft,kn,smooth((z-.105)/.07))
   if z<P[kn].z+.075:return blend(kn,th,smooth((z-P[kn].z+.038)/.092))
   return blend(th,'Hips',smooth((z-.815)/.105))
  def gap(n1,n2):
   a,b=p_in(n1),p_in(n2);ab=b-a
   return (v-a-ab*max(0,min(1,(v-a).dot(ab)/ab.length_squared))).length
  def p_in(n):return P[n+'.'+s]
  bodyWidth=.132+.032*smooth((z-1.09)/.16)
  separation=abs(x)-bodyWidth
  if z<1.36 and abs(x)>.115 and (separation>0 or (z>1.25 and gap('UpperArm','Forearm')<.055)):
   if z<P[hand].z+.06:
    finger=min(['Thumb','Index','Middle','Ring','Little'],key=lambda n:(P[n+'.'+s]-v).length_squared)+'.'+s
    if z<P[hand].z-.04:return blend(hand,finger,smooth((P[hand].z-z-.04)/.065))
    return blend(hand,el,smooth((z-P[hand].z+.03)/.084))
   if z<P[el].z+.068:return blend(el,arm,smooth((z-P[el].z+.048)/.108))
   return blend(arm,'Chest',smooth((z-1.30)/.078)*.35)
  if z>1.49:return blend('Neck','Head',smooth((z-1.457)/.075))
  if z>1.32:return blend('Chest','Neck',smooth((z-1.342)/.095))
  if z>1.02:return blend('Spine','Chest',smooth((z-1.02)/.165))
  return blend('Hips','Spine',smooth((z-.912)/.14))
 for v in m.data.vertices:
  for n,w in region(v.co).items():
   if w>1e-6:groups[n].add([v.index],w,'REPLACE')
 for c in list(m.users_collection):c.objects.unlink(m)
 coll.objects.link(m)
 m.parent=o;mod=m.modifiers.new('STP Master Skin','ARMATURE');mod.object=o;mod.use_deform_preserve_volume=False
 mat=bpy.data.materials.get('STP Gris') or bpy.data.materials.new('STP Gris');mat.diffuse_color=(.42,.45,.48,1);m.data.materials.append(mat)
 return m
meshC=mannequin(current,ca);meshD=mannequin(candidate,cd)
m=meters(candidate)
stats=dict(source='Yanis-LF1.blend',sha256=sha(bpy.data.filepath),rig=rig.name,unit='m',coordinate='Blender X droite locale de la scène, Y profondeur (avant -Y), Z vertical',restC=raw0,restD=m,axesC=axes0,axesD=angles(candidate), clips=clips,vertices=[len(meshC.data.vertices),len(meshD.data.vertices)],triangles=[sum(len(p.vertices)-2 for p in x.data.polygons) for x in (meshC,meshD)])
# A has immutable original poses and meshes; avoid exporting unrelated props.
yanis=[o for o in scene.objects if o.type=='MESH' and o.name[:2].isdigit() and not o.hide_viewport and o.name[:2]!='14']
export('yanis-anatomy.glb',[rig]+yanis,True)
export('mannequin-c.glb',[current,meshC]);export('mannequin-d.glb',[candidate,meshD])
stats['exports']={f:sha(os.path.join(out,f)) for f in ('yanis-anatomy.glb','mannequin-c.glb','mannequin-d.glb')}
with open(os.path.join(out,'anatomy.json'),'w') as f:json.dump(stats,f,indent=2)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(out),'STP-Athletic-Mannequin-V1.blend'),compress=True)
