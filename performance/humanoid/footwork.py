from math import sin,cos,pi
from mathutils import Vector,Matrix,Quaternion
# Signed turn in degrees, step count, duration in frames.
clips={'PivotG90':(90,4,30),'PivotD90':(-90,4,30),
       'PivotG180':(180,7,48),'PivotD180':(-180,7,48),
       'TourG':(360,13,84),'TourD':(-360,13,84),
       'Appuis':(0,8,48),'FeinteG':(0,4,33),'FeinteD':(0,4,33)}
def ease(x):
 x=min(1,max(0,x));return x*x*(3-2*x)
def animate(label,t,P,basis):
 degrees,n,_=clips[label]
 sign=-1 if degrees<0 or label=='FeinteD' else 1
 phase=n*t
 step=min(n-1,int(phase));f=phase-step
 swinging=sign*(-1)**step
 wave=sin(pi*f)**2
 angle=degrees*pi/180
 R=lambda a:Matrix.Rotation(a,3,'Z')
 Z=Vector((0,0,1))
 def footAngle(d):
  last=step-1 if d!=swinging else step-2
  start=max(0,last+1)/(n-1)
  end=min(1,(step+1)/(n-1)) if d==swinging else start
  return angle*(start+(end-start)*ease((f-.10)/.80))
 yaw=(footAngle(-1)+footAngle(1))*.5
 pulse=sin(pi*t)**2
 shift=-sign*sin(phase*pi)*(.027 if degrees else .036)
 fake=0
 if label.startswith('Feinte'):
  fake=sign*(ease(t/.33)-1.75*ease((t-.33)/.39)+.75*ease((t-.72)/.28))
  shift=shift*.35+.089*fake
 sway=R(yaw)@Vector((shift,.014,-.065-.012*wave-.019*abs(fake)))
 rest=lambda k:P[k].bone.matrix_local
 hip=rest('Hips').translation
 pelvis=R(yaw)@Matrix.Rotation(-shift*.6,3,'Y')
 basis['Hips']=rest('Hips').inverted()@Matrix.Translation(hip+sway)@pelvis.to_4x4()@rest('Hips').to_3x3().to_4x4()
 def local(k,axis,a):basis[k]=Matrix.Rotation(a,4,axis)
 lead=sign*.23*sin(pi*t)**.6 if degrees else .09*sin(phase*pi)
 for k,w in [('Spine',.42),('Chest',.58)]:
  basis[k]=(Matrix.Rotation(.23*w,4,'X')@Matrix.Rotation((lead+.18*fake)*w,4,'Y')@Matrix.Rotation((.32*fake+shift)*w,4,'Z'))
 local('Neck','X',-.14)
 local('Head','Y',lead*.72-.24*fake)
 for u,d in [('.L',1),('.R',-1)]:
  a=footAngle(d)
  lift=(.057 if degrees else .033)*wave if swinging==d else 0
  b,c,e='Thigh'+u,'Shin'+u,'Foot'+u
  A,B,C=[rest(k).translation for k in (b,c,e)]
  top=hip+sway+pelvis@(A-hip)
  end=R(a)@C+Z*lift
  axis=end-top;length=axis.length;axis.normalize()
  l1=(B-A).length;l2=(C-B).length
  assert abs(l1-l2)<length<l1+l2
  along=(l1*l1-l2*l2+length*length)/(2*length)
  pole=R(.55*yaw+.45*a)@Vector((d*.115,-1,0))
  mid=top+axis*along+(pole-axis*pole.dot(axis)).normalized()*(l1*l1-along*along)**.5
  parent=pelvis
  for k,src,dst in [(b,B-A,mid-top),(c,C-B,end-mid),(e,None,None)]:
   rot=R(a)
   if src is not None:
    rot=R(.58*yaw+.42*a)
    rot=(rot@src).rotation_difference(dst).to_matrix()@rot
   bind=rest(k).to_3x3()
   basis[k]=(bind.inverted()@parent.inverted()@rot@bind).to_4x4()
   parent=rot
  # Work in the chest frame. Local X on the angled bind bones is not
  # the anatomical flexion axis. Stagger the response along the chain.
  env=sin(pi*t)**2 if degrees or label.startswith('Feinte') else 1
  beat=phase*pi
  drive=lambda lag:-d*sign*sin(beat-lag)*env
  turn=d*sign*env if degrees else 0
  reach=d*fake
  swing=drive(.24)
  bend=drive(.72)
  follow=drive(1.09)
  def orient(name,parent,target):
   bind=rest(name+u).to_3x3()
   basis[name+u]=(bind.inverted()@parent.transposed()@target@bind).to_4x4()
  def X(a):return Matrix.Rotation(a,3,'X')
  def Y(a):return Matrix.Rotation(a,3,'Y')
  clav=R(-d*(.067*drive(0)-.12*turn-.12*reach))@Y(-d*(.038*env+.075*reach))
  orient('Shoulder',Matrix.Identity(3),clav)
  # External arm leads across the body. Inside elbow opens for balance.
  spread=.29+.13*turn+.27*reach+.045*swing
  back=.18-(.13 if degrees else .18)*swing+.27*turn+.29*reach
  upper=X(back)@Y(-d*spread)@Vector((0,0,-1))
  arm=rest('Forearm'+u).translation-rest('UpperArm'+u).translation
  upperRot=arm.rotation_difference(upper).to_matrix()
  orient('UpperArm',clav,upperRot)
  flex=1.10+.16*bend-.22*turn-.29*reach+.09*env
  forward=R(-d*(.24-.12*turn-.22*reach))@Vector((0,-1,0))
  tangent=(forward-upper*upper.dot(forward)).normalized()
  lower=cos(flex)*upper+sin(flex)*tangent
  fore=rest('Hand'+u).translation-rest('Forearm'+u).translation
  foreRot=(upperRot@fore).rotation_difference(lower).to_matrix()@upperRot
  orient('Forearm',upperRot,foreRot)
  local('Twist'+u,'Y',d*(.08+.05*follow))
  basis['Hand'+u]=Matrix.Rotation(d*(.145+.09*follow),4,'Y')@Matrix.Rotation(.09+.07*follow-.045*bend,4,'X')@Matrix.Rotation(d*.055*follow,4,'Z')
 # Secondary joints share the driver bind axes and carry no independent motion.
 for k,src,w in [('Lumbar','Spine',.5),('Thoracic','Chest',.5)]+[(k+u,src+u,w) for u in ('.L','.R') for k,src,w in [('Knee','Shin',.5),('Hip','Thigh',.6),('Deltoid','UpperArm',.48),('Ankle','Foot',.5)]]:
  basis[k]=Quaternion().slerp(basis[src].to_quaternion(),w).to_matrix().to_4x4()
