"""Measure exported joint centres from GLB node transforms, independently of Blender."""
import json,struct,math,sys
def mul(a,b):return [[sum(a[i][k]*b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]
I=[[float(i==j) for j in range(4)] for i in range(4)]
def local(n):
 if 'matrix' in n:return [n['matrix'][i::4] for i in range(4)]
 x,y,z,w=n.get('rotation',[0,0,0,1]);a,b,c=n.get('scale',[1,1,1]);dx,dy,dz=n.get('translation',[0,0,0])
 return [[a*(1-2*(y*y+z*z)),b*2*(x*y-z*w),c*2*(x*z+y*w),dx],
         [a*2*(x*y+z*w),b*(1-2*(x*x+z*z)),c*2*(y*z-x*w),dy],
         [a*2*(x*z-y*w),b*2*(y*z+x*w),c*(1-2*(x*x+y*y)),dz],[0,0,0,1]]
def audit(path):
 with open(path,'rb') as f:
  magic,version,_,length,kind=struct.unpack('<4sIIII',f.read(20))
  assert magic==b'glTF' and version==2 and kind==0x4e4f534a
  d=json.loads(f.read(length))
 nodes=d['nodes'];joints=set().union(*(s['joints'] for s in d['skins']));world={}
 def visit(i,p):
  n=nodes[i];m=mul(p,local(n))
  if i in joints:
   assert n['name'] not in world
   world[n['name']]=[m[0][3],m[1][3],m[2][3]]
  for c in n.get('children',[]):visit(c,m)
 for root in d['scenes'][d.get('scene',0)]['nodes']:visit(root,I)
 pairs=[('cuisses','Thigh','Shin'),('jambes','Shin','Foot'),('bras','UpperArm','Forearm'),('avant-bras','Forearm','Hand'),('main centrale','Hand','Middle'),('pied marqueurs','Foot','Toe'),('clavicules repères','Shoulder','UpperArm')]
 def sep(a,b):return round(math.dist(world[a],world[b])*100,4)
 out={'joints':len(joints),'haut-bassin-cm':round(world.get('Hips',[0,0,0])[1]*100,4),'ecart-hanches-cm':sep('Thigh.L','Thigh.R') if 'Thigh.L' in world else None}
 out.update({k:[sep(a+'.'+s,b+'.'+s) for s in 'LR'] for k,a,b in pairs if a+'.L' in world and b+'.L' in world})
 for a,b in [('Hips','Spine'),('Spine','Chest'),('Chest','Neck'),('Neck','Head')]:
  if a in world and b in world:out[a+'-'+b]=sep(a,b)
 out['triangles']=sum((d['accessors'][p['indices']]['count'] if 'indices' in p else d['accessors'][p['attributes']['POSITION']]['count'])//3 for m in d.get('meshes',[]) for p in m['primitives'] if p.get('mode',4)==4)
 return out
print(json.dumps({a:audit(a) for a in sys.argv[1:]},indent=2,ensure_ascii=False))
