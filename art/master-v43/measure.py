"""Section measurements on the production meshes in neutral pose (mm)."""
import bpy,json,numpy as np
from pathlib import Path
from mathutils import Vector
def section(m,h):
 v=np.array([p.co[:]for p in m.vertices])*1000
 a,b=v[np.array([e.vertices[:]for e in m.edges])].transpose(1,0,2)
 k=(a[:,2]>h)!=(b[:,2]>h)
 p=a[k]+(b[k]-a[k])*((h-a[k,2])/(b[k,2]-a[k,2]))[:,None]
 return p[p[:,0]>0,:2]
def stats():
 face=next(o.data for o in bpy.context.scene.objects if o.name.startswith('01'))
 arm=next(o.data for o in bpy.context.scene.objects if o.name.startswith('15'))
 result={}
 for h in [1040,1110,1170,1200,1210]:
  p=section(arm,h)
  result['arm_'+str(h)+'_width_depth']=np.round(np.ptp(p,axis=0),2).tolist()
 for h in [1548,1560,1594,1622]:
  p=section(face,h)
  result['head_'+str(h)+'_width']=round(2*float(max(p[:,0])),2)
 p=section(arm,856)
 # Separate digit outlines based on the edge graph intersecting this plane.
 links={}
 for f in arm.polygons:
  hits=[]
  for i,j in f.edge_keys:
   a,b=arm.vertices[i].co,arm.vertices[j].co
   if a.x>0 and ((a.z>.856)!=(b.z>.856)):
    hits.append((i,j))
  if len(hits)==2:
   a,b=hits;links.setdefault(a,set()).add(b);links.setdefault(b,set()).add(a)
 areas=[]
 while links:
  start=next(iter(links));cur=start;ring=[]
  while cur in links:
   i,j=cur;a,b=arm.vertices[i].co,arm.vertices[j].co
   p=a.lerp(b,(.856-a.z)/(b.z-a.z))
   ring.append([p.x*1000,p.y*1000]);following=links.pop(cur)
   cur=next((it for it in following if it in links),start)
  if len(ring)>3:
   x,y=np.array(ring).T
   areas.append((y.mean(),round(float(abs(x@np.roll(y,1)-y@np.roll(x,1))*.5),2)))
 result['four_digit_areas_mm2_at_856']=[area for _,area in sorted(areas)]
 return result
report={'V43':stats()}
bpy.ops.wm.open_mainfile(filepath=str(Path('../master-v42/Master-V42.blend').resolve()))
report['V42']=stats()
Path('measure.json').write_text(json.dumps(report,indent=2))
