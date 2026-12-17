"""Close the wrist, palm, interdigital webs and thenar opening on one cage."""
import bmesh
def weld(mesh):
 bm=bmesh.new()
 bm.from_mesh(mesh)
 bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.000002)
 bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
 # The top of the arm underneath the shirt has a cap. No open wrist boundaries.
 smoothing=[v for v in bm.verts if .905<v.co.z<1.005]
 for _ in range(7):bmesh.ops.smooth_vert(bm,verts=smoothing,factor=.41,use_axis_x=True,use_axis_y=True,use_axis_z=True)
 bm.to_mesh(mesh)
 bm.free()

def untangle(bm):
 """Local relaxation only at actual collisions and their one-ring."""
 from mathutils.bvhtree import BVHTree
 for _ in range(16):
  probe=bm.copy();bmesh.ops.triangulate(probe,faces=list(probe.faces))
  probe.faces.ensure_lookup_table();probe.verts.index_update()
  tree=BVHTree.FromBMesh(probe)
  indices=set()
  for i,j in tree.overlap(tree):
   if i>=j:continue
   a,b=probe.faces[i],probe.faces[j]
   if set(a.verts).intersection(b.verts):continue
   for f in (a,b):indices.update(v.index for v in f.verts)
  probe.free()
  if not indices:break
  bm.verts.ensure_lookup_table()
  verts={bm.verts[i] for i in indices}
  near={e.other_vert(v) for v in verts for e in v.link_edges}
  for factor,group in ((.42,near|verts),(.66,verts),(.58,verts)):
   bmesh.ops.smooth_vert(bm,verts=sorted(group,key=lambda v:v.index),factor=factor,use_axis_x=True,use_axis_y=True,use_axis_z=True)
 bm.normal_update()
