"""Refine shared weights against a small sample of the baked football poses."""
import numpy as np
import bpy
from mathutils import Matrix

def refine(r,actions,iterations):
 s=bpy.context.scene
 bones=[b for b in r.pose.bones if b.bone.use_deform]
 indices={b.name:i for i,b in enumerate(bones)}
 transforms=[]
 initial=r.animation_data.action
 frame=s.frame_current
 for a in actions:
  r.animation_data.action=a
  for t in (.25,.5,.75) if a.name in ('Frappe','Coupe','Flexion','Dissociation') else (.36,):
   s.frame_set(1+round((a.frame_range[1]-1)*t))
   transforms.append([np.array(b.matrix@b.bone.matrix_local.inverted())[:3] for b in bones])
 r.animation_data.action=initial;s.frame_set(frame)
 M=np.array(transforms)
 for o in s.objects:
  if o.type!='MESH' or o.hide_render:continue
  # Fully retain each end of the blend area and the core of the kneecap.
  bands={'21':(.538,.112),'22':(.106,.09),'23':(.842,.145),'15':(1.131,.085),'16':(1.33,.115),'11':(1.12,.185)}
  code=o.name[:2]
  if code not in bands:continue
  z,radius=bands[code]
  vertices=o.data.vertices
  ids=[];inv={};points=[];weights=[]
  for v in vertices:
   p=o.matrix_world@v.co
   if abs(p.z-z)>radius+.025:continue
   w=[(indices[o.vertex_groups[g.group].name],g.weight) for g in v.groups if g.weight>0]
   if not w:continue
   if len(w)>4:
    w.sort(key=lambda pair:-pair[1])
    for k,_ in w[4:]:o.vertex_groups[bones[k].name].remove([v.index])
    total=sum(vv for k,vv in w[:4]);w=[(k,vv/total) for k,vv in w[:4]]
    for k,vv in w:o.vertex_groups[bones[k].name].add([v.index],vv,"REPLACE")
   ids.append(v.index);inv[v.index]=len(points);points.append((*p,1.));weights.append(w)
  if not points:continue
  n=len(ids);P=np.array(points)
  I=np.zeros((n,4),int);W=np.zeros((n,4))
  for i,w in enumerate(weights):
   for j,(k,v) in enumerate(w):I[i,j]=k;W[i,j]=v
  mask=W>0
  fade=np.clip((radius-abs(P[:,2]-z))/.026,0,1)
  if code=='21':fade*=np.clip((abs(P[:,2]-z)-.01)/.016,0,1)
  free=(mask.sum(1)>1)&(fade>0)
  if not free.any():continue
  edges=np.array([(inv[a],inv[b]) for a,b in (e.vertices[:] for e in o.data.edges) if a in inv and b in inv and (free[inv[a]] or free[inv[b]])])
  if not len(edges):continue
  a,b=edges.T
  lengths=np.linalg.norm(P[a]-P[b],axis=1)
  # Normalise short edges with a floor so near-duplicate UV seams stay stable.
  weight=1/np.maximum(lengths,.003)**2
  degree=np.bincount(a,weight,n)+np.bincount(b,weight,n)
  skin=np.einsum('fnkjm,nm->fnkj',M[:,I],P)
  base=np.einsum('fnkj,nk->fnj',skin,W)
  J=(skin-base[:,:,None,:])*mask[None,:,:,None]
  J-=mask[None,:,:,None]*J.sum(2,keepdims=True)/mask.sum(1)[None,:,None,None]
  norm=(J*J).sum((0,2,3))
  initialW=W.copy()
  for step in range(iterations * (3 if code=="23" else 1)):
   posed=np.einsum('fnkj,nk->fnj',skin,W)
   diff=posed[:,a]-posed[:,b]
   dist=np.maximum(np.linalg.norm(diff,axis=2),1e-8)
   force=diff*((1-lengths/dist)*weight)[:,:,None]
   if code=="23":
    # Give severe rear shorts stretch more leverage than small folds.
    force*=np.clip(.62+1.9*np.abs(dist/lengths.clip(min=.001)-1)**2,.62,3.8)[:,:,None]
   grad=np.zeros_like(posed)
   for f in range(len(M)):
    for axis in range(3):
     v=force[f,:,axis]
     grad[f,:,axis]=np.bincount(a,v,n)-np.bincount(b,v,n)
   g=np.einsum('fnkj,fnj->nk',J,grad)
   # Diagonal preconditioner and a tether to the original rig.
   update=(.27 if code=="23" else .68)*fade[:,None]*(g+12*(W-initialW))/(degree*norm+12)[:,None]
   W=np.maximum(W-update,0)
   W/=W.sum(1)[:,None]
   delta=np.abs(W-initialW).max(1)
   W=initialW+(W-initialW)*np.minimum(1,.125/np.maximum(delta,1e-10))[:,None]
  for i in np.flatnonzero(free):
   for j,(k,_) in enumerate(weights[i]):
    o.vertex_groups[bones[k].name].add([ids[i]],float(W[i,j]),'REPLACE')
  print('SKIN',o.name,free.sum(),flush=True)
