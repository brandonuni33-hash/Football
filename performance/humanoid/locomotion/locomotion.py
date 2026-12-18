import bpy,json,math,os,numpy as np
from math import *
from mathutils import Vector as V,Matrix as M
s=bpy.context.scene
r=bpy.data.objects['STP • Terrain'];P=r.pose.bones;A=bpy.data.actions
X=lambda a:M.Rotation(a,3,'X')
Y=lambda a:M.Rotation(a,3,'Y')
Z=lambda a:M.Rotation(a,3,'Z')
def sm(t):
 t=max(0,min(1,t));return t*t*(3-2*t)
def bone(k):return P[k].bone
def bind(k):return bone(k).matrix_local.to_3x3()
def pose(k,m):return bind(k).transposed()@m@bind(k)
# Per step: frames, travel, grounded fraction, pelvis height, vertical amplitude,
# trunk pitch, arm travel, heel recovery, plantar flexion at release
styles={
 'ready':(15,0,1.12,.789,.002,.18,.012,0,0),
 'first':(16,.32,1.08,.793,-.008,.12,.19,.075,.36),
 'walk':(16,.53,1.19,.826,-.014,.077,.24,.064,.43),
 'jog':(12,.65,.82,.795,.025,.15,.37,.11,.52),
 'run':(10,.94,.65,.796,.037,.24,.54,.18,.67),
 'fast':(9,1.24,.53,.797,.045,.30,.68,.26,.78),
 'sprint':(8,1.37,.46,.802,.043,.31,.74,.305,.88),
 'start':(12,.39,.91,.747,.021,.39,.49,.092,.52),
 'push':(9,.83,.68,.768,.031,.43,.69,.19,.75),
 'build':(8,1.06,.57,.784,.036,.38,.72,.24,.81),
 'check':(8,1.04,.63,.762,.031,.135,.52,.18,.62),
 'slow':(9,.70,.82,.74,.025,.072,.33,.111,.48),
 'stop':(12,.30,1.05,.752,.019,.11,.22,.055,.27),
 'side':(10,.184,1.03,.739,.015,.22,.155,.05,.16),
 'back':(11,.35,.94,.761,.016,.195,.227,.072,.2),
 'diag':(11,.233,.95,.755,.016,.21,.205,.061,.18),
 'cut':(10,.34,1.02,.715,.018,.21,.31,.082,.30),
 'out':(10,.46,.91,.747,.021,.30,.385,.105,.43)}
clips={};meta={}
def bake(name,rows,origin,info):
 name='LOC • '+name
 assert name not in A
 a=A.new(name);a.use_fake_user=True
 r.animation_data.action=None
 for b in P:b.matrix_basis=M.Identity(4)
 r.animation_data.action=a
 prev={}
 for j,(loc,mat) in enumerate(rows):
  P['Hips'].location=bind('Hips').transposed()@(loc-origin-bone('Hips').head_local)
  P['Hips'].keyframe_insert('location',frame=1+j/2,group='Hips')
  for k,m in mat.items():
   q=m.to_quaternion()
   if k in prev and prev[k].dot(q)<0:q.negate()
   prev[k]=q
   P[k].rotation_quaternion=q;P[k].keyframe_insert('rotation_quaternion',frame=1+j/2,group=k)
 for fc in a.fcurves:
  for key in fc.keyframe_points:key.interpolation='LINEAR'
 clips[name]=(len(rows)+1)//2;meta[name]=info
 print(name,clips[name],flush=True)
def generate(seq,parts,travel=0,turn=0):
 N=len(seq);times=np.cumsum([0]+[styles[k][0] for k in seq]).tolist()
 def style(i):return styles[seq[min(N-1,max(0,i))]]
 def yaw(p):
  return turn*sm((p-2)/max(1,N-4))
 def direction(p):return Z(travel+yaw(p))@V((0,-1,0))
 def step(i):return direction(i+.5)*style(i)[1]
 org=[V((0,0,0))]
 for i in range(N):org.append(org[-1]+step(i))
 def path(p):
  if p<0:return p*step(0)
  if p>=N:return org[N]+(p-N)*step(N)
  i=floor(p);u=p-i
  if style(i)[1]==0:return org[i]
  v0=(step(i-1)+step(i))*style(i)[0]/(style(i-1)[0]+style(i)[0])
  v1=(step(i+1)+step(i))*style(i)[0]/(style(i+1)[0]+style(i)[0])
  return org[i]+step(i)*sm(u)+u*(1-u)*((1-u)*v0-u*v1)
 def side(i):return 1 if i%2==0 else -1
 def plant(i):
  d=side(i);st=style(i);c=st[2]
  bias=-.06 if st[5]>.34 else .005 if st[5]<.14 and st[1]>.6 else 0
  at=i+c*(.35 if not travel else .5)
  a=yaw(at)
  width=.107+abs(sin(travel))*.093+(.082*sin(pi*sm((i-1)/max(1,N-2))) if turn else 0)+(.032 if st[1]==0 else 0)
  return path(at)+Z(a)@V((d*width,.026-bias,.107)),a
 def foot(i,p):
  st=style(i);nxt=style(i+2);at,angle=plant(i);end,heading=plant(i+2)
  u=p-i;c=st[2];q=max(0,(u-c)/(2-c))
  amp0=max(st[7],nxt[7]);gain=sm(q)
  if not travel and (not turn or i<0 or i>=N-1):
   gain=gain-(.012-.038*sm((amp0-.16)/.13))*sin(2*pi*q)*sin(pi*q)**.55
  if st[1]==0 and nxt[1]==0:gain=0
  pos=at+(end-at)*gain
  a=angle+(heading-angle)*sm(q)
  roll=sm((u/c-.47)/.53)*(1-sm(q/.68))
  swing=sin(pi*q)**2
  amp=max(st[7],nxt[7]*.72)
  pitch=st[8]*roll+.33*min(1,amp/.22)*sin(pi*sm(q/.79))**2
  if travel or (turn and 0<=i<N-1):pitch=st[8]*roll
  toe=.32*st[8]*roll
  pivot=V((0,-.175,-.102))
  delta=pivot-X(pitch)@pivot
  delta.y+=.043*toe;delta.z-=.036*toe;delta.z+=.004*sm((pitch-.54)/.32)
  pos+=Z(a)@delta
  pos.z+=amp*(.77*sin(pi*min(1,q/.76))**2+.32*swing+.07*sin(pi*sm((q-.56)/.44))**2)+.025*sin(pi*q)**2*min(1,amp/.05)
  if st[1] and nxt[1] and st!=nxt:pos.z+=.029*sin(pi*q)
  if not st[1] or not nxt[1]:pos.z+=.054*sin(pi*q) if amp else 0
  return pos,a,pitch,toe
 rows=[];clamps=[]
 for tick in range(2*times[-1]+1):
  t=tick/2;i=min(N-1,int(np.searchsorted(times,t,side='right')-1));u=(t-times[i])/style(i)[0];p=i+u
  z=floor(p-.5);w=sm(p-.5-z)
  _,stride,c,h,amp,lean,pump,lift,roll=[a*(1-w)+b*w for a,b in zip(style(z),style(z+1))]
  active=sm(stride/.17);beat=pi*p
  a=yaw(p);anticipate=yaw(p+.44)-a
  sway=(.018+.031*min(1,abs(sin(travel))+abs(turn)*sin(pi*sm((p-2)/max(1,N-4))))+.022*sm((c-.8)/.3))*sin(beat+.35)*active
  if turn:sway+=.061*sin(turn)*sin(pi*sm((p-2)/(N-4)))**2
  pelvic=-.108*cos(beat+.45)*active*cos(travel)
  hip=path(p)+Z(a)@V((sway,0,h-amp*cos(2*pi*(p-.44*c))))
  pelvis=Z(a+pelvic)@Y(-sway*.56)
  mat={'Hips':pose('Hips',pelvis)}
  legs=[]
  for suf,d in [('.L',1),('.R',-1)]:
   k=i if side(i)==d else i-1
   target,heading,pitch,toe=foot(k,p)
   b,c1,e='Thigh'+suf,'Shin'+suf,'Foot'+suf
   B,C,E=[bone(j).head_local for j in (b,c1,e)]
   offset=pelvis@(B-bone('Hips').head_local)
   axis=target-hip-offset
   limit=(C-B).length+(E-C).length-.004
   if axis.length>limit:
    need=hip.z+offset.z-target.z-sqrt(max(.001,limit**2-axis.x**2-axis.y**2))
    if need>.012:clamps.append((round(p,2),round(need,3),d,round(axis.y,3)))
    hip.z-=max(0,need)
   legs.append((suf,d,b,c1,e,B,C,E,target,heading,pitch,toe,offset))
  for suf,d,b,c1,e,B,C,E,target,heading,pitch,toe,offset in legs:
   top=hip+offset;axis=target-top;L=axis.length;axis.normalize()
   l=(C-B).length;m=(E-C).length;D=(l*l-m*m+L*L)/(2*L)
   pole=Z(.68*heading+.32*a)@V((d*.106,-1,0))
   mid=top+axis*D+(pole-axis*pole.dot(axis)).normalized()*sqrt(max(0,l*l-D*D))
   parent=pelvis;Q=Z(heading)@X(pitch)
   for k,src,dst in [(b,C-B,mid-top),(c1,E-C,target-mid),(e,None,None)]:
    rot=Q
    if src is not None:
     rot=Z(.55*a+.45*heading)
     rot=(rot@src).rotation_difference(dst).to_matrix()@rot
    mat[k]=pose(k,parent.transposed()@rot);parent=rot
   mat['Orient'+suf]=pose('Orient'+suf,Q);mat['Toe'+suf]=pose('Toe'+suf,X(-toe))
   drive=lambda lag:-d*cos(beat+.35-lag)*cos(travel)*active
   sidebeat=sin(travel)*sin(beat-.4)*active
   counter=d*anticipate
   openarm=.18*sm((.2-lean)/.12)*sm((stride-.56)/.3)+.15*abs(sin(travel))+.22*max(0,counter)
   clav=Z(-d*.095*drive(0)*active)@Y(-d*.065*openarm)
   mat['Shoulder'+suf]=pose('Shoulder'+suf,clav)
   spread=.24+openarm+.034*drive(.3)*active+.09*d*sidebeat
   back=.16+.18*pump-pump*drive(.19)+counter*.36-.115*d*sidebeat
   up=X(back)@Y(-d*spread)@V((0,0,-1))
   arm=bone('Forearm'+suf).head_local-bone('UpperArm'+suf).head_local
   U=arm.rotation_difference(up).to_matrix()
   mat['UpperArm'+suf]=pose('UpperArm'+suf,clav.transposed()@U)
   bend=.8+.61*sm((pump-.24)/.32)+.23*drive(.49)*active+.17*abs(sin(travel))+.08*d*sidebeat
   forward=Z(-d*(.16+.06*drive(.37)*active))@V((0,-1,0))
   low=cos(bend)*up+sin(bend)*(forward-up*up.dot(forward)).normalized()
   fore=bone('Hand'+suf).head_local-bone('Forearm'+suf).head_local
   F=(U@fore).rotation_difference(low).to_matrix()@U
   mat['Forearm'+suf]=pose('Forearm'+suf,U.transposed()@F)
   mat['Hand'+suf]=Y(d*(.28+.05*drive(.76)*active))@X(.048+.04*drive(.89)*active)
   for digit in ['Index','Middle','Ring','Little']:mat[digit+suf]=Z(d*.32)
  for k,f in [('Spine',.44),('Chest',.56)]:
   mat[k]=X((lean+.014*sin(beat*2-.55)*active)*f)@Y((-1.83*pelvic+anticipate*.65)*f)@Z((sway*.67-.19*anticipate)*f)
  mat['Neck']=X(-lean*.56)
  mat['Head']=X(-lean*.28)@Y(.71*pelvic+anticipate*.47)
  rows.append((hip,mat))
 print('lower',len(clamps),sorted(clamps,key=lambda v:-v[1])[:3],flush=True)
 for name,l,h in parts:
  bake(name,rows[times[l]*2:times[h]*2+1],org[l],dict(steps=seq[l:h],frames=[int(x-times[l]+1) for x in times[l:h+1]],travel=degrees(travel),turn=degrees(turn)))
for k,n in [('ready','Attente'),('walk','Marche'),('jog','Trot'),('run','Course'),('sprint','Sprint')]:generate([k]*2,[(n,0,2)])
for k in range(1,8):
 angle=(k if k<=4 else k-8)*45
 stylecode='side' if abs(angle)==90 else 'back' if angle==180 else 'diag'
 generate([stylecode]*2,[({45:'Avant gauche',90:'Latéral gauche',135:'Repli gauche',180:'Recul',-45:'Avant droit',-90:'Latéral droit',-135:'Repli droit'}[angle],0,2)],radians(angle))
def link(n,left,middle,right):
 seq=[left]*4+middle+[right]*4
 generate(seq,[(n,3 if left=='ready' else 2,len(seq)-(3 if right=='ready' else 2))])
link('Départ progressif','ready',['start','push'],'run')
link('Départ explosif','ready',['push','build'],'sprint')
link('Accélération','run',['build','fast'],'sprint')
link('Freinage','sprint',['check','slow','stop','ready'],'ready')
link('Arrêt course','run',['slow','stop'],'ready')
link('Marche vers trot','walk',['walk','jog'],'jog')
link('Trot vers course','jog',['jog','run'],'run')
for angle in (45,90,135,180):
 for d in (1,-1):
  n=2 if angle<=90 else 4
  seq=['jog','jog','slow']+['cut']*n+['out','jog','jog']
  generate(seq,[('Coupe '+str(angle)+(' G' if d==1 else ' D'),0,len(seq))],turn=radians(angle*d))
link('Course vers trot','run',['run','jog'],'jog')
link('Trot vers marche','jog',['jog','walk'],'walk')
link('Départ marche','ready',['first','walk'],'walk')
link('Arrêt marche','walk',['walk','ready'],'ready')
