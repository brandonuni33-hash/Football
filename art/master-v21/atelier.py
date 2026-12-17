import os,bpy,pickle,math,sys
from pathlib import Path
from collections import defaultdict
import numpy as np
cwd=Path(__file__).resolve().parent
os.chdir(cwd)
sys.path.insert(0,str(cwd))
from hands import weld,untangle
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.name='STREET TO PRO   /   Atelier V2'
atlas=bpy.data.images.load(str(cwd/'Atlas.png'));atlas.pack()
def embedded(name):
 img=bpy.data.images.load(str(cwd/name));img.pack()
 return img
fibres=embedded('Fibre.png')
strands=embedded('Duvet.png')
pores=embedded('Peau.png');pores.colorspace_settings.name='Non-Color'

mats={}
def material(name,color,roughness,metal=0):
 mat=bpy.data.materials.new(name);mat.use_nodes=True;mats[name]=mat
 tree=mat.node_tree
 b=tree.nodes.get('Principled BSDF')
 if color:
  rgb=[(int(color[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1.]
  b.inputs['Base Color'].default_value=rgb;mat.diffuse_color=rgb
 else:
  n=tree.nodes.new('ShaderNodeTexImage');n.image={'Fibre':fibres,'Duvet':strands}.get(name,atlas);n.location=(-550,280)
  tree.links.new(n.outputs['Color'],b.inputs[0])
 b.inputs['Roughness'].default_value=roughness
 b.inputs['Metallic'].default_value=metal
 mat.use_backface_culling=name not in ('Duvet','Tissu','Côtelé')
 if name in ['Derme','Cou']:
  r=tree.nodes.new('ShaderNodeTexImage');r.image=pores;r.location=(-780,-180)
  sep=tree.nodes.new('ShaderNodeSeparateColor');sep.location=(-350,-160)
  tree.links.new(r.outputs['Color'],sep.inputs['Color'])
  tree.links.new(sep.outputs['Green'],b.inputs['Roughness'])
 if name=='Duvet':
  tree.links.new(n.outputs['Alpha'],b.inputs['Alpha'])
  mat.surface_render_method='DITHERED'

for k,col,r in [('Fibre',None,.515),('Duvet',None,.73),('Cou',None,.65),('Cornée',None,.49),('Derme',None,.62),('Peau','C88360',.6),('Cuir',None,.44),('Tissu',None,.86),('Ongle','D99678',.44),('Conque','9D533E',.8),('Ombre','5D241A',.8),('Racines','161318',.81),('Ébène','131217',.68),('Mèche','1B181D',.64),('Porcelaine','E8D9CA',.29),('Cils','211915',.79),('Iris','553327',.28),('Pupille','100A0A',.27),('Reflet','FFFAEE',.17),('Bouche','66352D',.78),('Côtelé','1C1C24',.8),('Fil','414049',.74),('Ivoire','E8E7DF',.65),('Gomme','18171B',.49),('Lacet','17161B',.67),('Stud','222226',.34),('Argent','ACA7A1',.4)]:
 material(k,col,r,.43 if k in ['Argent','Stud'] else 0)
batches=defaultdict(list)
with open('surfaces.bin','rb') as fp:
 for name,mat,p,uv,rev,cap in pickle.load(fp):
  batches[name].append((mat,p,uv,rev,cap))
height=max(1478-p[...,1].min() for rows in batches.values() for _,p,_,_,_ in rows)
categories=['01   /   Portrait','02   /   Coiffure','03   /   Anatomie','04   /   Tenue','05   /   Crampons']
collections=[]
for key in categories:
 c=bpy.data.collections.new(key);sc.collection.children.link(c);collections.append(c)
for name,rows in batches.items():
 verts=[];faces=[];coords=[];slots=[];idx=[]
 isarm=name.startswith("15 ")
 fingers=[]
 for index,(mat,p,uv,rev,cap) in enumerate(rows):
  if mat not in slots:slots.append(mat)
  if isarm and index==0:
   p=p[12:];uv=uv[12:]
  if name.startswith('21 '):
   p=p[14:36];uv=uv[14:36]
  h,n,_=p.shape
  start=len(verts)
  vtx=(p.reshape(-1,3)[:,[0,2,1]]-[509,0,1478])*[1,-1,-1]*(1.77/float(height))
  verts.extend(vtx.tolist())
  grid=np.arange(h*n).reshape(h,n)+start
  if cap!='open':grid=np.column_stack([grid,grid[:,0]])
  if isarm and 1<=index<=4:
   fingers.append(grid[0])
  for j in range(h-1):
   for i in range(n-(cap=='open')):
    if name.startswith('01 ') and index==0 and 55<=j<75 and (26<=i<30 or 82<=i<86):continue
    if isarm and index==5 and 6<=j<12 and 12<=i<20:continue
    corners=((j,i),(j+1,i),(j+1,i+1),(j,i+1))
    if rev: corners=corners[::-1]
    faces.append([grid[q] for q in corners])
    coords.extend([uv[q] for q in corners]);idx.append(slots.index(mat))
  if cap!='open' and (cap or name.startswith('01 ')):
   for j in [0,h-1]:
    if name.startswith('01 ') and (j==0)!=(index==0):continue
    if name.startswith('03 ') and j!=0:continue
    if isarm and ((index==0 and j!=0) or (index>0 and j==0)):continue
    indices=list(range(n))
    if (j==0)==rev:indices.reverse()
    faces.append(list(grid[j,indices]));idx.append(slots.index(mat))
    cx,cy=uv[j].mean(axis=0)
    coords.extend([(cx+.00016*math.sin(2*math.pi*i/n),cy+.00016*math.cos(2*math.pi*i/n)) for i in indices])
 if isarm:
  for i in range(3):
   for j in range(4):
    a,b=fingers[i+1],fingers[i]
    faces.append([a[6+j],a[7+j],b[(1-j)%16],b[(2-j)%16]])
    coords.extend([(0,0),(.1,0),(.1,.1),(0,.1)]);idx.append(slots.index("Peau"))
 mesh=bpy.data.meshes.new(name)
 mesh.from_pydata(verts,[],faces)
 for key in slots:mesh.materials.append(mats[key])
 mesh.polygons.foreach_set('material_index',np.array(idx,dtype='i'))
 mesh.polygons.foreach_set('use_smooth',np.ones(len(idx),dtype='?'))
 data=np.array(coords,'f');data[:,1]=1-data[:,1]
 mesh.uv_layers.new(name='Atlas').data.foreach_set('uv',data.ravel())
 if isarm:weld(mesh)
 if name.startswith(('01 ','12 ','11 ','15 ','16 ','22 ','23 ')):
  import bmesh
  bm=bmesh.new();bm.from_mesh(mesh)
  bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.000001)
  bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
  bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
  if name.startswith('01 '):
   # Weighted diffusion, smoothly tapered away from cheek, nape and jaw.
   bm.verts.index_update()
   pos=np.array([v.co[:] for v in bm.verts])
   X,Y,Z=pos.T;X=abs(X)
   def ramp(t):
    t=np.clip(t,0,1);return t*t*(3-2*t)
   w=ramp((Z-1.446)/.045)*ramp((1.603-Z)/.061)*ramp((Y+.107)/.054)
   w*=1-ramp((X-.053)/.012)*ramp((Z-1.558)/.018)
   w=np.maximum(w,.026*ramp((Z-1.54)/.03)*ramp((1.66-Z)/.026)*ramp((X-.056)/.009)*ramp((.032-abs(Y))/.01))
   pairs=np.array([[v.index for v in e.verts] for e in bm.edges])
   a,b=np.vstack((pairs,pairs[:,::-1])).T
   count=np.bincount(a)
   for _ in range(66):
    for axis in pos.T:axis+=.54*w*(np.bincount(a,weights=axis[b])/count-axis)
   # Compress the outer ear and tuck the lobule without moving the seam separately.
   loss=ramp((abs(X)-.054)/.030)*ramp((.033-abs(Y))/.015)*ramp((1.66-Z)/.034)*(.0029+.0092*ramp((1.606-Z)/.034))
   pos[:,0]-=np.sign(pos[:,0])*loss
   for v in bm.verts:v.co=pos[v.index]
   assert all(e.is_manifold for e in bm.edges),sum(not e.is_manifold for e in bm.edges)
  if name.startswith(('01 ','15 ')):untangle(bm)
  bm.to_mesh(mesh);bm.free()
 mesh.update()
 ob=bpy.data.objects.new(name,mesh)
 k=int(name[:2]);collections[0 if k<=7 else 1 if k<10 else 2 if k in [10,14,15,18,19,20,21,30] else 3 if k<24 else 4].objects.link(ob)
 if k in [14,30]:ob.hide_render=True;ob.hide_viewport=True
import sys
sys.path.insert(0,str(cwd))
from occlusion import bake
if not os.environ.get("FAST"):bake(sc)
sc.unit_settings.system='METRIC'
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  space=area.spaces.active;space.overlay.show_overlays=False
  space.shading.type='MATERIAL'
  space.region_3d.view_distance=2.6
  space.region_3d.view_location=(0,0,.9)
  space.region_3d.view_rotation=(.7071068,.7071068,0,0)
bpy.context.preferences.filepaths.save_version=0

bpy.ops.export_scene.gltf(filepath=str(cwd/'Master-V21.glb'),export_format='GLB',use_visible=True,export_vertex_color='ACTIVE',export_animations=False,export_yup=True)

# Three.js discards the transparent gaps between fibres with a depth-writing
# alpha test. No sorting of translucent strips in motion.
import json,struct
fn=cwd/'Master-V21.glb'
data=fn.read_bytes();end=20+struct.unpack_from('<I',data,12)[0]
doc=json.loads(data[20:end])
for mat in doc['materials']:
 if mat['name']=='Duvet':
  mat['alphaMode']='MASK';mat['alphaCutoff']=.46;mat['doubleSided']=True
js=json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode()
js+=b' '*(-len(js)%4)
fn.write_bytes(struct.pack('<4s4I',b'glTF',2,len(data)-end+20+len(js),len(js),0x4e4f534a)+js+data[end:])
if not os.environ.get('FAST'):
 for mat in mats.values():
  tree=mat.node_tree
  bs=tree.nodes.get('Principled BSDF')
  col=tree.nodes.new('ShaderNodeVertexColor');col.layer_name='Cavity';col.location=(-550,-100)
  mix=tree.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1;mix.location=(-200,200)
  base=bs.inputs['Base Color']
  if base.links:tree.links.new(base.links[0].from_socket,mix.inputs[1])
  else:mix.inputs[1].default_value=base.default_value
  tree.links.new(col.outputs[0],mix.inputs[2])
  tree.links.new(mix.outputs[0],base)
bpy.ops.wm.save_as_mainfile(filepath=str(cwd/'Master-V21.blend'),compress=True)
