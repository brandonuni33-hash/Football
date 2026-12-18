"""From performance: blender -b assets/STP-Master-Rig-V1.blend --python-exit-code 1 -P humanoid/build.py"""
import bpy,json,struct,math
from math import sin,cos,pi
from mathutils import Vector,Matrix,Quaternion
from pathlib import Path
out=Path('humanoid/out').resolve()
out.mkdir(exist_ok=True)
s=bpy.context.scene
s.frame_set(1)
s.render.fps=30
s.render.fps_base=1
r=next(o for o in s.objects if o.type=='ARMATURE')
assert len(r.data.bones)==29
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=r
r.select_set(True)
old=r.animation_data.action
old.use_fake_user=True
r.data.name='STP Humanoid V2'
r.show_in_front=True
r.data.display_type='OCTAHEDRAL'
ctrl=r.data.collections.new('STP • Controls')
extra=r.data.collections.new('STP • Secondary')
bpy.ops.object.mode_set(mode='EDIT')
B=r.data.edit_bones
def bone(n,h,t,parent=None,deform=True):
 b=B.new(n);b.head=h;b.tail=t;b.use_deform=deform
 if parent:b.parent=B[parent]
 (extra if deform else ctrl).assign(b)
 b.color.palette='THEME03' if deform else 'THEME04'
 return b
bone('COG',(0,0,.868),(0,0,1.04),None,False)
sides=[('.L',1),('.R',-1)]
bone('Torso',(0,.17,1.12),(0,.17,1.27),None,False)
bone('Look',(0,-.25,1.46),(0,-.25,1.58),None,False)
# Preserve bind hierarchy of the original motion channels.
spinal=[('Lumbar','Spine'),('Thoracic','Chest')]
for n,src in spinal:
 b=B[src]
 a=bone(n,b.head,b.head.lerp(b.tail,.54),b.parent.name);a.roll=b.roll
pads={'HeelPad':(.124,.077,.003),'Forefoot':(.151,-.087,.002),'Tip':(.162,-.154,.047),'Inside':(.094,-.046,.058),'Outside':(.202,-.065,.058),'Laces':(.148,-.066,.105),'Sole':(.146,-.025,.016)}
contact=r.data.collections.new('Football • Contact guides')
digits={'Thumb':(.281,-.084,.884,.266,-.088,.844),'Index':(.307,-.081,.85,.308,-.081,.79),'Middle':(.323,-.069,.85,.324,-.069,.778),'Ring':(.333,-.053,.852,.334,-.053,.786),'Little':(.334,-.036,.855,.335,-.036,.804)}
for u,d in sides:
 bone('Heel'+u,(d*.121,.092,0),(d*.121,.092,.065),None,False)
 bone('Roll'+u,(d*.151,-.087,0),(d*.151,-.087,.06),'Heel'+u,False)
 bank=bone('Bank'+u,(d*.13,.012,0),(d*.13,.012,.075),'Roll'+u,False)
 B['IK_Foot'+u].parent=bank
 for label,src in [('Ankle','Foot'),('Hip','Thigh'),('Deltoid','UpperArm')]:
  b=B[src+u]
  a=bone(label+u,b.head,b.head.lerp(b.tail,.32),b.parent.name);a.roll=b.roll
 b=B['Foot'+u]
 a=bone('Orient'+u,b.head,b.tail,'IK_Foot'+u,False);a.roll=b.roll
 toe=bone('Toe'+u,(d*.151,-.087,.026),(d*.151,-.156,.026),'Foot'+u)
 toe.align_roll(Vector((0,0,1)))
 for n,(x,y,z,X,Y,Z) in digits.items():bone(n+u,(d*x,y,z),(d*X,Y,Z),'Hand'+u)
 b=B['Forearm'+u]
 a=bone('Twist'+u,b.head.lerp(b.tail,.42),b.tail,'Forearm'+u);a.roll=b.roll
 b=B['Shin'+u]
 a=bone('Knee'+u,b.head,b.head.lerp(b.tail,.18),'Thigh'+u);a.roll=b.roll
for u,d in sides:
 for name,(x,y,z) in pads.items():
  g=bone(name+u,(d*x,y,z),(d*x,y,z+.018),('Toe' if name=='Tip' else 'Foot')+u,False)
  ctrl.unassign(g);contact.assign(g)
contact.is_visible=False
bpy.ops.object.mode_set(mode='OBJECT')
P=r.pose.bones
def copy(n,t,typ='COPY_ROTATION',space='LOCAL'):
 c=P[n].constraints.new(typ);c.target=r;c.subtarget=t;c.owner_space=c.target_space=space
 return c
copy('Hips','COG','COPY_LOCATION','POSE').use_offset=True
# COG rest position must not add another hip height.
P['Hips'].constraints[-1].owner_space=P['Hips'].constraints[-1].target_space='LOCAL'
copy('Hips','COG').mix_mode='BEFORE'
for n,src in spinal:copy(n,src).influence=.5
for target,control,w in [('Spine','Torso',.38),('Chest','Torso',.62),('Neck','Look',.32),('Head','Look',.68)]:
 c=copy(target,control);c.mix_mode='BEFORE';c.influence=w
for u,d in sides:
 c=copy('Foot'+u,'Orient'+u,space='POSE')
 v=c.driver_add('influence').driver.variables.new();v.targets[0].id=r;v.targets[0].data_path='["IK_Foot'+u+'"]'
 for n,t,m in [('Twist','Hand',.55),('Knee','Shin',.5),('Hip','Thigh',.6),('Deltoid','UpperArm',.48),('Ankle','Foot',.5)]:
  c=copy(n+u,t+u);c.use_x=c.use_z=n!='Twist';c.use_y=True;c.influence=m
for b in P:
 n=b.name.split('.')[0]
 lim={'Bank':(0,0,22),'Roll':(65,0,0),'Heel':(32,0,0),'Look':(55,85,40),'Torso':(62,65,43),'Head':(45,76,45),'Neck':(42,56,36),'Hand':(85,100,75),'Toe':(65,20,20),'Shin':(155,35,35),'Forearm':(158,95,105)}.get(n)
 if lim:
  c=b.constraints.new('LIMIT_ROTATION');c.owner_space='LOCAL';c.name='STP • Guard'
  for axis,v in zip('xyz',lim):
   setattr(c,'use_limit_'+axis,True);setattr(c,'min_'+axis,-math.radians(v));setattr(c,'max_'+axis,math.radians(v))
def smooth(x):
 x=min(1,max(0,x));return x*x*(3-2*x)
counts={}
for o in s.objects:
 if o.type!='MESH' or not o.name.startswith(('11','15','16','17','21','22','23','24','25','26','27','28')):continue
 for v in o.data.vertices:
  x,y,z=o.matrix_world@v.co;u='.L' if x>0 else '.R';x=abs(x)
  weights={o.vertex_groups[g.group].name:g.weight for g in v.groups if g.weight>0}
  if o.name.startswith('11'):
   for name,src,h in [('Lumbar','Spine',.978),('Thoracic','Chest',1.171)]:
    w=weights.get(src,0)*.78*smooth(1-abs(z-h)/.101)
    if w>.00001:weights[src]-=w;weights[name]=w
  def transfer(src,dst,a):
   k=src+u;w=weights.get(k,0)*a
   if w>1e-5:
    weights[k]-=w;weights[dst+u]=weights.get(dst+u,0)+w
  if o.name.startswith(('11','15','16','17')):
   transfer('UpperArm','Deltoid',.66*smooth(1-((x-.148)**2+y*y+(z-1.33)**2)**.5/.118))
  if o.name.startswith('15'):
   transfer('Forearm','Twist',smooth((1.09-z)/.14))
   if z<.895:
    finger=min(digits,key=lambda n: (x-digits[n][0])**2+(y-digits[n][1])**2)
    transfer('Hand',finger,smooth((digits[finger][2]+.009-z)/.026))
  elif o.name.startswith(('21','22','23')):
   transfer('Thigh','Hip',.72*smooth(1-abs(z-.858)/.134))
   for n in ('Shin','Foot'):transfer(n,'Ankle',.77*smooth(1-abs(z-.106)/.078))
   for n in ('Shin','Thigh'): transfer(n,'Knee',.946*smooth(1-abs(z-.538)/.072))
  elif o.name.startswith(('24','25','26','27','28')):transfer('Foot','Toe',smooth((-.059-y)/.054))
  if not any(k.split('.')[0] in {*digits,'Lumbar','Thoracic','Toe','Knee','Twist','Ankle','Hip','Deltoid'} for k in weights):continue
  for g in list(weights):
   if o.vertex_groups.get(g):o.vertex_groups[g].remove([v.index])
  top=sorted(((w,n) for n,w in weights.items() if w>0),reverse=True)[:4]
  total=sum(w for w,n in top)
  for w,n in top:
   (o.vertex_groups.get(n) or o.vertex_groups.new(name=n)).add([v.index],w/total,'REPLACE')
   counts[n]=counts.get(n,0)+1
print('Skin',counts,flush=True)
names=[b.name for b in r.data.bones if b.use_deform]
assert len(names)==45 and all(counts.get(n,0)>0 for n in names if extra.bones.get(n))
def clear():
 r.animation_data.action=None
 for b in P:b.matrix_basis=Matrix.Identity(4)
 for u,d in sides:r['IK_Foot'+u]=0.
 r.update_tag()
def turn(n,axis,a):P[n].rotation_quaternion=Quaternion(axis,a)
def loc(n,v):P[n].location=P[n].bone.matrix_local.to_3x3().inverted()@Vector(v)
def pose(i,t):
 q=sin(pi*t)**2;w=sin(2*pi*t);X=(1,0,0);Y=(0,1,0)
 if i in (4,5,6,8):
  f={4:13+66*t,5:13+66*(t-sin(2*pi*t)/(2*pi)),6:85+71*t,8:229+70*t}[i]
  s.frame_set(int(f),subframe=f-int(f));return
 for u,d in sides:
  r['IK_Foot'+u]=1.
  if i==1 and d<0:loc('IK_Foot'+u,(0,-.12*q,.24*q))
  if i==3:loc('IK_Foot'+u,(0,0,.035*max(0,d*sin(6*pi*t))**2))
  if i==9 and d>0:
   a=.53*max(0,-w)**2
   turn('Heel'+u,X,-.24*max(0,w)**2);turn('Roll'+u,X,a);turn('Toe'+u,(-1,0,0),-a)
  if i==7:
   turn('Shoulder'+u,(0,0,1),.17*w*d);turn('UpperArm'+u,X,.44*w*d);turn('Hand'+u,Y,.72*w)
   for finger in digits: turn(finger+u,(0,0,1),d*q*.32)
 if i==0:
  loc('COG',(0,.154*q,-.301*q));turn('Torso',X,.52*q);turn('Look',X,-.36*q)
 if i==1:loc('COG',(.112*q,0,-.048*q))
 if i==2:loc('COG',(.103*w,0,-.054*w*w));turn('Chest',(0,0,1),-.12*w)
 if i==1:
  turn('Bank.R',(0,0,1),.19*q)
  turn('Torso',(0,0,1),-.12*q);turn('Look',(0,0,1),.105*q)
 if i==3:
  turn('Torso',Y,.065*sin(6*pi*t));turn('Look',Y,-.05*sin(6*pi*t))
  loc('COG',(-.028*sin(6*pi*t),0,-.046+.006*math.cos(12*pi*t)))
 if i==7:
  loc('COG',(0,0,-.047));turn('Hips',Y,.32*w);turn('Torso',Y,-.69*w);turn('Look',Y,.37*w)
 if i==9:loc('COG',(-.061*q,0,-.04*q))
 r.update_tag();bpy.context.view_layer.update()
import sys
sys.path.insert(0,str(Path(__file__).parent))
from footwork import animate,clips
tests=['Flexion','Equilibre','Transfert','Micro','Course','Relance','Coupe','Dissociation','Frappe','Deroule']+list(clips)
# Skin the actual studs in armature space before baking, including toe bends.
studs=[]
for o in s.objects:
 if o.type=='MESH' and o.name.startswith('26'):
  for v in o.data.vertices:
   studs.append([(o.vertex_groups[g.group].name,g.weight,o.matrix_world@v.co) for g in v.groups if g.weight])
actions=[]
secondary={}
errors=[]
for i,label in enumerate(tests):
 clear()
 if i in (4,5,6,8):r.animation_data.action=old
 frames=[]
 N=[60,60,60,45,66,90,71,60,70,60][i] if i<10 else clips[label][2]
 for j in range(N+1):
  if i<10:pose(i,j/N)
  if i<10 and i not in (4,5,6,8):
   errors.extend((P['Foot'+u].head-P['IK_Foot'+u].head).length for u,d in sides)
  basis={}
  for n in names:
   b=P[n];a=b.parent
   mat=b.bone.matrix_local.inverted()@(a.bone.matrix_local@a.matrix.inverted() if a else Matrix.Identity(4))@b.matrix
   basis[n]=mat
  if i>=10:
   animate(label,j/N,P,basis)
   frames.append(basis)
   continue
  skin={n:P[n].matrix@P[n].bone.matrix_local.inverted() for n in names}
  floor=min(sum(w*(skin[n]@xyz).z for n,w,xyz in row) for row in studs)
  basis['Hips'].translation+=P['Hips'].bone.matrix_local.to_3x3().inverted()@Vector((0,0,max(0,.0007-floor)))
  frames.append(basis)
 # Guard against penetration between baked keys, not only on keyframes.
 def middle(A,B):
  mats={}
  for n in names:
   b=P[n].bone;parent=b.parent
   mat=A[n].lerp(B[n],.5)
   mats[n]=(mats[parent.name] if parent else Matrix.Identity(4))@b.matrix_local@mat@b.matrix_local.inverted()
  return min(sum(w*(mats[n]@xyz).z for n,w,xyz in row) for row in studs)
 if i in (4,5,6,8):
  lift=[0.]*len(frames)
  for j in range(len(frames)-1):
   need=.0003-middle(frames[j],frames[j+1])
   for k in (j,j+1):lift[k]=max(lift[k],need)
  for frame,dy in zip(frames,lift):
   frame['Hips'].translation+=Vector((0,dy,0))
 secondary[label]=frames
 clear()
 act=bpy.data.actions.new(label);actions.append(act);act.use_fake_user=True
 r.animation_data.action=act
 for j,frame in enumerate(frames):
  for n,mat in frame.items():
   b=P[n];prev=b.rotation_quaternion.copy();b.matrix_basis=mat
   if prev.dot(b.rotation_quaternion)<0:b.rotation_quaternion.negate()
   b.keyframe_insert('rotation_quaternion',frame=j+1,group=n)
   if n=='Hips':b.keyframe_insert('location',frame=j+1,group=n)
 print('Test',label,max(errors),flush=True)
clear()
s.timeline_markers.clear()
s.frame_start=1;s.frame_end=91;s.frame_set(1)
s.tool_settings.use_keyframe_insert_auto=False
# Baked helper rotations are used directly during replay, live during authoring.
helpers=[n+u for u,d in sides for n in ('Twist','Knee','Hip','Ankle','Deltoid')]+[n for n,_ in spinal]
for a in actions:
 for fc in list(a.fcurves):
  if fc.group and fc.group.name in helpers:a.fcurves.remove(fc)
bpy.context.view_layer.update()
import sys
sys.path.insert(0,str(Path(__file__).parent))
from skin import refine
refine(r,actions[:10],12)
clear();bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Yanis-Appuis-01.blend'),compress=True)
# Restore the originally sampled helper transforms exactly once.
for a in actions:
 clear();r.animation_data.action=a
 for f,frame in enumerate(secondary[a.name],1):
  for n in helpers:
   b=P[n];b.rotation_quaternion=frame[n].to_quaternion()
   b.keyframe_insert('rotation_quaternion',frame=f,group=n)
clear()
bpy.data.actions.remove(old)
for f in list(r.animation_data.drivers):r.animation_data.drivers.remove(f)
for b in P:
 for c in list(b.constraints):b.constraints.remove(c)
bpy.ops.object.mode_set(mode='EDIT')
for b in list(B):
 if not b.use_deform:B.remove(b)
bpy.ops.object.mode_set(mode='OBJECT')
r.animation_data.action=actions[0];s.frame_set(1)
def export(path,anim=False):
 bpy.ops.export_scene.gltf(filepath=str(Path(path).absolute()),export_format='GLB',use_visible=True,export_vertex_color='ACTIVE',export_animations=anim,export_animation_mode='ACTIONS',export_anim_slide_to_zero=True,export_skins=True,export_yup=True,export_frame_range=True,export_force_sampling=True)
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
refine(r,actions[:10],10)
export(out/'Yanis-Runtime.glb',True)
