import os,sys,bpy,bmesh,numpy as np,math
from pathlib import Path
from mathutils import Vector
cwd=Path(__file__).resolve().parent
os.chdir(cwd);sys.path.insert(0,str(cwd))
sc=bpy.context.scene
# Remove preview-only cavity multiply before GLB export
for m in bpy.data.materials:
 if not m.use_nodes:continue
 tree=m.node_tree;bs=tree.nodes.get("Principled BSDF")
 if not bs:continue
 inp=bs.inputs["Base Color"]
 if inp.links and inp.links[0].from_node.type=="MIX_RGB":
  a=inp.links[0].from_node.inputs[1]
  tree.links.remove(inp.links[0])
  if a.links:tree.links.new(a.links[0].from_socket,inp)
  else:inp.default_value=a.default_value
sc.name='STP V3.1 HM08'
for ob in list(sc.objects):
 if ob.hide_render or int(ob.name[:2]) in [1,2,3,4,5,6,7,10,14,15,20,21,30]:
  bpy.data.objects.remove(ob,do_unlink=True)
from math import exp,sin,cos,pi
def ga(a,b,w,h):return exp(-(a/w)**2-(b/h)**2)
def smooth(t):
 t=min(1,max(0,t));return t*t*(3-2*t)
def mat(name,r):
 m=bpy.data.materials.new(name);m.use_nodes=True
 tree=m.node_tree;bs=tree.nodes.get('Principled BSDF')
 bs.inputs['Roughness'].default_value=r
 vc=tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='Tint'
 tree.links.new(vc.outputs[0],bs.inputs['Base Color'])
 return m
def color(o,fn):
 m=o.data
 c=m.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='POINT')
 rgb=np.array([fn(*vert.co) for vert in m.vertices])
 vals=np.column_stack([np.maximum(.001,rgb/255)**2.2,np.ones(len(rgb))]).astype('f')
 c.data.foreach_set('color',vals.ravel());m.color_attributes.active_color=c
 for poly in m.polygons:poly.use_smooth=True
plate=np.load("plate.npy")
def skin(x,b,y):
 z=-b;u=abs(x)
 base=np.array([199.,124.,87.])
 if y<1.4:return base
 base+=np.array([10,-5,-3])*ga(u-.043,y-1.6,.019,.016)
 base+=np.array([1.,.96,.79])*(-34*ga(u-.033,y-1.628,.024,.011)-22*ga(u-.009,y-1.585,.006,.003)+12*ga(u-.037,y-1.648,.028,.009))
 base+=np.array([-18,-36,-23])*ga(u,y-1.564,.021,.008)*smooth((z-.085)/.009)
 base+=np.array([2,-12,-6])*smooth((u-.062)/.01)*smooth((.038-z)/.02)
 fade=smooth((y-1.627-min(.056,max(-.041,z)*.75))/.041)*smooth((.071-z)/.023)
 # colour sampling in canonical facial coordinates
 px=int(509+x*840);py=round(np.interp(y,[1.507,1.534,1.559,1.583,1.625,1.644,1.683],[238,225,204,182,150,134,103]))
 source=plate[py,px].astype(float)
 tint=smooth((z-.035)/.041)*smooth((1.688-y)/.016)*smooth((y-1.505)/.029)
 tint*=1-.99*smooth((.013-abs(y-1.625))/.007)*smooth((u-.008)/.009)
 tint*=1-.98*smooth((.012-abs(y-1.643))/.006)*smooth((u-.009)/.008)
 tint*=smooth((y-1.525)/.034)*smooth((.066-u)/.021)
 base+=(source-base)*tint*.51
 base+=np.array([-8,-19,-10])*ga(u,y-1.56,.022,.005)
 base+=np.array([5,-6,-2])*ga(u-.04,y-1.607,.019,.012)
 base-=ga(u-.032,y-1.63,.023,.0023)*np.array([49,42,37])
 base-=ga(u,y-1.557,.022,.0013)*np.array([26,25,24])
 base=np.array([199.,124.,87.])+(base-[199.,124.,87.])*smooth((z+.036)/.046)
 return base*(1-fade)+np.array([21,17,18])*fade
def obj(name,p,f,uv,m):
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(p.tolist(),[],f.tolist());mesh.update()
 mesh.uv_layers.new(name='HM08').data.foreach_set('uv',np.asarray(uv,'f').ravel())
 o=bpy.data.objects.new(name,mesh);sc.collection.objects.link(o);mesh.materials.append(m)
 return o
q=np.load('shape.npz')
P=q['p'][:,[0,2,1]]*[1,-1,1]
material=mat('Peau HM08',.56)
full=obj('14 • Gabarit',P,q['f'],q['uv'],material)
color(full,skin);full.hide_render=True;full.hide_viewport=True
for i,k in enumerate(['01 • Portrait','15 • Bras et mains','21 • Jambes'],1):
 mask=q['keep']&(q['region'][q['f'][:,0]]==i)
 used,ind=np.unique(q['f'][mask],return_inverse=True)
 ob=obj(k,P[used],ind.reshape(-1,4),q['uv'][mask],material)
 bpy.context.view_layer.objects.active=ob
 sub=ob.modifiers.new('Finition','SUBSURF');sub.levels=1
 bpy.ops.object.modifier_apply(modifier=sub.name)
 if i==1:
  bm=bmesh.new();bm.from_mesh(ob.data)
  for step in range(22):
   zone=[v for v in bm.verts if v.co.z<1.498+.05*smooth((v.co.y+.044)/.064)-step*.0015]
   bmesh.ops.smooth_vert(bm,verts=zone,factor=.49,use_axis_x=True,use_axis_y=True,use_axis_z=True)
  bm.to_mesh(ob.data);bm.free();ob.data.update()
 color(ob,skin)
 if i==1:
  head=ob
  # Preserve original UV0, add separate mapping for the macro-derived complexion
  mesh=ob.data
  uv=mesh.uv_layers.new(name='Portrait')
  pigment=material.copy();pigment.name='A01 • Teint'
  mesh.materials[0]=pigment
  tree=pigment.node_tree;bs=tree.nodes.get('Principled BSDF')
  n=tree.nodes.new('ShaderNodeTexImage');n.image=bpy.data.images.load(str(cwd/'Complexion.png'));n.image.pack()
  uvn=tree.nodes.new('ShaderNodeUVMap');uvn.uv_map='Portrait'
  tree.links.new(uvn.outputs[0],n.inputs[0]);tree.links.new(n.outputs[0],bs.inputs['Base Color'])
  coords=[];attr=mesh.color_attributes['Tint']
  for v in mesh.vertices:
   x,b,y=v.co;u=abs(x);z=-b
   t=smooth((z-.024)/.028)*smooth((y-1.49)/.03)
   coords.append((.5+x/.156,(y-1.498)/.202) if z>0 else (.995 if x>0 else .005,(y-1.498)/.202))
   c=attr.data[v.index]
   ratio=np.array(c.color[:3])/(np.array([201.,128.,89.])/255)**2.2
   rgb=t*np.ones(3)+(1-t)*ratio
   rgb*=1-t*(.55*ga(u-.009,y-1.589,.004,.0023)+.34*ga(u-.032,y-1.628,.024,.009))
   c.color=list(np.clip(rgb,0,1))+[1.]
  uv.data.foreach_set('uv',np.asarray([coords[l.vertex_index] if poly.center.y<-.020 else (.001,.001) for poly in mesh.polygons for l in [mesh.loops[j] for j in poly.loop_indices]],'f').ravel())
  mesh.uv_layers.active=uv;uv.active_render=True
# Swept eyebrow ridges follow actual projected surface
brows=mat('Sourcils',.72)
for S in [-1,1]:
 pts=[];faces=[]
 for i in range(44):
  t=i/43
  x=S*(.010+.045*t);y=1.6352+.0108*t+.49e-3*S*t-.005*smooth((t-.76)/.25)
  for j in range(9):
   h=j/4-1
   yy=y+.00362*h*(.37+.63*min(1,t*12))*(1-t**6)
   pt=head.ray_cast((x,-.21,yy),(0,1,0))[1]
   pts.append((x,pt.y-.0005-.001*(1-h*h),yy))
   if i*j:
    k=i*9+j;faces.append([k-10,k-1,k,k-9][::S])
 o=obj('05 • Sourcil '+str(S),np.array(pts),np.array(faces),np.zeros((len(faces),4,2)),brows)
 color(o,lambda x,y,z:[28,19,17])
# Trace the superior eyelid along the depth discontinuity.
for S in [-1,1]:
 pts=[];faces=[]
 for x in np.linspace(.016,.046,72):
  lips=[]
  for y in np.arange(1.634,1.617,-.00015):
   loc=head.ray_cast((x*S,-.21,y),(0,1,0))[1]
   if loc.y>-.060:break
   lips.append(loc)
  if not lips or y<=1.619:continue
  pt=lips[-1]
  scale=abs(math.sin(pi*(x-.016)/.030))**.45
  for j in range(6):
   t=2*pi*j/6
   pts.append((x*S,pt.y-.00015+.00057*cos(t),pt.z+.00018+.00069*scale*sin(t)))
   if len(pts)>6:
    k=len(pts)-1;b=k+1 if j<5 else k-5
    faces.append([k-6,k,b,b-6][::-S])
 o=obj('04 • Cils '+str(S),np.array(pts),np.array(faces),np.zeros((len(faces),4,2)),brows)
 color(o,lambda x,y,z:[50,28,21])
eye=mat('Iris noisette',.39)
for S in [-1,1]:
 cx=S*.0309;cy=1.6261;cz=.0601
 bpy.ops.mesh.primitive_uv_sphere_add(segments=80,ring_count=48,radius=1)
 o=bpy.context.object;o.name='03 • Œil '+('G' if S>0 else 'D')
 for a in o.data.vertices:
  x,b,y=a.co;a.co=Vector((cx+.0187*x,-cz+.016*b+S*x*.0046,cy+.015*y))
 o.data.materials.append(eye)
 def iris(x,b,y):
  X=x-cx+S*.00068;Y=y-cy-.00085;d=math.hypot(X,Y)
  t=smooth((d-.007)/.00065)
  rgb=np.array([65,36,19])*smooth((d-.00338)/.0006)*smooth((.007-d)/.001)+[14,10,8]
  return rgb*(1-t)+np.array([202,181,165])*t*(.68+.32*smooth((.003-Y)/.006))+390*ga(X+.0019,Y-.002,.00115,.00115)
 color(o,iris)
from mathutils.bvhtree import BVHTree
# Local ambient occlusion on the new skin, kept in the tint layer.
obs=[x for x in sc.objects if not x.hide_render and x.name[:2] in ['01','15','21','11','12','16','08','03','23','22']]
pts=[];polys=[]
for x in obs:
 off=len(pts)
 pts.extend(v.co for v in x.data.vertices)
 polys.extend(tuple(off+i for i in f.vertices) for f in x.data.polygons)
tree=BVHTree.FromPolygons(pts,polys)
for ob in obs:
 if ob.name[:2] not in ['01','15','21']:continue
 m=ob.data
 n=7 if os.getenv("FAST") else 26;dirs=[]
 for i in range(n):
  t=i*2.39996;u=(i+.5)/n
  dirs.append(Vector((cos(t)*math.sqrt(1-u),sin(t)*math.sqrt(1-u),math.sqrt(u))))
 attr=m.color_attributes['Tint']
 for v in m.vertices:
  rot=v.normal.to_track_quat('Z','Y')
  org=v.co+.00024*v.normal
  r=.017 if ob.name.startswith('01') else .035
  occ=sum(1-(tree.ray_cast(org,rot@a,r)[3] or r)/r for a in dirs)/n
  c=attr.data[v.index];rgb=c.color[:3]
  c.color=[f*max(.19,1-1.24*occ) for f in rgb]+[1.]
sc.render.engine='CYCLES'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.export_scene.gltf(filepath='Master-V31.glb',export_format='GLB',use_visible=True,export_vertex_color='ACTIVE',export_animations=False,export_yup=True)
import json,struct
fn=cwd/'Master-V31.glb'
data=fn.read_bytes();end=20+struct.unpack_from('<I',data,12)[0]
doc=json.loads(data[20:end])
for mat in doc['materials']:
 if mat['name']=='Duvet':
  mat['alphaMode']='MASK';mat['alphaCutoff']=.46;mat['doubleSided']=True
js=json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode()
js+=b' '*(-len(js)%4)
fn.write_bytes(struct.pack('<4s4I',b'glTF',2,len(data)-end+20+len(js),len(js),0x4e4f534a)+js+data[end:])
bpy.ops.wm.save_as_mainfile(filepath=str(cwd/'Master-V31.blend'),compress=True)
