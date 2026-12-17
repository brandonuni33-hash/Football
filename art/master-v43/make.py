import os,bpy,numpy as np,bmesh
from pathlib import Path
cwd=Path.cwd()
sc=bpy.context.scene
sc.name='STP V4.3'
def s(x):
 t=np.clip(x,0,1);return t*t*(3-2*t)
def g(x,r):return np.exp(-(x/r)**2)
def ramp(x,pts,sigma=6):
 # piecewise Hermite-like transition by convolution
 return sum(np.interp(x+i*sigma,*zip(*pts))*w for i,w in zip(range(-2,3),[1,4,6,4,1]))/16
def iris_material():
 # Radial colour field on the front hemisphere, in mm in the player's frame.
 y,x=np.mgrid[-24:24:512j,-24:24:512j]
 r=np.hypot(x,y);phi=np.arctan2(y,x)
 fiber=(.52*np.sin(56*phi+1.6*r)+.27*np.cos(86*phi-r)+.21*np.cos(121*phi+r))
 light=s((3-y)/7)
 def mix(a,b,f):return a+(b-a)*f[...,None]
 amber=np.array([57,33,23])+light[...,None]*np.array([65,39,11])+fiber[...,None]*np.array([12,8,3])
 rgb=mix(np.array([18,13,16]),amber,s((r-2.37)/.32))
 rgb=mix(rgb,np.array([32,19,21]),s((r-4.44)/.91))
 sclera=np.array([211,195,181])*(.78+.22*s((4-y)/6))[...,None]
 rgb=mix(rgb,sclera,s((r-5.62)/.26))
 for X,Y,R,A in [(-1.9,2.1,1.02,1),(.98,-2.97,.45,.53)]:
  rgb=mix(rgb,np.array([255,254,248]),A*s((R-np.hypot(x-X,y-Y))/.22))
 img=bpy.data.images.new('STP Iris 43',512,512,alpha=False)
 pixels=np.ones((512,512,4),'f');pixels[:,:,:3]=rgb/255
 img.pixels.foreach_set(pixels.ravel());img.update();img.pack()
 mat=bpy.data.materials['Iris noisette'];tree=mat.node_tree
 b=tree.nodes.get('Principled BSDF');t=tree.nodes.new('ShaderNodeTexImage');t.image=img
 tree.links.new(t.outputs[0],b.inputs['Base Color'])
 b.inputs['Roughness'].default_value=.38
iris_material()
def hand(m,pts):
 # Isolate each digit below the webbing. Estimate its centreline from local
 # sections and enlarge the cross section, keeping the nail and pad together.
 z=pts[:,2];out=pts.copy()
 adj=[[] for i in z]
 for e in m.edges:
  i,j=e.vertices;adj[i].append(j);adj[j].append(i)
 for sign in (-1,1):
  mask=pts[:,0]*sign>0
  for cut,thumb in [(885,False),(913,True)]:
   allowed=set(np.flatnonzero(mask&(z<cut)))
   while allowed:
    group=[allowed.pop()]
    for i in group:
     for j in adj[i]:
      if j in allowed:allowed.remove(j);group.append(j)
    if len(group)<50 or (thumb and np.mean(abs(pts[group,0]))>370):continue
    v=pts[group];h=v[:,2]
    grid=np.arange(h.min(),cut+1,1)
    centers=[]
    for q in grid:
     ring=v[abs(h-q)<3.2,:2]
     if len(ring):centers.append([q,*((ring.min(0)+ring.max(0))/2)])
    ctr=np.stack([ramp(h,[(row[0],row[j])for row in centers],1.2) for j in (1,2)],1)
    w=s((cut-h)/(10 if thumb else 14))
    out[group,:2]+=(v[:,:2]-ctr)*(w*(.12 if thumb else .275))[:,None]
    if not thumb:
     out[group,1]+=s((cut-h)/31)*(ctr[:,1]+68)*.092
     out[group,0]+=sign*s((cut-h)/41)*(ctr[:,1]+68)*.16
     out[group,2]+=w*(cut-h)*.05
 # align wrist and palm along a less angular line and open the thumb.
 u=abs(pts[:,0]);sign=np.sign(pts[:,0])
 out[:,0]+=sign*(-8*s((997-z)/109)+5*s((966-z)/66)*s((380-u)/23)-3*g(z-892,16))
 out[:,1]+=s((960-z)/75)*(pts[:,1]+61)*.10
 # Taper about the moving arm axis. Narrow olecranon and forearm independently.
 cx=ramp(z,[(960,380),(985,373),(1020,351),(1060,328),(1100,303),(1140,279),(1180,255),(1220,235),(1260,214)])
 cy=ramp(z,[(960,-56),(1000,-43),(1040,-37),(1100,-26),(1150,-12),(1180,-4),(1220,-4),(1260,-1)])
 r=u-cx;d=pts[:,1]-cy
 # Project along the arm to avoid a horizontal groove in diagonal poses.
 q=z-.41*r+.14*d
 elbow=g(q-1172,29);belly=g(q-1114,40);lower=g(q-1044,48)
 w=s((z-963)/48)*s((1250-z)/38)
 out[:,0]+=sign*w*(r*(-.145*elbow+.027*belly-.062*lower-.034)+2.4*g(r-21,20)*belly-2*g(r+21,13)*lower)
 out[:,1]+=w*(d*(-.156*elbow-.054*lower-.055)+3.8*elbow*s(d/26)*g(r,19)-3*belly*s(-d/28)*g(r-15,16)+2.1*belly*s(-d/29)*g(r+11,8))
 out[:,0]+=sign*w*(-.144*r*g(q-1205,43)+.055*r*g(q-1160,30)-3*g(q-1197,25)*s(r/25))
 out[:,1]-=w*(.145*d*g(q-1208,33)-.044*d*g(q-1164,30))
 out[:,0]+=sign*(-6*g(z-895,20)+5*s((886-z)/60)-4*g(z-935,27))
 return out
def face(o,n,p):
 m=o.data;x,b,z=p.T.copy();u=abs(x);side=np.sign(x);a=s((-b-25)/38)
 if n==3:
  uv=m.uv_layers.new(name='Iris')
  xy=np.stack([.5+(x-side*30.45)/48,.5+(z-1627.42)/48],1)
  uv.data.foreach_set('uv',xy[[l.vertex_index for l in m.loops]].astype('f').ravel())
  uv.active_render=True;m.uv_layers.active=uv
  col=m.color_attributes.active_color.data
  c=np.ones((len(z),4),'f');c[:,:3]*=(1-.48*s((z-1626)/6)-.32*s((abs(u-31)-7)/9)-.11*s((1623-z)/5))[:,None]
  col.foreach_set('color',c.ravel())
 # Taller aperture and a small outer tilt, shared by lashes, globe and lids.
 eye=g(u-31,20)*g(z-1626,11)*a
 z+=eye*(.103*(z-1626)+.012*(u-31)-.28)
 x+=side*eye*(u-31)*.022
 if n!=1:return np.stack((x,b,z),1)
 # Compress the brow in texture space around its arch.
 uv=m.uv_layers['Portrait'].data
 st=np.array([v.uv[:] for v in uv])
 U=abs((st[:,0]-.5)*156);H=1498+202*st[:,1]
 line=ramp(U,[(0,1638),(12,1637.3),(25,1639.3),(31,1641.4),(40,1644.1),(46,1644.3),(56,1641.1)],1)
 t=H-line
 st[:,1]+=s((U-5)/6)*s((61-U)/9)*g(t,7.5)*(t*.82-.38)/202
 uv.foreach_set('uv',st.astype('f').ravel())
 # Refine angular jaw contour and the transition between cheek and temple.
 f=s((32-b)/75)
 x-=side*(s(u/44)*f*(4.4*g(z-1556,30)+2.4*g(z-1588,28)+2.1*g(z-1630,22)*s((u-42)/16))+2.6*s(u/24)*g(z-1534,16)*a)
 b+=a*(3.5*g(z-1604,15)*g(u-44,14)+1.4*g(z-1582,22)*g(u-34,20)+2.7*g(z-1564,16)*g(u,28))
 # Smooth dorsum into tip without flattening the nostrils.
 nose=g(u,13)*a
 b+=nose*(3.15*g(z-1593,6.1)+2.20*g(z-1608,9)+1.1*g(z-1600,17)-1.45*g(z-1624,8))
 x-=side*a*(1.8*g(u-14,7)*g(z-1592,10)+1.4*g(u-8,6)*g(z-1609,12))
 # Round the helix and give the ear a lighter, smaller lobe.
 ear=s((u-61)/14)*g(b,32)*s((z-1565)/20)*s((1653-z)/17)
 x-=side*ear*(4.4+1.6*g(z-1589,14))
 z+=ear*(1609-z)*.07
 b+=ear*(2.0-.12*b)
 # Raise the submental plane and push the front of upper neck back.
 k=s((-b-12)/32)*g(u,33)
 b+=k*(8.1*g(z-1508,18)*s((b+95)/31)+2.4*g(z-1528,18))
 z+=k*(6.4*g(z-1519,12)*g(b+66,25)+1.5*g(z-1530,18))
 x-=side*s(u/32)*g(z-1516,27)*2
 # Reduce baked highlights on the wings of the nose. Keep an upper lid shadow.
 col=m.color_attributes.active_color.data
 C=np.array([v.color[:] for v in col])
 shade=1-a*(.48*g(x+9,5.1)*g(z-1593,6.6)+.19*g(x-11,4.7)*g(z-1593,5.5)+.22*g(u-31,20)*g(z-1631,2.1))
 C[:,:3]*=shade[:,None];col.foreach_set('color',C.astype('f').ravel())
 return np.stack((x,b,z),1)
for o in sc.objects:
 if o.type!='MESH':continue
 n=int(o.name[:2]);m=o.data
 if n not in (1,3,4,15):continue
 p=np.array([v.co[:]for v in m.vertices])*1000
 q=hand(m,p) if n==15 else face(o,n,p)
 m.vertices.foreach_set('co',(q*.001).astype('f').ravel());m.update()
 if n==1 or n==15:
  bm=bmesh.new();bm.from_mesh(m)
  if n==1:
   zone=[v for v in bm.verts if (v.co.y<-.028 and 1.49<v.co.z<1.53) or (abs(v.co.x)>.039 and v.co.y<-.012 and 1.534<v.co.z<1.611) or (abs(v.co.x)>.065 and 1.58<v.co.z<1.638 and v.co.y>-.025)]
  else:zone=[v for v in bm.verts if 1.01<v.co.z<1.244 or .899<v.co.z<.983]
  if n==1:
   bridge=[v for v in bm.verts if 1.583<v.co.z<1.624 and abs(v.co.x)<.013 and v.co.y<-.102]
   for _ in range(4):bmesh.ops.smooth_vert(bm,verts=bridge,factor=.4,use_axis_x=True,use_axis_y=True,use_axis_z=True)
  for _ in range(4):bmesh.ops.smooth_vert(bm,verts=zone,factor=.38,use_axis_x=True,use_axis_y=True,use_axis_z=True)
  bm.to_mesh(m);bm.free();m.update()
sc.render.engine='CYCLES'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.export_scene.gltf(filepath='Master-V43.glb',export_format='GLB',use_visible=True,export_vertex_color='ACTIVE',export_animations=False,export_yup=True)
import json,struct
fn=cwd/'Master-V43.glb'
data=fn.read_bytes();end=20+struct.unpack_from('<I',data,12)[0]
doc=json.loads(data[20:end])
for mat in doc['materials']:
 if mat['name']=='Duvet':
  mat['alphaMode']='MASK';mat['alphaCutoff']=.46;mat['doubleSided']=True
js=json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode()
js+=b' '*(-len(js)%4)
fn.write_bytes(struct.pack('<4s4I',b'glTF',2,len(data)-end+20+len(js),len(js),0x4e4f534a)+js+data[end:])
bpy.ops.wm.save_as_mainfile(filepath=str(cwd/'Master-V43.blend'),compress=True)
