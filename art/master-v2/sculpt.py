"""STP V2. Parametric cage in plate coordinates. Front faces positive depth.
Reuse the saved UV atlas or regenerate it with the original Front.webp. No downloaded meshes.
"""
from pathlib import Path
from math import pi
import pickle
import numpy as np
from numpy import sin,cos,exp,sqrt,abs as ab,maximum as mx,minimum as mn,clip
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image
rng=np.random.default_rng(42)
repaint=Path('Front.webp').is_file()
if not repaint and not Path('Atlas.png').is_file():raise FileNotFoundError('Atlas.png or Front.webp required')
plate=np.array(Image.open('Front.webp').convert('RGB')).astype(float) if repaint else np.zeros((1,1,3))
parts=[]; pads=5;N=2048
atlas=np.zeros((N,N,3),np.uint8)
# Local chart dimensions selected by feature density. Front and back joined on sides.
shelves=[]
def chart(w,h):
 for s in shelves:
  if s[0]+w+2*pads<=N and h+2*pads<=s[2] and s[2]<h*1.6+24:break
 else:
  y=sum(i[2] for i in shelves)
  s=[0,y,h+2*pads];shelves.append(s)
  assert y+s[2]<=N,(y,w,h)
 x=s[0];s[0]+=w+2*pads
 return x+pads,s[1]+pads
def arr(*args):return np.stack(np.broadcast_arrays(*args),axis=-1)
def blend(a,b,t):return a+(b-a)*t[...,None]
def sat(x):return clip(x,0,1)
def ga(x,y,w,h):return exp(-((x/w)**2+(y/h)**2))
def norm(x):return x/np.linalg.norm(x,axis=-1,keepdims=True).clip(1.e-10)
def wrap(x):return (x+pi)%(2*pi)-pi
def curve(tab,v):
 r=np.array(tab,dtype=float)
 return np.moveaxis(PchipInterpolator((r[:,0]-r[0,0])/(r[-1,0]-r[0,0]),r)(v),-1,0)
def patch(name,mat,f,n,m,size=None,color=None,rev=False,cap=False):
 # chart seam at the back. Geometry uses a welded column and per-corner UVs.
 u,v=np.meshgrid(np.linspace(-pi,pi,n+1),np.linspace(0,1,m+1))
 p=f(u,v)
 uv=arr((u+pi)/(2*pi),v)
 if size:
  w,h=size;x,y=chart(w,h)
  uv=(uv*[w-1,h-1]+[x+.5,y+.5])/N
  a,b=np.meshgrid(np.linspace(-pi,pi,w),np.linspace(0,1,h))
  pix=color(a,b,*np.moveaxis(f(a,b),-1,0))
  atlas[y-pads:y+h+pads,x-pads:x+w+pads]=np.pad(clip(pix,0,255).astype(np.uint8),((pads,pads),(pads,pads),(0,0)),mode='edge')
 parts.append((name,mat,p[:,:-1].astype('f'),uv.astype('f'),rev,cap))
def sample(x,y):
 return arr(*(map_coordinates(plate[:,:,i],(y,x),order=1,mode='nearest') for i in range(3)))
def noise(x,amp):return rng.normal(0,amp,x.shape+(1,))
def skin(a,b,x,y,z):
 raw=sample(x,y)
 conf=sat((raw[...,0]-raw[...,1]-12)/26)*sat((raw[...,0]-80)/70)
 t=sat((cos(a)-.17)*2.1)*ga(b-.5,0,.73,1)*conf
 return blend(np.array([200,131,96]),raw,t*.45*smooth((1-b)/.14))+noise(x,1.8)
def cloth(a,b,x,y,z):
 raw=sample(x,y)
 t=sat((cos(a)-.12)*2.4)*sat((70-raw[...,0])/18)
 t=mx(t,ga(x-590,y-352,24,34)**.09*sat((cos(a)-.51)*10)*((x>565)&(x<619)&(y<385)&(y>318)))
 t=mx(t,((x>354)&(x<395)&(y>830)&(y<892))*sat((cos(a)-.44)*8))
 base=arr(31+2*sin(17*a+b*19),31+2*sin(17*a+b*19),38+2*sin(17*a+b*19))
 return blend(base,raw+4,t*np.where(raw[...,0]>85,1,.65))+noise(x,2.1)+2.5*cos(480*a+1350*b)[...,None]
def tube(name,mat,path,r=1,k=8,steps=None,ellipse=1):
 p=np.asarray(path,float);s=np.linspace(0,1,len(p))
 t=np.linspace(0,1,steps or len(p))
 xyz=CubicSpline(s,p)(t); rad=np.interp(t,s,np.broadcast_to(r,s.shape))
 d=norm(np.gradient(xyz,axis=0))
 axis=np.eye(3)[np.argmin(ab(d[0]))]
 A=[]
 for j in d:
  axis=norm(axis-j*np.dot(j,axis));A.append(axis)
 A=np.array(A);B=np.cross(A,d)
 def f(a,v):
  return xyz[:,None]+(sin(a)[...,None]*A[:,None]+cos(a)[...,None]*B[:,None]*ellipse)*rad[:,None,None]
 patch(name,mat,f,k,len(t)-1,rev=False,cap=True)
def oval(name,mat,c,r,n=16,m=10,tilt=0):
 def f(a,v):
  t=(v*.998+.001)*pi
  x=r[0]*sin(a)*sin(t);y=-r[1]*cos(t)
  return arr(c[0]+x*cos(tilt)-y*sin(tilt),c[1]+y*cos(tilt)+x*sin(tilt),c[2]+r[2]*cos(a)*sin(t))
 patch(name,mat,f,n,m,cap=True)
# Keep the front landmarks of the A01 sculpt. Refit the lower rings and remove
# the chin cap. The underside blends continuously into a second half of the same cage.
skull=[[45,3,-17,4],[54,41,-16,49],[72,59,-14,73],[95,65,-12,88],[115,64,-10,91],[134,60,-8,91],[150,57,-6,86],[166,56,-4,85],[179,53,-3,84],[191,50.7,-1,81],[200,48.9,1,79],[208,46.2,1,78.5],[216,43.8,0,78.4],[224,41.4,-1,80.4],[230,40,-1,79],[234,39,-1,75],[237,38,-1,69]]
def sculpt(X,y):
 x=ab(X)
 z=4.2*ga(x-28,y-166,18,14)-5.9*ga(x-27,y-150,16,9)+3.8*ga(x-27,y-136,22,6)
 z+=2*ga(x-27,y-150,12,4)-2*ga(x-41,y-189,13,16)+2.5*ga(x,y-202,23,15)
 z+=8.7*ga(x,y-164,8.5,23)+11.9*ga(x,y-179,8.7,9)+5.5*ga(x-9,y-182,5.1,4.2)
 z-=3.9*ga(x-7.5,y-185,2.7,1.9)+1.55*ga(x,y-191,3,5)
 z+=3.1*ga(x-4,y-200,10.6,2.9)+3.65*ga(x,y-207,13.3,3.8)-1.4*ga(x,y-204,19,1.2)
 z+=2.8*ga(x,y-224,15,7)-1.3*ga(x,y-214,14,4)
 return z
def smooth(t):
 t=sat(t);return t*t*(3-2*t)
def lift(c,Y):
 return (28*(1-c)+11*c*(1-c)+5.5*mn(c,0)**2)*sat((Y-160)/77)**1.32
def face(a,v):
 Y,w,o,d=curve(skull,v)
 c=cos(a)
 y=Y-lift(c,Y)
 x=w*sin(a)
 z=o+d*c+smooth(c*1.6)*(sculpt(x,y)*sat((237-Y)/8)+(9+6*ga(y-202,0,24,1))*sin(a)**2*smooth((230-Y)/43))
 z+=sat((Y-164)/73)**2*(4*sin(a)**2+20*mx(0,-c)**2)
 return arr(509+x,y,z)
def surf(x,y):
 Y=np.asarray(y,dtype='f8')
 for _ in range(6):
  v=(Y-45)/192;w=curve(skull,v)[1]
  a=np.arcsin(clip((np.array(x)-509)/w,-1,1))
  Y=clip(y+lift(cos(a),Y),45,237)
 return face(a,v)[...,2]
def facecolor(a,b,x,y,z):
 raw=sample(x,y);X=ab(x-509)
 t=smooth((cos(a)-.19)*1.95)*smooth((230-y)*.058)*smooth((232-45-192*b)/16)
 # limit photographic shadow on sockets, temples, forehead and jaw
 base=np.array([203,131,94])
 raw=blend(raw,np.array([215,144,106]),sat((122-y)/8)*sat((y-86)/8)*.89)
 raw=blend(raw,np.array([160,87,62]),sat(1.7-((X-27)/12.1)**2-((y-150.8)/4.3)**2))
 raw=blend(raw,np.array([191,119,84]),smooth((8-ab(y-(137-.15*(X-26))))/4)*smooth((25-ab(X-28))/4)*.95)
 t*=.69+.27*ga(X,y-200,22,19)
 rgb=blend(base,raw,t)
 rgb+=ga(X-32,y-170,18,12)[...,None]*[6,-3,-1]
 rgb+=ga(X,y-205,15.2,4.3)[...,None]*[4,-6,-2]
 # stubble goes around the temple, starts under the sculpted locks
 hairline=121+18*smooth((.8-cos(a))*4)+47*smooth((.52-cos(a))*.86)
 stubble=smooth((hairline-y+noise(x,2.25)[...,0])/32)*smooth((.84-cos(a))*4.2)
 rgb=blend(rgb,arr(22,18,21)+noise(x,5),stubble)
 return rgb+noise(x,1.85)+gaussian_filter(noise(x,6),(3,3,0))
patch('01 • Visage','Derme',face,112,112,(768,464),facecolor)
sk=parts[-1][2]
# Ears share the exact boundary of the temporal opening. Model from the
# back along the helix toward the concha. No loose ear-lobe or trim tubes.
for S in [-1,1]:
 left=56+S*28-2
 right=left+4
 top,bottom=55,75
 border=[(top,i) for i in range(left,right)]+[(j,right) for j in range(top,bottom)]+[(bottom,i) for i in range(right,left,-1)]+[(j,left) for j in range(bottom,top,-1)]
 edge=np.array([sk[j,i] for j,i in border])
 # parameter follows the hole in the temple in projection
 angle=np.unwrap(np.arctan2((edge[:,1]-155)/16,(edge[:,2]+2)/14))
 f0=angle[0]
 t=f0-S*2*pi*np.arange(len(edge))/len(edge)
 phi=.59*angle+.41*t
 def ear(a,v):
  i=np.rint((a/pi+1)*len(edge)/2).astype(int)%len(edge)
  p=phi[i]
  c=cos(p);s=sin(p)
  # lobe slopes inward, helix and superior rim project outward
  u=65.25-2.95*s-.88*sin(2*p)+.8*cos(3*p)
  k=ga(c+.26,s+.71,.81,.56)
  _,rad,offset,tilt=curve([[0,.64,-9,-3],[.13,.91,-4,-4.8],[.24,1,-1.7,-2.2],[.31,.98,.2,0],[.40,.86,1.2,1.2],[.49,.72,-1,-.8],[.59,.59,-2.2,-1.1],[.69,.51,-1.2,1.1],[.80,.39,-3.1,0],[.91,.24,-5.7,-.7],[1,.035,-6,0]],v)
  # Tilt the pinna behind the tragus and bifurcate the antihelix
  x=61+(u-61)*rad+offset-c*rad*6.22
  helix=ga(v-.404,p*0,.065,1)
  crus=ga(v-.65+.1*s,0,.066,1)*smooth((.38-c)*3)
  lobe=smooth((s-.6)/.33)
  inner=crus*(1-lobe)*2.65+1.23*ga(v-.62,p*0,.13,1)*smooth((c-.35)*4)
  x+=.65*inner+.81*helix-.82*lobe
  tragus=ga(c-.85,s-.25,.29,.26)*ga(v-.68,0,.24,1)
  x+=2.2*tragus+1.47*ga(v-.66+.08*s,0,.068,1)*ga(c+.58,0,.45,1)
  x+=1.75*ga(v-.72,0,.1,1)*ga(s+.72,c,.34,.36)
  x+=smooth((v-.03)/.11)*(1-smooth((v-.16)/.12))*.52
  z=-3+13.65*c*rad-2.5*rad+tilt+3.7*s+.55*inner+.78*helix-2*tragus
  y=157.8+21*s*rad+1.3*ga(c+.29,s-.72,.37,.31)
  return blend(edge[i],arr(509+S*x,y,z),smooth(v/.17))
 def earcolor(a,v,x,y,z):
  return arr(201,123,88)+noise(x,1.3)+(-62*smooth((v-.67)/.3)-26*ga(v-.54,0,.059,1)+12*ga(v-.32,0,.07,1))[...,None]*[1,1.1,.9]
 patch('01 • Visage','Derme',ear,len(edge),25,(156,104),earcolor,cap=True)
# Integrated corneal surface. Eyelids are annular skin strips which return
# under the face rather than round pieces laid along the contour.
for S in [-1,1]:
 def eyeXY(a,r):
  t=cos(a)*r;h=sin(a)*r
  return 509+S*(26.35+12.2*t),150.55-1.39*t+h*(3.96-.70*h-.48*ab(t))-.19*r*r
 def globe(x,y):
  X=(x-509)*S-26.35
  return surf(x,y)+.89+2.01*(1-(X/12.3)**2-((y-150.35)/6.7)**2)
 def eye(a,v):
  x,y=eyeXY(a,.006+.994*v)
  return arr(x,y,globe(x,y))
 def darkeye(a,b,x,y,z):
  X=x-509-S*25.95;Y=y-149.63
  r=np.hypot(X,Y);theta=np.arctan2(Y,X)
  fibres=sin(49*theta+cos(theta*9))+cos(theta*32+r*1.7)
  gold=arr(94,53,28)+(5*fibres+4.4*Y)[...,None]
  iris=blend(np.array([33,20,16]),gold,sat((5.45-r)*1.55))
  iris=blend(iris,np.array([17,12,14]),sat((3.63-r)*2))
  white=arr(223,202,182)-40*b[...,None]**4
  pixels=blend(white,iris,sat((6.27-r)*2.3))
  pixels*=1-.42*(b*b*sat(-sin(a)*1.6))[...,None]
  return blend(pixels,np.array([255,246,233]),ga(X+1.65,Y+.91,1.14,1.14)+.49*ga(X-2,Y-1.3,.4,.4))
 patch('03 • Yeux','Cornée',eye,64,12,(330,98),darkeye,rev=S>0,cap=True)
 def eyelid(a,v):
  x,y=eyeXY(a,1)
  s=sin(a);c=cos(a);h=ga(s+1,0,.9,1)
  Z=globe(x,y)
  dx=c*(.35+3.1*v);dy=s*(.10+v*(4.35+h*2.35))
  xx=x+S*dx;yy=y+dy
  lip=.04+.30*ga(v-.21,0,.22,1)+.42*h*ga(v-.33,0,.17,1)
  return arr(xx,yy,Z*(1-v)+v*surf(xx,yy)+lip-1.29*v**2)
 def lidcolor(a,v,x,y,z):
  upper=ga(sin(a)+1,0,.88,1)
  shade=-30*ga(v-.71,0,.105,1)*upper+11*ga(v-.4,0,.18,1)
  color=arr(179,107,74)+shade[...,None]
  color=blend(color,arr(200,127,92),smooth(v/.6))
  color+=(-34*ga(v-.51,0,.058,1)*upper)[...,None]
  return blend(color,arr(39,23,20),sat((.19-v)*16)*upper)
 patch('04 • Paupières','Derme',eyelid,64,9,(258,86),lidcolor,rev=S>0)
 a=np.linspace(-pi,-.025,43);line=eyelid(a,0*a+.044);line[:,2]+=.19
 tube('04 • Paupières','Cils',line,.235+.54*(-sin(a))**.45+.19*cos(a),6)
 # Eyebrows with a tapered tail, following the orbital ridge
 def brow(a,v):
  u=(a+pi)/(2*pi)
  x=509+S*(11+37*u)
  y=138-3.3*sin(1.92*u)+2.53*u**7
  return x,y
 t=np.linspace(0,1,28);x=509+S*(10+38*t);y=139.7-5.3*sin(1.59*t)**1.37+2.64*t**9
 tube('05 • Sourcils','Cils',arr(x,y,surf(x,y)-.86),np.interp(t,[0,.08,.54,.72,1],[1.18,2.81,2.97,2.26,.08]),9,28)
 for j in range(28):
  u=(j+.21)/29;t=np.linspace(u-.023,u+.07,5)
  x=509+S*(10+38*t);y=139.7-5.3*sin(1.59*mx(0,t))**1.37+2.64*t**9+np.linspace(2.4,-2.5,5)*(1-u**4)
  tube('05 • Sourcils','Cils',arr(x,y,surf(x,y)+.3),[.05,.21,.21,.11,.015],4)
 x=509+S*np.array([4.3,6.6,9,11.4]);y=np.array([186.4,185,185,186])
 tube('06 • Nez','Ombre',arr(x,y,surf(x,y)+.05),[.1,.6,.51,.055],6,12)
x=np.linspace(491,527,34);y=204-.61*ga(ab(x-509)-5,0,4,1)+.38*ga(x-509,0,2.6,1)
tube('07 • Lèvres','Bouche',arr(x,y,surf(x,y)+.07),.13+.39*sqrt(mx(0,1-((x-509)/18)**2)),6)
# V2 hybrid hair. Contour is opaque, streaks and flyaways use a masked ribbon.
def cap(a,v):
 t=v*(1.407+.78*(1-cos(a))*.5+.028*cos(a*3)+.038*sin(a*7))+.003
 return arr(509+67.8*sin(a)*sin(t),108-67*cos(t),-11+97.7*cos(a)*sin(t))
patch('08 • Dégradé','Racines',cap,54,18,cap=True)
def curl(pts,w,phase=0,free=False):
 pts=np.array(pts)
 tangent=norm(np.gradient(pts,axis=0))
 out=norm((pts-[509,108,-11])/[67.,68.,99.])
 side=norm(np.cross(tangent,out))
 for ii in range(1,len(side)):
  if np.dot(side[ii-1],side[ii])<0:side[ii]*=-1
 front=norm(np.cross(side,tangent))
 if np.mean(np.sum(front*out,axis=1))<0:front*=-1;side*=-1
 T=np.linspace(0,1,len(pts))
 def core(a,v):
  # ellipse across each lock
  return pts[:,None]+(sin(a)[...,None]*side[:,None]+cos(a)[...,None]*front[:,None]*.77)*w[:,None,None]
 if not free:
  patch('09 • Boucles','Fibre',core,7,len(pts)-1,rev=True,cap=True)
  key,mat,p,uv,rv,end=parts.pop()
  uv[:,:,0]=uv[:,:,0]*.78+.11+.1*sin(phase)
  uv[:,:,1]=uv[:,:,1]*.8+.1+.09*cos(phase)
  parts.append((key,mat,p,uv,rv,end))
 # open strips with two curved panels, no degenerate quads
 thick=(.78 if not free else .13)*w
 xx=np.array([-1.,0,1.])[None,:,None]
 p=pts[:,None]+front[:,None]*(thick[:,None,None]*(1-xx*xx*.65)+.39)+side[:,None]*(xx*w[:,None,None]*(1.42 if not free else 1.))
 uv=arr(np.array([[.002,.50,.998]]),T[:,None]*.997+.001)
 parts.append(('09 • Nuances','Duvet',p.astype('f'),uv.astype('f'),False,'open'))
hrng=np.random.default_rng(128)
for band,count in enumerate([5,10,14,17,19,21,21]):
 for j in range(count):
  a=(j+hrng.uniform(-.255,.255)+band*.42)*2*pi/count
  t=(band+.47)/7*(1.39+.333*(1-cos(a))+.065*sin(a*5))
  v=arr(sin(a)*sin(t),-cos(t),cos(a)*sin(t))
  c=arr(509,107,-12)+arr(61,62,84)*v
  w=norm(arr(cos(a),0,-sin(a)));q=np.cross(v,w)
  theta=hrng.uniform(-.76,.76)+.42*sin(a*3)
  w,q=cos(theta)*w+sin(theta)*q,cos(theta)*q-sin(theta)*w
  T=np.linspace(-2.43,hrng.uniform(3.4,4.52),17)
  r=hrng.uniform(7.7,12.25); phase=hrng.uniform(0,6.28)
  pts=c+r*(np.outer(cos(T),v)+np.outer(sin(T)*1.21,w)+np.outer(T*.36+.14*sin(2*T+phase),q))
  widths=r*np.interp(np.linspace(0,1,len(T)),[0,.13,.3,.46,.64,.91,1],[.07,.47,.59,.65,.49,.21,.012])
  curl(pts,widths,phase)
  if band>=1:
   wave=norm(np.outer(cos(T),v)+np.outer(sin(T)*.62,w))
   curl(pts+wave*widths[:,None]*.89+np.outer(sin(T*2.7+phase)*2.5,q),widths*.6,phase,True)
# Irregular fringe and paired tapered ringlets over the temples
for j in range(18):
 a=(j-8.5)*.136
 anchor=arr(509+62*sin(a),90-3*cos(3*a)+3.4*sin(j*3.9),-8+94*cos(a))
 axis=arr(cos(a),0,-sin(a));fr=arr(sin(a),0,cos(a))
 T=np.linspace(-2.7,4.43,21)
 r=7.6+1.9*cos(j*4)
 pts=anchor+np.outer(sin(T)*r*1.52*(-1 if j>8 else 1),axis)+np.outer(-cos(T)*r,arr(0,1,0))+np.outer(1.63*T+cos(T)*3,fr)
 rad=.09+(sin(np.linspace(.001,pi-.001,21))**1.04)*4.83
 curl(pts,rad,j*.94)
for S in [-1,1]:
 for j in range(4):
  nodes=np.array([(509+S*(x+j*1.35),y+j*.61,z-j*.9) for x,y,z in [(12,72,56),(26,78,79),(36,89,80),(37,101,74),(34,109,74),(29,113,76),(26,111,76)]])
  T=np.linspace(0,6,23)
  curl(CubicSpline(np.arange(7),nodes)(T),np.interp(T,np.arange(7),[4,6,5,3.8,1.6,.6,.04])*(1-.18*j),j,j>0)
# Author the directional strand maps once. No external cards.
u,v=np.meshgrid(np.linspace(0,1,256),np.linspace(0,1,512))
ribbon=np.zeros_like(u);fibres=np.zeros_like(u)
for j in range(108):
 base=hrng.uniform(.09,.91)
 path=base+.032*sin(9*v+hrng.uniform(0,6))+.032*sin(7*v)+.065*(v-.5)*hrng.uniform(-1,1)
 thread=exp(-((u-path)/hrng.uniform(.0015,.005))**2)
 ribbon=mx(ribbon,thread*smooth((hrng.uniform(.63,1.16)-v)/.12))
 fibres+=thread*hrng.uniform(-10,26)
lum=16+4.1*sin(15*v+3*u)+fibres+hrng.normal(0,1.6,u.shape)
Image.fromarray(clip(arr(lum*.92,lum*.89,lum+1),6,70).astype('uint8')).save('Fibre.png')
lum=22+5*sin(14*v+3*u)+fibres*.87
Image.fromarray(clip(arr(lum*.93,lum*.91,lum+1,sat(ribbon*1.62)*255),0,255).astype('uint8')).save('Duvet.png')
# One continuous underside with the jaw. Lower neck remains inside the shirt.
def neck(a,v):
 y,w,o,d=curve([[159,34,-6,35],[195,38,-7,44],[229,36.8,-5,43],[248,37.7,-4,46],[264,41,-3,49],[280,47,-3,52],[317,54,-6,58]],v)
 return arr(509+w*sin(a),y,o+d*cos(a)+2.1*ga(ab(a)-(.81-(y-205)*.006),y-252,.1,49))
def throat(a,v):
 top=face(a,1+0*v)
 c=cos(a)
 y0=top[...,1]
 q=smooth((c-.07)/.83)
 # Submental hollow and sternocleidomastoid
 _,xx,yy,zz=curve([[0,38,237,68],[.045,37.7,237.4,63],[.15,37,235.9,52],[.24,36.6,234.2,43.8],[.35,36,239,40],[.53,37.7,249,42.4],[1,54,317,52]],v)
 y=(y0+(317-y0)*(v*.59+.41*v*v))*(1-q)+(yy-(237-y0)*(1-smooth(v/.54)))*q
 p=neck(a,(y-159)/158)
 m=smooth(v/(.33+.04*smooth(-c)))
 out=blend(top,p,m)
 out[...,1]=y
 delta=zz-68*(1-m)-m*neck(a*0,(yy-159)/158)[...,2]
 out[...,2]+=delta*q*(1-smooth((v-.35)/.2))
 out[...,0]-=sin(a)*2*ga(v-.20,0,.14,1)*q
 out[...,2]-=1.6*ga(v-.26,0,.14,1)*q
 return blend(top,out,smooth(v/.03))
def neckcolor(a,b,x,y,z):
 t=smooth((y-237)/25)*.37
 return blend(arr(203,131,94),skin(a,b,x,y,z),t)+noise(x,1.4)
patch('01 • Visage','Cou',throat,112,30,(318,156),neckcolor,cap=True)
# Kit, the shoulders and chest use a single UV chart.
torso=[[0,45,-3,54],[.06,98,-5,76],[.13,142,-6,85],[.19,152,-7,88],[.26,151,-4,100],[.34,141,1,112],[.41,134,0,108],[.55,120,-2,94],[.64,115,-5,87],[.73,116,-7,88],[.8,121,-8,94],[.9,130,-8,99],[1,139,-7,103]]
def jersey(a,v):
 _,w,o,d=curve(torso,v);c=cos(a);s=sin(a)
 Y=246+53*mx(c,0)**1.25*(1-.54*ab(s))+3*c
 y=244+v*464+(Y-244)*mx(1-v/.4,0)**1.28+5*c*v**4-9*ga(v-.085,a-pi/2,.055,.65)-9*ga(v-.085,a+pi/2,.055,.65)
 # diagonal folds gathered at waist, longitudinal folds in chest
 fold=ga(v-.876,0,.123,1)*(3.8*sin(71*v+4*c+2*s)+2.4*sin(120*v+6*s)+2*cos(85*v+8*a))
 fold+=ga(v-.67,0,.22,1)*ga(ab(c)-.54,0,.37,1)*(3.6*sin(a*22+v*15)+3*cos(18*a-v*8))
 fold+=1.25*ga(v-.37,0,.17,1)*cos(a*20-v*2)+ga(v-.19,0,.087,1)*sin(28*a)*2.1
 fold+=1.3*ga(v-.993,0,.008,1)+.98*ga(v-.96,0,.004,1)
 w*=.929+.053*smooth((v-.35)/.48)
 d*=.895+.087*smooth((v-.37)/.39)
 p=arr(509+(w+fold)*s,y,o+(d+fold+1.4*ga(ab(s)-.44,v-.32,.28,.1))*c)
 inner=neck(a,clip((y-159)/158,0,1))
 return blend(inner,p,smooth(v/.058))+arr(sin(a),0,cos(a))*(1.2+1.3*ga(v-.03,0,.026,1))[...,None]
# Knit trim and cotton meet on the same row. The rolled edge returns
# under the neckline and is never offset as a second floating shell.
def shirt(a,v):return jersey(a,.037+.963*v)
patch('11 • Maillot','Tissu',shirt,88,68,(974,464),cloth)
def collar(a,v):
 t=jersey(a,.037*v)
 t[...,0]+=sin(a)*.72*sin(v*pi)
 t[...,2]+=cos(a)*.72*sin(v*pi)
 return t
patch('12 • Bord côte','Côtelé',collar,88,6)
def rib(a,v):
 p=collar(a,0*v)
 p[...,0]-=sin(a)*v*.94;p[...,2]-=cos(a)*v*.94;p[...,1]+=v*v*.47
 return p
patch('12 • Bord côte','Côtelé',rib,88,3,rev=True)
for val in [.959,.99,.037]:
 a=np.linspace(-pi,pi,90);t=jersey(a,np.full_like(a,val))
 tube('13 • Surpiqûres','Fil',t+arr(sin(a),0,cos(a))*.33,.415,4)
# Undersuit body, kept as a separate editable surface under garments.
def body(a,v):
 y,w,o,d=curve([[268,66,-4,55],[295,128,-4,70],[334,146,-4,80],[390,133,-1,96],[469,112,-4,87],[560,96,-6,76],[625,106,-3,79],[710,123,-6,91],[755,118,-6,90],[784,72,0,70],[794,25,5,45]],v)
 return arr(509+.915*w*sin(a),y,o+.87*d*cos(a))
patch('14 • Gabarit interne','Peau',body,42,38,cap=True)
for S in [-1,1]:
 lab=' G' if S==1 else ' D'
 # Acromion to wrist, orthogonal cross sections around an articulated centreline
 def arm(a,v):
  _,x,y,z,w,d=curve([[0,132,309,-4,21,29],[.08,155,350,-4,35,43],[.16,177,390,-3,37,44],[.27,202,441,0,35,43],[.36,220,470,3,36,43],[.44,235,498,6,29,35],[.48,245,511,7,28,30],[.51,251,518,11,29,32],[.56,264,535,16,34,36],[.66,286,566,24,31,34],[.78,311,606,34,24,25],[.92,339,648,43,17,19],[1,344,660,46,16.3,17]],v)
  alpha=(.47+.2*ga(v-.62,0,.27,1))*(1-.5*sat((v-.91)/.09))
  g=2.3*cos(3*a+v*4)*ga(v-.58,0,.15,1)+2.6*ga(a,v-.35,.7,.08)
  g+=.98*ga(v-.765,wrap(a-.57),.142,.089)+.82*ga(v-.705,wrap(a+.4-.31*sin(15*v)),.157,.081)
  f=.829+.171*smooth((v-.67)/.33)
  x-=13*(1-smooth((v-.32)/.68));g*=.43
  return arr(509+S*(x+(w+g)*sin(a)*cos(alpha)*f),y-(w+g)*sin(a)*sin(alpha)*f,z+(d+g)*cos(a)*f)
 patch('15 • Bras'+lab,'Derme',arm,46,49,(256,392),skin,rev=S<0,cap=True)
 def sleeve(a,v):
  _,x,y,z,w,d=curve([[0,106,299,-5,19,21],[.07,118,309,-5,37,44],[.13,132,321,-4,45,54],[.24,149,344,-4,48,59],[.37,161,361,-3,52,61],[.58,180,395,-2,51,60],[.87,197,440,0,43,55],[1,205,458,0,42,53]],v)
  f=2.3*sin(13*a+5*v)*ga(v-.6,0,.31,1)+1.8*ga(v-.905,0,.012,1)+1.3*ga(v-.98,0,.014,1)
  x-=12;w*=.964;f*=.71;d*=.91
  return arr(509+S*(x+(w+f)*sin(a)*.89),y-(w+f)*sin(a)*.456,z+(d+f)*cos(a))
 patch('16 • Manche'+lab,'Tissu',sleeve,44,28,(302,196),cloth,rev=S<0)
 for val in [.904,.985]:
  a=np.linspace(-pi,pi,54)
  tube('13 • Surpiqûres','Fil',sleeve(a,a*0+val)+arr(S*.88*sin(a),-.46*sin(a),cos(a))*.51,.58,4)
 # Place piping on the combined silhouette of the torso and sleeve
 for dz in [9,17]:
  pts=[]
  for func in [jersey,sleeve]:
   av,vv=np.meshgrid(np.linspace(1.02,1.66,110)*S if func==jersey else np.linspace(1.02,1.66,110),np.linspace(0,.52,270))
   pos=func(av,vv)
   pts.extend(pos[ab(pos[...,2]-dz)<.5])
  pts=np.array(pts);out=[]
  for x in np.linspace(63,187,52):
   band=pts[ab(pts[:,0]-509-x*S)<1.35]
   if len(band):out.append([509+x*S,band[:,1].min(),dz])
  out=np.array(out)
  out[:,1]=gaussian_filter(out[:,1],1.2)+.55
  tube('17 • Passepoil','Ivoire',out,1.65,5)
 # One 46-edge outline splits into four 16-edge phalange rings.
 nm='15 • Bras'+lab
 tips=[]
 for j,(sx,sz,length,r) in enumerate([(375,76,80,7.9),(367,62,86,7.9),(360,48,80,7.25),(353,35,64,6.45)]):
  def finger(a,v):
   _,off,dz,radius=curve([[0,0,0,1.08],[.14,4,0,1],[.28,7,-1,.87],[.43,10,-2,.96],[.51,10,-2,.91],[.67,8,0,.75],[.79,4,1,.8],[.9,1,1,.72],[.96,-.8,1,.615],[.996,-1.2,1,.34],[1,-1.22,1,.16]],v)
   w=radius*r
   along=cos(a)*w;cross=sin(a)*w
   return arr(509+S*(sx+off-2*j*v*v+1.6*v*(1-j)+cross*.89+along*.46),725+(1-(1-v)**1.17)*length,sz+dz+along*.89-cross*.46+v*(1.55-j)*3.2)
  patch(nm,'Peau',finger,16,24,rev=S<0,cap=True)
  tips.append(parts[-1][2][0])
  top=finger(np.array(pi/2),np.array(.835))
  oval('20 • Ongles'+lab,'Ongle',top,(1.25,5.75,3.8),12,8,.33*S)
 rim=np.concatenate([tips[3][:7],tips[2][2:7],tips[1][2:7],tips[0][2:15],tips[1][10:15],tips[2][10:15],tips[3][10:]])
 def palm(a,v):
  y,x,w,d,z=curve([[660,344,16,17,46],[671,347,16,18.5,49],[686,351,17.6,24,52],[700,356,17,29,55],[715,363,14,30,56],[725,365,12,30,56]],v)
  press=1.2*ga(a+1.15,v-.54,.55,.3)
  target=arr(509+S*(x+(w+press)*sin(a)*.89+d*cos(a)*.46),y,z+d*cos(a)*.89-w*sin(a)*.46)
  target=blend(arm(a,v*0+1),target,sat(v*4))
  return blend(target,rim[np.rint((a/pi+1)*23).astype(int)%46],v**5)
 patch(nm,'Peau',palm,46,16,rev=S<0)
 ring=parts[-1][2]
 # perimeter around thenar pad measuring 8 columns by 6 rows
 opening=np.array([ring[6,i] for i in range(12,20)]+[ring[j,20] for j in range(6,12)]+[ring[12,i] for i in range(20,12,-1)]+[ring[j,12] for j in range(12,6,-1)])
 def thumb(a,v):
  y,x,w,z=curve([[691,345,12,67],[711,340,11.8,74],[728,338,9.3,78],[742,339,9,80],[755,341,8,82],[761,342,5.3,82],[763,342,2.4,82]],v)
  # first perimeter point at upper inner corner
  theta=a+pi-2.72
  q=arr(509+S*(x+w*sin(theta)),y,z+w*cos(theta))
  return blend(opening[np.rint((a/pi+1)*14).astype(int)%28],q,smooth(v*2.33))
 patch(nm,'Peau',thumb,28,21,rev=S<0,cap=True)
 oval('20 • Ongles'+lab,'Ongle',(509+S*340,751,89),(4.9,6.5,1.62))
 # Leg from pelvis to ankle. Patella, inner teardrop and twin calf volume.
 def leg(a,v):
  y,x,w,o,d=curve([[700,69,55,-5,70],[750,73,68,-7,80],[795,82,71,-2,82],[860,92,67,0,81],[914,98,57,4,72],[943,100,51,6,63],[973,103,46,9,54],[993,106,45,12,53],[1008,109,44,10,49],[1030,114,39,2,46],[1063,121,37,-4,45],[1113,130,45,-15,56],[1151,135,46,-18,56],[1182,139,42,-19,52],[1242,146,31,-16,39],[1311,151,23,-7,28],[1341,153,25,-5,29],[1374,153,24,-4,28]],v)
  w*=.926;d*=.928
  f=4*ga(a,y-993,.53,22)+3.1*ga(a+.86,y-962,.52,39)+3.6*ga(a-.89,y-897,.65,61)
  return arr(509+S*(x+(w+f)*sin(a)),y,o+(d+f)*cos(a))
 patch('21 • Jambes'+lab,'Derme',leg,40,64,(316,365),skin,rev=S<0,cap=True)
 def sock(a,v):
  y,x,w,o,d=curve([[1044,119,42,-4,49],[1055,121,43,-5,52],[1082,125,48,-9,58],[1089,126,46,-10,57],[1118,131,50,-15,61],[1159,136,51,-17,62],[1185,140,47,-18,58],[1244,146,35,-15,44],[1317,151,27,-6,33],[1341,153,30,-5,34],[1378,153,27,-4,30],[1404,153,25,-5,26]],v)
  w*=.946;d*=.947
  f=1.3*sin(98*v+cos(a)*3)*ga(v-.82,0,.13,1)+1.5*ga(v-.111,0,.008,1)+2.1*ga(v-.012,0,.01,1)
  return arr(509+S*(x+(w+f)*sin(a)),y+cos(a)*10*mx(0,1-7*v),o+(d+f)*cos(a))
 def knit(a,v,x,y,z):return arr(25,25,31)+noise(x,2)+((2+3*(v<.116))*sin(a*54)+1.3*cos(755*v))[...,None]
 patch('22 • Chaussettes'+lab,'Tissu',sock,42,48,(232,354),knit,rev=S<0)
 def tophem(a,v):
  p=sock(a,a*0)
  return p+arr(-S*sin(a)*2.1*v,.3*v+v*v*2,-cos(a)*2.1*v)
 patch('22 • Chaussettes'+lab,'Côtelé',tophem,42,4,rev=S>0)
 def shorts(a,v):
  y,x,w,d=curve([[672,63,70,94],[702,65,73,98],[738,67,77,102],[781,73,80,101],[805,79,79,97],[852,88,78,94],[892,94,80,91],[913,96,81,91]],v)
  w*=.974;d*=.963
  f=ga(v-.56,0,.44,1)*(3.9*sin(a*11+v*5)+2*sin(a*17-6*v))+1.4*ga(v-.925,0,.009,1)
  # flatten front over groin
  c=cos(a);s=sin(a)
  return arr(509+S*(x+(w+f)*s),y-10*v**3*s,-5+(d+f)*np.sign(c)*ab(c)**(.68+.32*v)+20*ga(s+1,v-.23,.36,.25)*c)
 patch('23 • Short'+lab,'Tissu',shorts,54,34,(384,246),cloth,rev=S<0)
 for val in [.932,.989]:
  a=np.linspace(-pi,pi,65)
  tube('13 • Surpiqûres','Fil',shorts(a,a*0+val)+arr(S*sin(a),0,cos(a))*1.65,.51,4)
 for phi in [1.32,1.42]:
  v=np.linspace(.13,.998,38)
  tube('17 • Passepoil','Ivoire',shorts(v*0+phi,v)+arr(S,0,.3)*.65,1.47,5)
# Central panel under the two front pleats
def yoke(a,v):
 y,w,d=curve([[684,121,94],[708,131,93],[745,131,88],[777,122,76],[796,87,57],[806,23,22]],v)
 return arr(509+sin(a)*w,y,cos(a)*d-5)
patch('23 • Short','Tissu',yoke,48,22,(484,138),cloth,cap=True)
print('atlas',shelves)
# Boots. Build each last from heel to toe, yawed 12 degrees.
last=[[-62,7,1395,1450],[-58,23,1371,1455],[-45,33,1364,1458],[-19,34,1364,1458],[0,33,1356,1456],[29,34,1352,1452],[55,36,1364,1451],[84,41,1389,1456],[114,44,1406,1459],[143,42,1415,1457],[162,32,1424,1452],[173,12,1434,1447],[175,2,1439,1444]]
for S in [-1,1]:
 lab=' G' if S>0 else ' D'
 def loc(x,y,z):return arr(509+S*(154+x*.977+z*.213),y,z*.977-x*.213)
 # Bare last and separate toe guides hidden beneath removable cleats
 def foot(a,v):
  z,w,t,b=curve([[-47,5,1402,1431],[-32,24,1363,1445],[0,26,1351,1445],[40,28,1366,1436],[84,35,1400,1441],[113,37,1413,1445],[128,26,1421,1443],[136,7,1427,1438]],v)
  return loc(w*sin(a),t+(b-t)*(.5-.5*cos(a)),z)
 patch('30 • Pied nu'+lab,'Peau',foot,28,26,rev=S<0,cap=True)
 for j in range(5):
  def toe(a,v):
   r=(10-j*1.11)*(.015+sin(v*pi)**.42)
   return loc(-25+16*j-j*j*.63+r*sin(a),1433-r*cos(a),111+v*(48-j*5))
  patch('30 • Pied nu'+lab,'Peau',toe,12,12,rev=S<0,cap=True)
 def shoe(a,v):
  z,w,top,bot=curve(last,v)
  c=cos(a)
  return loc(w*sin(a),top+(bot-top)*(.5-.5*np.sign(c)*ab(c)**.63),z)
 def leather(a,v,x,y,z):
  return arr(35,34,40)+noise(x,2.25)+3*sin(16*a+v*48)[...,None]*ga(v-.73,0,.13,1)[...,None]
 patch('24 • Empeigne'+lab,'Cuir',shoe,40,43,(268,210),leather,rev=S<0,cap=True)
 def sole(a,v):
  z,w,t,b=curve(last,v);c=cos(a)
  return loc(w*sin(a)*1.018,b-4+7*np.sign(c)*ab(c)**.43,z)
 patch('25 • Semelle'+lab,'Gomme',sole,32,36,rev=S<0,cap=True)
 for z in [-39,-7,79,115,144]:
  _,w,t,b=curve(last,(z+62)/237)
  for delta in [-1,1]:
   def cleat(a,v):
    y=b-2+(1478-b+2)*v;rad=7.8-2.1*v+1.6*ga(v,0,.2,1)
    return loc(w*.59*delta+sin(a)*rad,y,z+cos(a)*rad*1.25)
   patch('26 • Crampons'+lab,'Stud',cleat,10,5,rev=S<0,cap=True)
 for delta in [-1,1]:
  v=np.linspace(.09,.95,39)
  for angle in [1.73,1.81]:
   tube('27 • Coutures'+lab,'Fil',shoe(delta*angle+0*v,v)+arr(.56*S*delta,0,0),.51,4)
  for z0 in [103,119,135]:
   a=np.linspace(.1,1.65,14)*delta
   tube('27 • Coutures'+lab,'Fil',shoe(a,(z0+62-9*sin(ab(a)))/237)+arr(1.1*S*sin(a),-cos(a),0),.48,4)
  # two original blade-shaped inlays on each quarter
  for z0 in [-25,-6]:
   tube('28 • Marquage'+lab,'Argent',np.array([loc(delta*w,y,z0+z) for w,y,z in [(34,1422,0),(35,1415,10),(36,1402,25),(36,1392,34)]]),[.25,2.8,3.8,.15],6,10)
 for j in range(6):
  for delta in [-1,1]:
   a=delta*np.linspace(-.51,.51,10)
   v=(62+25+j*12+np.linspace(0,12,10))/237
   p=shoe(a,v);p[:,1]-=2.2+1.3*(1-(a/.51)**2)
   tube('29 • Lacets'+lab,'Lacet',p,2.1,7)
 for delta in [-1,1]:
  tube('29 • Lacets'+lab,'Lacet',np.array([loc(delta*x,y,z) for x,y,z in [(0,1349,31),(15,1344,35),(35,1351,36),(29,1356,39),(0,1348,31),(16,1347,40),(29,1362,49),(39,1381,52)]]),1.85,7,27)
# Back of the cranium follows the short occipital contour on the profile plate.
for nm,mat,p,uv,rev,cap in parts:
 if int(nm[:2]) in [1,8,9]:
  p[...,2]-=.14*mn(p[...,2],0)*smooth((231-p[...,1])/40)
  if int(nm[:2])==9:
   p[...,0]=509+(p[...,0]-509)*.969
   p[...,1]-=2.2*ga(p[...,1]-49,0,42,1)
  if int(nm[:2])==8:p[...,0]=509+(p[...,0]-509)*.98
# Dark piping under hems, visible from below.
for nm,mat,p,uv,rev,cap in parts[:]:
 k=int(nm[:2])
 if k in [11,16,23] and not cap:
  ring=p[-1];axis=ring.mean(axis=0)
  strip=np.stack([ring,ring*.975+axis*.025+[0,1.4,0],ring*.964+axis*.036+[0,-1.7,0]])
  parts.append((nm,'Côtelé',strip.astype('f'),uv[:3],rev,False))
if repaint:Image.fromarray(atlas).save('Atlas.png',compress_level=8)
with open('surfaces.bin','wb') as fp:pickle.dump(parts,fp,protocol=4)
# Compact spatially varying roughness in green. R and B are unused.
luma=np.array(Image.open('Atlas.png').convert('L').resize((1024,1024))).astype(float)
rr=np.random.default_rng(7704)
rough=clip(176-.13*luma+rr.normal(0,5,luma.shape)+gaussian_filter(rr.normal(0,27,luma.shape),2),131,197)
Image.fromarray(rough.astype(np.uint8)).save('Peau.png')
