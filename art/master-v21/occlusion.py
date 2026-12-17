import math,numpy as np
# Blender BVH. Vertex occlusion, limited to a local radius so the lab can relight the mesh.
import mathutils
from mathutils.bvhtree import BVHTree
from mathutils import Vector
def bake(scene):
 visible=[o for o in scene.objects if not o.hide_render]
 points=[];polys=[]
 for o in visible:
  off=len(points)
  points.extend(v.co for v in o.data.vertices)
  polys.extend(tuple(off+i for i in f.vertices) for f in o.data.polygons)
 tree=BVHTree.FromPolygons(points,polys)
 for o in visible:
  mesh=o.data
  k=int(o.name[:2])
  samples=12 if k==9 else 34
  rad=.024 if k<=9 else .065
  rays=[]
  for j in range(samples):
   z=(j+.5)/samples;t=j*2.39996323
   rays.append(Vector((math.sqrt(1-z)*math.cos(t),math.sqrt(1-z)*math.sin(t),math.sqrt(z))))
  vals=[]
  for v in mesh.vertices:
   n=v.normal;origin=v.co+n*.00032
   rot=n.to_track_quat('Z','Y')
   occ=0.
   for r in rays:
    d=tree.ray_cast(origin,rot@r,rad)[3]
    if d:occ+=1-d/rad
   vals.append(occ/samples)
  edges=np.empty(len(mesh.edges)*2,dtype='i')
  mesh.edges.foreach_get('vertices',edges)
  a=np.concatenate((edges[::2],edges[1::2]))
  b=np.concatenate((edges[1::2],edges[::2]))
  vals=np.array(vals)
  for _ in range(2):
   vals=.42*vals+.58*np.bincount(a,weights=vals[b],minlength=len(vals))/np.maximum(np.bincount(a,minlength=len(vals)),1)
  ao=np.clip(1-vals*(.29 if k in [3,4,5,7] else 1.28),.19,1)
  attr=mesh.color_attributes.new(name='Cavity',type='BYTE_COLOR',domain='POINT')
  colors=np.column_stack([ao,ao,ao,np.ones(len(ao))]).astype('f')
  attr.data.foreach_set('color',colors.ravel())
  mesh.color_attributes.active_color=attr
