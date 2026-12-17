import os,bpy,numpy as np,bmesh
from pathlib import Path
cwd=Path.cwd()
sc=bpy.context.scene
sc.name='STP V4.2'
def s(x):
 t=np.clip(x,0,1);return t*t*(3-2*t)
def g(x,r):return np.exp(-(x/r)**2)
def ramp(x,pts,sigma=6):
 # piecewise Hermite-like transition by convolution
 return sum(np.interp(x+i*sigma,*zip(*pts))*w for i,w in zip(range(-2,3),[1,4,6,4,1]))/16
def fit(m,v,H,front,outer,back,inner):
 # Measure a slice using edge intersections to keep the original angular details.
 a,b=v[np.array([e.vertices[:] for e in m.edges])].transpose(1,0,2)
 bounds=[]
 for y in range(H[0],H[-1]+1,2):
  k=(a[:,2]>y)!=(b[:,2]>y)
  c=a[k]+(b[k]-a[k])*((y-a[k,2])/(b[k,2]-a[k,2]))[:,None];c=c[c[:,0]>0]
  bounds.append([y,*c.min(0)[:2],*c.max(0)[:2]])
 x,d,h=v.T
 def morph(q,i,lo,hi):
  low,high=[ramp(h,[(r[0],r[j])for r in bounds],3) for j in (i,i+2)]
  u=(q-low)/(high-low)
  return ramp(h,list(zip(H,lo)))*(1-u)+ramp(h,list(zip(H,hi)))*u
 return morph(abs(x),1,inner,outer),morph(d,2,front,back)
def tint(m,f):
 c=m.color_attributes.active_color.data
 v=np.array([i.color[:] for i in c])
 v[:,:3]*=f[:,None];c.foreach_set('color',v.astype('f').ravel())
def shape(o):
 n=int(o.name[:2]);m=o.data
 if n not in [1,3,4,8,9,11,13,14,15,17,21,22,23]:return
 if n==21:
  bm=bmesh.new();bm.from_mesh(m)
  bmesh.ops.subdivide_edges(bm,edges=list(bm.edges),cuts=1,use_grid_fill=True)
  for _ in range(2):bmesh.ops.smooth_vert(bm,verts=[v for v in bm.verts if .46<v.co.z<.7],factor=.57,use_axis_x=True,use_axis_y=True,use_axis_z=True)
  bm.to_mesh(m);bm.free()
 a=np.array([v.co[:] for v in m.vertices])*1000
 x,b,h=a.T.copy();u=abs(x);side=np.sign(x)
 if n in [1,3,4,8,9,14]:
  # Move head forward over neck. Maintain alignment across all attached parts.
  t=s((h-1488)/89)
  b-=t*(6+3*g(h-1562,55))
  if n in [1,14,3,4]:
   front=s((-b-24)/43)
   # cheek contour and chin
   x-=side*(1.1*g(h-1592,23)*g(u-58,16)+3.6*g(h-1554,18)*g(u-47,17))*s((26-b)/45)
   h-=front*(4.4*g(h-1535,20)*g(u,31)+1.4*g(h-1561,12))
   b-=front*(2.6*g(h-1537,13)*g(u,24)+1.7*g(h-1557,6)*g(u,18))
   # Eye aperture
   h+=front*g(u-31,20)*g(h-1625,11)*(.13*(h-1625)+.055*(u-31))
   if n==3:
    tint(m,(1-.38*s((h-1623)/7))*(1-.35*g(np.hypot(u-31,h-1627)-7.2,1.15)))
   if n==1:
    tint(m,1-.34*front*g(h-1630,5)*g(u-31,19)-.26*g(h-1521,14)*g(b+52,30)-.15*g(h-1600,25)*g(b-20,12)*s((u-42)/22))
   # natural ear flare and mastoid recess
   ear=g(h-1615,32)*s((u-66)/15)*g(b-1,36)
   x+=side*(4*ear-4.1*g(h-1590,26)*g(b-26,15)*s((u-41)/19))
   b-=ear*5
   h+=ear*(h-1608)*.16
   # rear cranium, submandibular plane, larynx
   b+=s(b/37)*(1*g(h-1598,30)-4.5*g(h-1548,31))
   b+=s((-b-8)/28)*s((h-1448)/32)*(5.3*g(h-1507,18)*s((b+86)/38)-2.3*g(h-1490,12)*g(u,13))
   x+=side*g(h-1466,31)*s(u/44)*2
 if n==15:
  U,D=fit(m,a,[970,1000,1040,1085,1120,1150,1170,1190,1210,1230,1250,1270,1290],
    [-78,-70,-68,-66,-61,-55,-50,-49,-50,-51,-46,-37,-20],
    [390,383,369,349,330,313,302,293,285,276,258,247,233],
    [-20,-15,-5,7,17,27,36,43,45,46,43,38,31],
    [349,337,311,278,248,232,221,205,192,185,179,173,170])
  w=s((h-972)/36)*s((1290-h)/23)
  r=(U-264)+.61*(h-1200)
  x+=side*w*(U-u+3.7*g(h-1138,34)*s(r/33)-2*g(h-1179,18)*s(-r/32))
  b+=w*(D-b+5*g(h-1172,15)*s(D/31)-6*g(h-1233,31)*s(-D/33)*g(r,33)+4*g(h-1187,14)*s(-D/36)*g(r,30)-4.7*g(h-1128,47)*s(-D/31)*g(r-13,17))
  # release excessive hook at the knuckles, fill distal phalanges
  k=s((931-h)/112)
  x+=side*(k*37+g(h-904,29)*s((360-u)/30)*-5)
  b-=k*4
  # Palm rotation and subtle wrist extension
  a0=-s((988-h)/92)*.26
  dx=abs(x)-370;dy=b+61
  x=side*(370+np.cos(a0)*dx-np.sin(a0)*dy+25*s((1045-h)/185))
  b=-61+np.sin(a0)*dx+np.cos(a0)*dy
  tint(m,1-.12*g(h-1263,28)-.13*g(h-1180,15)*s(-D/36)-.13*g(r+13,11)*g(h-1110,39)+.09*g(r-12,16)*g(h-1121,54)-.13*g(h-1169,14)*g(r+12,26)*s(-D/30))
 if n==21:
  U,D=fit(m,a,[454,482,510,534,558,580,600,620,642,670,700,720],
    [-23,-39,-44,-50,-58,-68,-75,-77,-78,-83,-89,-90],
    [192,199,198,193,188,183,181,181,182,183,174,167],
    [60,62,60,55,48,42,43,51,58,62,58,52],
    [119,110,105,98,91,85,79,73,66,55,41,37])
  w=s((h-456)/35)*s((719-h)/32)
  r=U-132+.22*(h-590);f=s((-D-4)/43)
  cap=g(r,24)*g(h-580,21)
  b+=w*(D-b+f*(-7.3*cap-4*g(r+21,13)*g(h-614,20)-5*g(r-27,19)*g(h-642,38)+2.6*g(h-557,11)*g(r,25)-3*g(h-533,27)*g(r,10))+4*g(h-550,30)*s(D/32)*g(r,16))
  x+=side*w*(U-u+g(h-579,14)*np.tanh(r/18)*3-3*g(h-609,16)*s(-r/35))
  tint(m,1+w*(.12*cap-.11*g(h-558,10)*g(r,24)*f-.10*g(abs(r)-24,10)*g(h-579,24)*f-.22*g(h-510,11)-.22*g(h-687,20)))
 if n in [11,13,17,23]:
  # tuck waist inside lower hem, keep the twin stripes on the cloth
  ws=s((h-878)/102)*s((1040-h)/47)
  if n==23 or n==17:
   x*=1-.104*ws;b*=1-.135*ws
  if n==11:
   x*=1+.04*ws;b*=1+.065*ws
  if n==13:
   w=ws*s((u-143)/22)*s((929-h)/24)
   x*=1-.104*w;b*=1-.135*w
 if n==22:
  x-=side*(u-160)*(.11*g(h-404,102)+.045*g(h-488,36))
  b-=(b-17)*.09*g(h-400,92)
 m.vertices.foreach_set('co',(np.stack((x,b,h),1)*.001).astype('f').ravel());m.update()
for ob in sc.objects:
 if ob.type=='MESH':shape(ob)
for o in sc.objects:
 if o.name[:2] not in ('01','15'):continue
 bm=bmesh.new();bm.from_mesh(o.data)
 zone=[p for p in bm.verts if (1.45<p.co.z<1.516 or (p.co.y>.034 and 1.5<p.co.z<1.625))] if o.name.startswith('01') else [p for p in bm.verts if 1.10<p.co.z<1.27]
 for _ in range(5):bmesh.ops.smooth_vert(bm,verts=zone,factor=.45,use_axis_x=True,use_axis_y=True,use_axis_z=True)
 bm.to_mesh(o.data);bm.free();o.data.update()
sc.render.engine='CYCLES'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.export_scene.gltf(filepath='Master-V42.glb',export_format='GLB',use_visible=True,export_vertex_color='ACTIVE',export_animations=False,export_yup=True)
import json,struct
fn=cwd/'Master-V42.glb'
data=fn.read_bytes();end=20+struct.unpack_from('<I',data,12)[0]
doc=json.loads(data[20:end])
for mat in doc['materials']:
 if mat['name']=='Duvet':
  mat['alphaMode']='MASK';mat['alphaCutoff']=.46;mat['doubleSided']=True
js=json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode()
js+=b' '*(-len(js)%4)
fn.write_bytes(struct.pack('<4s4I',b'glTF',2,len(data)-end+20+len(js),len(js),0x4e4f534a)+js+data[end:])
bpy.ops.wm.save_as_mainfile(filepath=str(cwd/'Master-V42.blend'),compress=True)
