import numpy as np
v=np.array([list(map(float,l.split()[1:])) for l in open('hm08.obj') if l.startswith('v ')])
for l in open('young.target'):
 if l.strip() and not l.startswith('#'):
  i,*a=l.split();v[int(i)]+=np.array(a,float)
v=v[:13380]
def smooth(t):
 t=np.clip(t,0,1);return t*t*(3-2*t)
def ga(x,y,w,h):return np.exp(-(x/w)**2-(y/h)**2)
def fit(v):
 from scipy.spatial.transform import Rotation
 x,y,z=v.T;s=np.sign(x);u=abs(x)
 arm=(u>1.82+np.maximum(0,4.95-y)*.57)&(y>1)
 # segment rotation around elbow
 E=np.array([3.68,3.8,.52])
 R=Rotation.align_vectors([[.4,-.91,.1]],[[1.14,-1.02,1.31]])[0]
 shoulder=Rotation.from_rotvec([0,0,-.165])
 t=smooth(((u-3.68)*.78-(y-3.8)*.7+(.52-z)*-.15+.48)/.96)
 d=np.column_stack([u,y,z])-E
 a=((1-t[:,None])*shoulder.apply(d)+t[:,None]*R.apply(d))*[.088,.094,.086]+[.305,1.185,.018]
 a[:,0]-=.032*smooth((a[:,1]-1.02)/.19)
 a[:,2]-=.016*smooth((a[:,1]-1.12)/.12)
 a[:,0]-=.012
 a[:,0]*=s
 # vertical registration and continuous jaw taper
 X=x*(.102-.011*ga(y-7.35,0,.4,1)-.012*ga(y-6.83,0,.32,1))
 Y=1.625+(y-8.19)*.102
 Z=(z-.62)*.099 +.022*smooth((7.65-y)/.78)
 Z-=.007*ga(u,y-7.87,.2,.17)
 X*=1-.075*smooth((u-.69)/.17)
 h=np.column_stack((X,Y,Z))
 legs=np.column_stack((x*.082, .565+(y+2.9)*.097,(z-.19)*.093))
 trunk=np.column_stack((x*.076,.85+y*.096,(z-.28)*.073))
 p=np.where((y<0)[:,None],legs,trunk)
 p[arm]=a[arm]
 T=smooth((y-6.25)/.54)[:,None]
 p=p*(1-T)+h*T
 # neck adapts to kit
 w=smooth((7.14-y)/.56)
 theta=np.arctan2(x,z-.34)
 collar=np.column_stack([.046*np.sin(theta),1.49+(y-6.85)*.145,.052*np.cos(theta)-.005])
 m=(w*smooth((y-5.67)/.52)*(u<1.6))[:,None]
 p=p*(1-m)+collar*m
 p[:,2]+=.01*smooth((7.14-y)/.45)*smooth((y-6.0)/.4)*smooth((z-.4)/.3)
 p[:,0]*=1-.088*smooth((y-7.6)/.88)
 p[:,2]-=.005*smooth((y-7.65)/.55)
 p[:,2]-=.008*ga(y-7.16,0,.27,1)*smooth((z-.95)/.54)
 p[:,0]+=s*.012*ga(p[:,1]-.46,0,.11,1)
 p[:,2]-=.022*ga(p[:,1]-.46,0,.09,1)
 # tapered end zones tucked inside kit
 Y=p[:,1]
 m=(Y<.57)&(Y>.25)
 t=smooth((.595-Y)/.096)
 p[m,0]=(p[m,0]*(1-.30*t[m])+s[m]*.15*.30*t[m])
 p[m,2]=(p[m,2]+.05*t[m])*(1-.31*t[m])
 a=arm&(Y>1.18)
 cx=.243+(1.252-Y)*.55
 t=smooth((Y-1.177)/.09)
 p[a,0]=p[a,0]*(1-t[a]*.42)+s[a]*cx[a]*.42*t[a]
 p[a,2]=p[a,2]*(1-t[a]*.5)
 # subtle youth, reduce squared jaw
 p[:,0]*=1-.063*ga(y-7.42,0,.33,1)
 p[:,2]-=.005*ga(y-7.22,0,.24,1)*smooth((z-.95)/.54)
 # snug sock intersections
 t=smooth((.612-Y)/.096)*(Y>.25)
 p[:,2]-=t*.032
 p[:,0]+=.009*t*s
 # soften hand spread
 m=smooth((.944-Y)/.092)*arm
 p[:,0]-=.013*m*s
 p[:,2]=p[:,2]*(1-.29*m)+.017*m
 p[:,0]-=.012*s*arm*smooth((.893-Y)/.039)
 # lid aperture
 p[:,1]+=.0013*np.tanh((Y-1.625)/.003)*ga(abs(p[:,0])-.031,Y-1.625,.015,.013)*smooth((p[:,2]-.056)/.014)
 p[:,0]*=1+.088*ga(y-7.82,0,.53,1)*smooth((z-.2)/.9)
 p[:,1]+=.011*ga(y-7.16,0,.42,1)*smooth((z-.31)/.66)
 p[:,2]+=.004*ga(y-7.61,0,.21,1)*smooth((z-.6)/.8)
 p[:,0]*=1-.044*ga(y-7.52,0,.24,1)
 p[:,2]-=.005*ga(y-7.87,0,.14,1)*ga(x,0,.17,1)*smooth((z-1.42)/.21)
 p[:,2]+=.002*ga(y-7.61,0,.11,1)*smooth((z-1.39)/.12)
 p[:,1]+=.004*ga(y-7.2,0,.28,1)*smooth((z-.53)/.6)
 p[:,0]-=.009*s*smooth((.90-Y)/.07)*arm
 p[:,2]+=.003*arm*smooth((.9-Y)/.07)
 return p,arm
p,arm=fit(v)
from refine import sculpt,pigment
from refine import portrait
p=portrait(sculpt(p,arm));pigment()
faces=[];uv=[];tex=[]
for l in open('hm08.obj'):
 if l.startswith('vt '):tex.append(list(map(float,l.split()[1:3])))
 if l.startswith('g '):body=l.strip()=='g body'
 if l.startswith('f ') and body:
  f=[list(map(int,x.split('/')[:2])) for x in l.split()[1:]]
  faces.append([i-1 for i,j in f]);uv.append([tex[j-1] for i,j in f])
faces=np.array(faces)
x,y,z=p.T
region=np.where((v[:,1]>6.12)&(abs(v[:,0])<1.32),1,np.where(arm,2,np.where(v[:,1]<0,3,0)))
show=((region==1)&(y>1.413))|((region==2)&(y<1.307))|((region==3)&(y<.737)&(y>.404))
np.savez('shape.npz',p=p,v=v,f=faces,uv=uv,keep=show[faces].all(axis=1),region=region)

from PIL import Image
pic=np.array(Image.open('Front.webp').convert('RGB'))
np.save('plate.npy',pic)
