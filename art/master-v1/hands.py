"""Close the wrist, palm, interdigital webs and thenar opening on one cage."""
import bmesh
def weld(mesh):
 bm=bmesh.new()
 bm.from_mesh(mesh)
 bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.000002)
 bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
 # The top of the arm underneath the shirt has a cap. No open wrist boundaries.
 smoothing=[v for v in bm.verts if .905<v.co.z<1.005]
 for _ in range(3):bmesh.ops.smooth_vert(bm,verts=smoothing,factor=.41,use_axis_x=True,use_axis_y=True,use_axis_z=True)
 bm.to_mesh(mesh)
 bm.free()
