import os,bpy,pickle,math,sys
from pathlib import Path
from collections import defaultdict
import numpy as np
cwd=Path(__file__).resolve().parent
os.chdir(cwd)
sys.path.insert(0,str(cwd))
from hands import weld
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.name='STREET TO PRO   /   Atelier A01'
atlas=bpy.data.images.load(str(cwd/'Atlas.png'));atlas.pack()
mats={}
def material(name,color,roughness,metal=0):
 mat=bpy.data.materials.new(name);mat.use_nodes=True;mats[name]=mat
 tree=mat.node_tree
 b=tree.nodes.get('Principled BSDF')
 if color:
  rgb=[(int(color[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1.]
  b.inputs['Base Color'].default_value=rgb;mat.diffuse_color=rgb
 else:
  n=tree.nodes.new('ShaderNodeTexImage');n.image=atlas;n.location=(-550,280)
  tree.links.new(n.outputs['Color'],b.inputs[0])
 b.inputs['Roughness'].default_value=roughness
 b.inputs['Metallic'].default_value=metal
 mat.use_backface_culling=True
for k,col,r in [('Cornée',None,.32),('Derme',None,.62),('Peau','C58260',.6),('Cuir',None,.44),('Tissu',None,.86),('Ongle','D99678',.44),('Conque','9D533E',.8),('Ombre','5D241A',.8),('Racines','161318',.81),('Ébène','131217',.68),('Mèche','1B181D',.64),('Porcelaine','E8D9CA',.29),('Cils','1A1111',.79),('Iris','553327',.28),('Pupille','100A0A',.27),('Reflet','FFFAEE',.17),('Bouche','66352D',.78),('Côtelé','1C1C24',.8),('Fil','414049',.74),('Ivoire','E8E7DF',.65),('Gomme','18171B',.49),('Lacet','17161B',.67),('Stud','222226',.34),('Argent','ACA7A1',.4)]:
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
  h,n,_=p.shape
  start=len(verts)
  vtx=(p.reshape(-1,3)[:,[0,2,1]]-[509,0,1478])*[1,-1,-1]*(1.77/float(height))
  verts.extend(vtx.tolist())
  grid=np.arange(h*n).reshape(h,n)+start
  grid=np.column_stack([grid,grid[:,0]])
  if isarm and 1<=index<=4:
   fingers.append(grid[0])
  for j in range(h-1):
   for i in range(n):
    if isarm and index==5 and 6<=j<12 and 12<=i<20:continue
    corners=((j,i),(j+1,i),(j+1,i+1),(j,i+1))
    if rev: corners=corners[::-1]
    faces.append([grid[q] for q in corners])
    coords.extend([uv[q] for q in corners]);idx.append(slots.index(mat))
  if cap:
   for j in [0,h-1]:
    if isarm and ((index==0 and j!=0) or (index>0 and j==0)):continue
    indices=list(range(n))
    if (j==0)==rev:indices.reverse()
    faces.append(list(grid[j,indices]));idx.append(slots.index(mat))
    coords.extend([(0.005+.001*math.sin(2*math.pi*i/n),.999+.0004*math.cos(2*math.pi*i/n)) for i in indices])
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

bpy.ops.export_scene.gltf(filepath=str(cwd/'Master-A.glb'),export_format='GLB',use_visible=True,export_vertex_color='ACTIVE',export_animations=False,export_yup=True)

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
bpy.ops.wm.save_as_mainfile(filepath=str(cwd/'Master-A.blend'),compress=True)
