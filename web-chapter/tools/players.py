"""Generate the Street to Pro cast and authored motion clips; metres, Y up, +Z forward.
Run with Python 3, numpy, scipy. No downloaded meshes, motion capture or textures.
"""
import sys
training="--training" in sys.argv
import json, math, random, struct
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
from math import sin,cos,sqrt,pi
rng=random.Random(23)
# Canonical RigLab 17 joints, hierarchy and bind positions (model space)
bones={}
def bone(k,parent,x,y,z=0): bones[k]=(parent,np.array([x,y,z],float))
bone("hips",None,0,.865)
bone("spine","hips",0,1.005)
bone("chest","spine",0,1.175)
bone("neck","chest",0,1.355)
bone("head","neck",0,1.448,.01)
for side,s in [('left_',1),('right_',-1)]:
    bone(side+"upper_arm","chest",.187*s,1.30)
    bone(side+"lower_arm",side+"upper_arm",.225*s,1.028)
    bone(side+"hand",side+"lower_arm",.238*s,.797)
for side,s in [('left_',1),('right_',-1)]:
    bone(side+"upper_leg","hips",.087*s,.865)
    bone(side+"lower_leg",side+"upper_leg",.087*s,.47)
    bone(side+"foot",side+"lower_leg",.087*s,.081)
if training:
    for side,s in [('left_',1),('right_',-1)]:
        bone(side+'forefoot',side+'foot',.087*s,.033,.081)
        bone(side+'toe',side+'forefoot',.087*s,.033,.137)
keys=list(bones)
def bilinear(*landmarks):
    def f(x,y,z):
        for (lo,a),(hi,b) in zip(landmarks,landmarks[1:]):
            if y<=hi:
                u=max(0,(y-lo)/(hi-lo))
                return (a,b,u)
        return landmarks[-1][1]
    return f
torso=bilinear((.97,'hips'),(1.04,'spine'),(1.11,'spine'),(1.22,'chest'),(1.337,'chest'),(1.38,'neck'),(1.43,'head'))
# sRGB tints, alpha channel stores a palette id for runtime customization.
skin,hair,shirt,shorts,trim,boot,sock,glove,accent,sole=range(1,11)
white=0xf9f8ee
ink=0x171421
def rgb(c,light):
    key=c if c<15 else 0
    base=(255,255,255) if key else (c>>16,(c>>8)&255,c&255)
    return [int(max(0,min(255,j*light))) for j in base]+[key]
class Mesh:
    def __init__(self,name):
        self.name=name; self.v=[]; self.faces=[]; self.col=[]; self.j=[]; self.w=[]
    def vertex(self,point,j,c,light):
        self.v.append(point)
        if callable(j): j=j(*point)
        if training and j in ('left_foot','right_foot'):
            side=j[:-4]
            t=point[2]
            w=lambda a:max(0,min(1,a))
            j=(j,side+'forefoot',w((t-.059)/.044)) if t<.109 else (side+'forefoot',side+'toe',w((t-.115)/.04))
        if isinstance(j,str): j=(j,j,0)
        a,b,w=j
        weight=round(w*255) if a!=b else 0
        if weight==255: a,weight=b,0
        self.j.append([keys.index(a),keys.index(b) if weight else 0,0,0])
        self.w.append([255-weight,weight,0,0])
        self.col.append(rgb(c,light))
    def normals(self):
        p=np.array(self.v); f=np.array(self.faces); tri=p[f]; n=np.zeros_like(p)
        norms=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
        norms/=np.maximum(1e-8,np.linalg.norm(norms,axis=1,keepdims=True))
        for i in range(3):np.add.at(n,f[:,i],norms)
        return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1.e-6)
# Loft contours are y, width radius, depth radius, centre Z, centre X, shade
def loft(j,c,rows,n=12,sg=1,shape=None,flat=1):
    start=len(m.v)
    for k,row in enumerate(rows):
        y,w,d,z,x,shade=(*row,*(0,0,1)[len(row)-3:])
        for i in range(n):
            t=2*pi*i/n
            a,b=sin(t),cos(t)
            p=(sg*x+w*math.copysign(abs(a)**flat,a),y,z+d*math.copysign(abs(b)**flat,b))
            light=shade
            if shape:
                p,light=shape(*p,t,k,shade)
            m.vertex(p,j,c,light)
    surfaces(start,len(rows),n)
def surfaces(start,h,n):
    for k in range(h-1):
        for i in range(n):
            a=start+k*n+i; b=start+k*n+(i+1)%n
            m.faces.extend([(a,b,a+n),(b,b+n,a+n)])
    t=start+(h-1)*n
    for i in range(1,n-1):m.faces.extend([(start,start+i+1,start+i),(t,t+i,t+i+1)])
# Curved strokes with arbitrary tapered cross sections.
def stroke(j,c,pts,n=6,shade=1):
    start=len(m.v)
    p=np.asarray([u[:3] for u in pts]); ref=np.array([0.,0.,1.])
    if abs((p[-1]-p[0])[2])>.89*np.linalg.norm(p[-1]-p[0]):ref=np.array([1.,0.,0.])
    for k,(_,_,_,r) in enumerate(pts):
        d=p[min(len(p)-1,k+1)]-p[max(0,k-1)]
        d/=max(1e-8,np.linalg.norm(d))
        a=np.cross(d,ref); a/=max(1e-8,np.linalg.norm(a)); ref=np.cross(a,d)
        for i in range(n):
            t=i*2*pi/n
            m.vertex(p[k]+(a*sin(t)+ref*cos(t))*r,j,c,shade)
    surfaces(start,len(p),n)
def pearl(j,c,p,r,n=10,shade=1):
    x,y,z=p; w,h,d=r
    loft(j,c,[(y+h*sin(t),w*cos(t),d*cos(t),z,x,shade) for t in [-1.47,-.72,0,.72,1.47]],n)
m=Mesh('Quartier'); meshes=[m]
# Separate authoring modules share the mesh builder and the rig in this script.
for component in ('kit','portraits','gaits'):
    source=Path(__file__).with_name(component+'.py')
    exec(compile(source.read_text(),str(source),'exec'),globals())

# Binary glTF with packed attributes, one draw per body and one per haircut
buf=bytearray()
views=[]; accessors=[]; nodes=[]; primitives=[]; clips=[]
def data(values,typ='VEC3',dtype='f',normalize=False):
    a=np.asarray(values,dtype=np.dtype('<'+dtype))
    views.append(dict(buffer=0,byteOffset=len(buf),byteLength=a.nbytes))
    buf.extend(a.tobytes()); buf.extend(bytes(-len(buf)%4))
    ac=dict(bufferView=len(views)-1,type=typ,count=len(a),componentType={'f':5126,'B':5121,'H':5123}[dtype])
    if normalize: ac['normalized']=True
    if dtype=='f' and typ in ['VEC3','SCALAR']:
        ac.update(min=np.atleast_1d(a.min(axis=0)).tolist(),max=np.atleast_1d(a.max(axis=0)).tolist())
    accessors.append(ac)
    return len(accessors)-1
ibm=[]
for k,(parent,p) in bones.items():
    node=dict(name=k,translation=(p-bones[parent][1] if parent else p).tolist())
    children=[keys.index(i) for i in keys if bones[i][0]==k]
    if children:node['children']=children
    nodes.append(node)
    mat=np.eye(4); mat[3,:3]=-p; ibm.append(mat)
sk=dict(name='RIGLAB_HUMANOID',inverseBindMatrices=data(ibm,'MAT4'),joints=list(range(len(keys))),skeleton=0)
for i,m in enumerate(meshes):
    at=dict(POSITION=data(m.v),NORMAL=data(m.normals()),COLOR_0=data(m.col,'VEC4','B',True),
        JOINTS_0=data(m.j,'VEC4','B'),WEIGHTS_0=data(m.w,'VEC4','B',True))
    primitives.append(dict(name=m.name,primitives=[dict(attributes=at,indices=data(np.ravel(m.faces),'SCALAR','H'),material=0)]))
    for accessor in at.values(): views[accessor]['target']=34962
    views[-1]['target']=34963
    nodes.append(dict(name=m.name,mesh=i,skin=0))
    print(m.name,len(m.v),len(m.faces))
for name,duration in CLIP_DURATIONS.items():
    n=33 if name in GAITS else 25
    timeline=np.linspace(0,duration,n)
    if name in ['shoot','pass','tackle']:
        timeline=np.append(timeline,.08333 if name!='tackle' else .1)
        timeline.sort()
    times=data(timeline,'SCALAR')
    samples=[]; channels=[]
    def track(k,path,values,kind):
        channels.append(dict(sampler=len(samples),target=dict(node=k,path=path)))
        samples.append(dict(input=times,output=data(values,kind)))
    qs=[]; xyz=[]
    for t in timeline/duration:
        angles,p=pose(name,t)
        rots=Rotation.from_euler('YXZ',[[angles[k][1],angles[k][0],angles[k][2]] for k in keys],degrees=True)
        qs.append(rots.as_quat()); xyz.append(p)
    track(0,'translation',xyz,'VEC3')
    for i in range(len(keys)):track(i,'rotation',np.array(qs)[:,i],'VEC4')
    clips.append(dict(name=name,samplers=samples,channels=channels))
gltf=dict(asset=dict(version='2.0',generator='Street to Pro | Quartier'),scene=0,
    scenes=[dict(nodes=[0]+list(range(len(keys),len(nodes))))],nodes=nodes,meshes=primitives,animations=clips,
    skins=[sk],materials=[dict(pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.86))],
    buffers=[dict(byteLength=len(buf))],bufferViews=views,accessors=accessors)
js=json.dumps(gltf,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
out=Path(__file__).resolve().parents[1]/'public/actors/joueurs.glb'
if training: out=out.with_name('conduite.glb')
out.parent.mkdir(exist_ok=True,parents=True)
out.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(buf)+len(js),len(js),b'JSON')+js+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
