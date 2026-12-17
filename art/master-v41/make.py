import os,bpy,numpy as np
from pathlib import Path
cwd=Path.cwd()
sc=bpy.context.scene
sc.name='STP V4.1'
def s(x):
 t=np.clip(x,0,1);return t*t*(3-2*t)
def g(x,r):return np.exp(-(x/r)**2)
def shape(o):
 n=int(o.name[:2]);m=o.data
 if n not in [1,3,4,8,9,14,15,21,22]:return
 a=np.array([v.co[:] for v in m.vertices])*1000
 x,b,h=a.T.copy();u=abs(x);side=np.sign(x)
 if n in [1,3,4,8,9,14]:
  # Project the middle face as one unit including lashes and eyes.
  b-=9*s((h-1506)/32)*s((15-b)/72)*s((1698-h)/49)
  if n in [1,14]:
   front=s((8-b)/45)
   b+=front*(11*g(h-1485,59)+2.9*g(h-1511,16)-3*g(h-1495,13)*g(x,12))*s((h-1419)/40)
   b-=s(b/44)*(14*g(h-1540,38)+5*g(h-1507,52))*s((h-1440)/35)
   x-=side*(4*g(h-1501,41)*s(u/44)*s((b+70)/32)+5.5*g(h-1606,33)*g(b-35,12)*s((u-42)/22))
   x-=side*3*s((u-68)/13)*g(h-1617,26)
   h+=3.8*g(h-1517,10)*g(b+64,23)
 if n in [15,14]:
  arm=s((u-168)/39)*s((h-953)/53)*s((1244-h)/43)
  cx=np.interp(h,[975,1000,1050,1100,1150,1200,1250],[369,360,337,310,278,251,230])
  cy=np.interp(h,[975,1050,1150,1200,1250],[-54,-32,-16,3,14])
  r=u-cx;d=b-cy
  x+=side*r*arm*(.12*g(h-1195,60)+.11*g(h-1097,67)+.075)
  b+=arm*(d*.12-6*g(h-1184,43)*s(-d/25)+4*g(h-1200,47)*s(d/23)-4*g(h-1091,55)*s(-d/24))
 if n in [21,14]:
  leg=s((h-505)/62)*s((724-h)/78)
  r=u-np.interp(h,[510,550,600,650,700],[153,138,119,110,104])
  x+=side*leg*(r*(.18+.08*g(h-660,78))+3*s(r/29)*g(h-636,45)-2*s(-r/31)*g(h-599,50)+5*g(h-580,53))
  b+=leg*(.055*b-5*g(h-628,42)*s(-b/50)+6*g(h-639,63)*s(b/35))
 if n==22:
  cx=np.interp(h,[150,250,350,400,475,540],[186,180,171,165,153,146])
  x+=side*(u-cx)*(.095*g(h-360,86)+.05*g(h-490,43)+.05*g(h-258,89))
  b+=(b-19)*.13*g(h-358,75)
  h-=15*s((h-418)/96)
  x+=side*5*s((h-408)/84)
 m.vertices.foreach_set('co',(np.stack((x,b,h),1)*.001).astype('f').ravel());m.update()
for ob in sc.objects:
 if ob.type=='MESH':shape(ob)
import bmesh
head=next(o for o in sc.objects if o.name.startswith("01"))
bm=bmesh.new();bm.from_mesh(head.data)
zone=[v for v in bm.verts if 1.455<v.co.z<1.516 and v.co.y<-.024]
for i in range(4):bmesh.ops.smooth_vert(bm,verts=zone,factor=.43,use_axis_x=True,use_axis_y=True,use_axis_z=True)
bm.to_mesh(head.data);bm.free();head.data.update()
sc.render.engine='CYCLES'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.export_scene.gltf(filepath='Master-V41.glb',export_format='GLB',use_visible=True,export_vertex_color='ACTIVE',export_animations=False,export_yup=True)
import json,struct
fn=cwd/'Master-V41.glb'
data=fn.read_bytes();end=20+struct.unpack_from('<I',data,12)[0]
doc=json.loads(data[20:end])
for mat in doc['materials']:
 if mat['name']=='Duvet':
  mat['alphaMode']='MASK';mat['alphaCutoff']=.46;mat['doubleSided']=True
js=json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode()
js+=b' '*(-len(js)%4)
fn.write_bytes(struct.pack('<4s4I',b'glTF',2,len(data)-end+20+len(js),len(js),0x4e4f534a)+js+data[end:])
bpy.ops.wm.save_as_mainfile(filepath=str(cwd/'Master-V41.blend'),compress=True)
