import os,bpy,bmesh,json,sys
from mathutils.bvhtree import BVHTree
from pathlib import Path
from itertools import combinations
output=Path(sys.argv[-1])
scene=bpy.context.scene
d={};results={};between={}
for o in scene.objects:
 if o.hide_render or o.type!='MESH':continue
 k=o.name;bm=bmesh.new();bm.from_mesh(o.data);bm.normal_update()
 bmesh.ops.triangulate(bm,faces=list(bm.faces))
 bm.faces.ensure_lookup_table()
 tree=BVHTree.FromBMesh(bm)
 d[k]=tree
 issues=[(i,j) for i,j in tree.overlap(tree) if i<j and not set(bm.faces[i].verts).intersection(bm.faces[j].verts)]
 results[k]={'edges_open':sum(e.is_boundary for e in bm.edges),'nonmanifold_internal':sum(not e.is_manifold and not e.is_boundary for e in bm.edges),'flipped':sum(e.is_manifold and not e.is_contiguous for e in bm.edges),'overlapping_tri_pairs':len(issues),'near_zero_area':sum(f.calc_area()<1.e-14 for f in bm.faces)}
 if k.startswith(('15 ','01 ')):
  print(k,results[k])
  for i,j in issues[:5]:print(bm.faces[i].calc_center_median(),bm.faces[j].calc_center_median())
 bm.free()
for i,j in combinations(d,2):
 pairs=d[i].overlap(d[j])
 if pairs:between[i+' × '+j]=len(pairs)
output.write_text(json.dumps({'within':results,'between':between},ensure_ascii=False,indent=2))
