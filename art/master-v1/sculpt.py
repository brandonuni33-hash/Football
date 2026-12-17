"""STP A01. Parametric cage in plate coordinates. Front faces positive depth.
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
 return blend(np.array([204,132,94]),raw,t*.78)+noise(x,1.8)
def cloth(a,b,x,y,z):
 raw=sample(x,y)
 t=sat((cos(a)-.12)*2.4)*sat((70-raw[...,0])/18)
 t=mx(t,ga(x-590,y-352,24,34)**.09*sat((cos(a)-.51)*10)*((x>565)&(x<619)&(y<385)&(y>318)))
 t=mx(t,((x>354)&(x<395)&(y>830)&(y<892))*sat((cos(a)-.44)*8))
 base=arr(31+2*sin(17*a+b*19),31+2*sin(17*a+b*19),38+2*sin(17*a+b*19))
 return blend(base,raw+4,t)+noise(x,2.4)+2.5*cos(480*a+1350*b)[...,None]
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
# Cranium, mandible, orbital recess, nasal cartilage, nasolabial and chin relief
skull=[[45,3,-17,4],[54,41,-16,49],[72,59,-14,73],[95,66,-12,88],[115,65,-10,91],[134,61,-8,91],[150,58,-6,86],[166,57,0,81],[179,54,9,72],[191,51,21,59],[200,48,30,49],[208,42,37,42],[216,34,46,32],[224,27,51,29],[230,21,56,23],[234,15,60,16],[236,10,63,10],[237,3,65,3]]
def sculpt(X,y):
 x=ab(X)
 # Midface projects beyond the temple. Keep the jaw and brow planes distinct.
 z=5*ga(x-31,y-167,18,14)-4.3*ga(x-27,y-150,17,10)+4.8*ga(x-28,y-138,22,6)
 z+=3.8*ga(x-27,y-150,10,4)-3*ga(x-43,y-188,11,13)+3*ga(x,y-202,23,15)
 z+=10*ga(x,y-163,8.8,23)+12*ga(x,y-179,9,9.5)+7.3*ga(x-9,y-182,5.1,4.2)
 z-=3.5*ga(x-8,y-186,2.7,1.7)+2.4*ga(x,y-191,3,5)
 z+=3.3*ga(x-4,y-200,12,2.6)+3.4*ga(x,y-207,14,3.2)-1.4*ga(x,y-204,19,1.1)
 z+=3*ga(x,y-224,15,7)-1.8*ga(x,y-214,13,3)
 return z
def face(a,v):
 y,w,o,d=curve(skull,v)
 x=w*sin(a)
 z=o+d*cos(a)+sat(cos(a)*2)*(sculpt(x,y)*sat((237-y)/8)+(9+7*ga(y-202,0,24,1))*sin(a)**2*sat((226-y)/17))
 return arr(509+x,y,z)
def facecolor(a,b,x,y,z):
 raw=sample(x,y)
 X=ab(x-509)
 t=sat((cos(a)-.24)*2.65)*sat((236-y)*.34)
 raw=blend(raw,np.array([215,144,106]),sat((123-y)/10)*sat((y-90)/8)*sat((X-16)/6)*sat((48-X)/8)*.97)
 raw=blend(raw,np.array([163,91,65]),sat(1.6-((X-27)/12.1)**2-((y-150.8)/4.3)**2))
 raw=blend(raw,np.array([171,100,75]),ga(X-29,y-136,22,4)*.68)
 rgb=blend(np.array([199,125,89]),raw,t)
 fade=sat((118+15*sat((X-44)/11)+47*sat((.49-cos(a))*.88)-y)*.042)*sat((.8-cos(a))*4.3)
 return blend(rgb,np.array([25,20,23]),fade*.94)+noise(x,1.4)
patch('01 • Visage','Derme',face,112,112,(768,464),facecolor,cap=True)
def surf(x,y):
 v=(np.array(y)-45)/192
 w=curve(skull,v)[1]
 return face(np.arcsin(clip((np.array(x)-509)/w,-1,1)),v)[...,2]
# Ears: rolled helix, concha and antihelix
for side in [-1,1]:
 S=side
 def ear(a,v):
  y,w,h,d=curve([[135,.5,71,1],[138,6,68,6],[145,9,66,9],[158,10,64,10],[170,9,61,9],[181,7,58,8],[184,1,56,1]],v)
  return arr(509+S*(h-2.7+sin(a)*w),y,-1+cos(a)*d+sin(a)*5-5*ga(y-149,0,13,1))
 patch('02 • Oreilles','Derme',ear,22,20,(114,100),skin,rev=S<0,cap=True)
 oval('02 • Oreilles','Conque',(509+S*65,157,8.6),(6,13,2.7),18,12,.16*S)
 tube('02 • Oreilles','Peau',[(509+S*x,y,z) for x,y,z in [(57,151,6),(62,142,8),(70,138,9),(74,143,10),(73,158,13),(68,169,11),(60,177,7)]],[1,2.1,2.4,2.6,2.2,2,1.2],8,22)
 tube('02 • Oreilles','Peau',[(509+S*x,y,z) for x,y,z in [(60,169,9),(66,159,12),(67,150,12),(63,147,10)]],[1.3,1.6,1.2,.3],7,12)
 # Lid geometry follows orbital surface, sclera is a curved almond.
 def eye(a,v):
  t=cos(a);x=509+S*(27+t*13.2*(.003+.997*v))
  y=150.8-1.08*t*v+sin(a)*v*(4.64-1.0*sat(-sin(a)))
  return arr(x,y,surf(x,y)+.82+1.35*(1-v*v))
 def darkeye(a,b,x,y,z):
  X=x-509-S*26.15;Y=y-150.74
  r=np.hypot(X,Y);theta=np.arctan2(Y,X)
  fibres=sin(49*theta+cos(theta*9))+cos(theta*32+r*1.7)
  gold=arr(92,53,30)+(5*fibres+4.4*Y)[...,None]
  iris=blend(np.array([31,18,16]),gold,sat((5.1-r)*1.6))
  iris=blend(iris,np.array([15,12,16]),sat((3.65-r)*2))
  white=arr(228,211,200)-25*b[...,None]**4
  pixels=blend(white,iris,sat((5.93-r)*2.1))
  pixels*=1-.31*(b*b*sat(-sin(a)*1.6))[...,None]
  return blend(pixels,np.array([255,246,233]),ga(X+1.53,Y+.47,1.08,1.08)+.33*ga(X-2,Y-1.8,.4,.4))
 patch('03 • Yeux','Cornée',eye,56,13,(330,98),darkeye,rev=S>0)
 for upper in [-1,1]:
  t=np.linspace(-1,1,37);x=509+S*(27+t*13.3);arc=sqrt(mx(0,1-t*t))
  y=150.8-1.08*t+upper*arc*(4.64-1.0*arc if upper<0 else 4.62)
  z=surf(x,y)
  tube('04 • Paupières','Peau',arr(x,y+upper*1.2,z+.54),1.42*(1-.65*t*t),10)
  tube('04 • Paupières','Cils' if upper<0 else 'Conque',arr(x,y,z+1.14),(1.04 if upper<0 else .34)*(1-.6*t*t),8)
  if upper<0:
   yy=y-3.1*arc
   tube('04 • Paupières','Conque',arr(x,yy,surf(x,yy)+.15),.41*arc+.01,6)
 x=509+S*np.array([12,18,28,39,47,51]);y=np.array([139,138,136,134.25,135,137])
 tube('05 • Sourcils','Cils',arr(x,y,surf(x,y)-.42),[1,2.15,2.21,1.86,.97,.07],9,26)
 x=509+S*np.array([5,7,10,12]);y=np.array([186,185,185,186])
 tube('06 • Nez','Ombre',arr(x,y,surf(x,y)+.05),[.22,.72,.69,.1],7,10)
x=np.linspace(489,529,39);y=204-.8*ga(ab(x-509)-5,0,4,1)+.65*ga(x-509,0,2.6,1)
tube('07 • Lèvres','Bouche',arr(x,y,surf(x,y)+.1),.23+.46*sqrt(mx(0,1-((x-509)/20)**2)),8)
# Hair. A tapered fade with interlocking sculpted locks and loose terminal strands.
def cap(a,v):
 t=v*(1.425+.59*(1-cos(a))*.5+.061*cos(a*3)+.035*sin(a*7))+.003
 return arr(509+68*sin(a)*sin(t),108-68*cos(t),-11+94*cos(a)*sin(t))
patch('08 • Dégradé','Racines',cap,50,21)
for band,count in enumerate([5,11,16,19,21,22,22,21]):
 for j in range(count):
  a=(j+rng.uniform(-.22,.22)+band*.54)*2*pi/count
  t=(band+.56)/8*(1.33+.235*(1-cos(a))+.083*sin(a*5))
  v=arr(sin(a)*sin(t),-cos(t),cos(a)*sin(t))
  c=arr(509,107,-10)+arr(63,61,82)*v
  w=norm(arr(cos(a),0,-sin(a)));q=np.cross(v,w)
  theta=rng.uniform(-.84,.84)+.4*sin(a*3)
  w,q=cos(theta)*w+sin(theta)*q,cos(theta)*q-sin(theta)*w
  T=np.linspace(-2.01,rng.uniform(3.21,4.35),15);r=rng.uniform(8.7,13.9)
  pts=c+r*(np.outer(cos(T),v)+np.outer(sin(T)*1.25,w)+np.outer(T*.45,q))
  widths=r*np.array([.16,.41,.58,.67,.67,.63,.54,.48,.41,.36,.3,.25,.19,.09,.014])
  tube('09 • Boucles','Ébène' if j%3 else 'Mèche',pts,widths,7)
  for offset in [-1,0,1]:
   wave=norm(np.outer(cos(T),v)+np.outer(sin(T),w))
   axis=q*sin(offset*.8)+wave*cos(offset*.8)
   ridge=pts+widths[:,None]*axis*.93+np.outer(sin(T*2.35+offset),w)*.84
   tube('09 • Boucles','Ébène' if offset else 'Mèche',ridge,widths*.14,5)
  if band>4 and j%2==0:
   tube('09 • Boucles','Mèche',pts+wave*widths[:,None]*1.18,widths*.051,4)
# Curls swept back from the temples widen toward the temples
for j in range(17):
 a=(j-8)*.134
 anchor=arr(509+64*sin(a),91-5*cos(3*a)+3.6*sin(j*3.9),-11+91*cos(a))
 axis=arr(cos(a),0,-sin(a));fr=arr(sin(a),0,cos(a))
 T=np.linspace(-2.2,3.8,25)
 r=7.1+2.6*cos(j*4)
 pts=anchor+np.outer(sin(T)*r*1.3*(-1 if j>8 else 1),axis)+np.outer(-cos(T)*r,arr(0,1,0))+np.outer(2.2*T+cos(T)*2,fr)
 rad=.05+(sin(np.linspace(.001,pi-.001,25))**1.2)*4.7
 tube('09 • Boucles','Ébène',pts,rad,7)
 for sign in [-1,1]:
  tube('09 • Boucles','Mèche',pts+np.outer(rad,fr)*.82+np.outer(rad,axis)*sign*.43,rad*.15,4)
for S in [-1,1]:
 for j in range(6):
  lock=np.array([(509+S*(x+j*.84),y+j*.36,z-j*.68) for x,y,z in [(18,83,56),(27,81,69),(35,90,74),(37,101,72),(34,109,74),(29,114,76),(26,111,76)]])
  tube('09 • Boucles','Ébène' if j%2==0 else 'Mèche',lock,np.array([6,7,6,3.7,1.9,.8,.05])*(1-.18*j),8,24)
# Neck and clavicular transition
def neck(a,v):
 y,w,o,d=curve([[159,39,-6,39],[195,44,-7,51],[229,43,-5,50],[248,45,-4,52],[264,49,-3,54],[280,55,-3,57],[317,63,-6,64]],v)
 return arr(509+w*sin(a),y,o+d*cos(a)+2.6*ga(ab(a)-(.81-(y-205)*.006),y-252,.1,49))
patch('10 • Cou','Derme',neck,52,30,(318,156),skin,cap=True)
# Kit, the shoulders and chest use a single UV chart.
torso=[[0,45,-3,54],[.06,98,-5,76],[.13,142,-6,85],[.19,152,-7,88],[.26,151,-4,100],[.34,141,1,112],[.41,134,0,108],[.55,120,-2,94],[.64,115,-5,87],[.73,116,-7,88],[.8,121,-8,94],[.9,130,-8,99],[1,139,-7,103]]
def jersey(a,v):
 _,w,o,d=curve(torso,v);c=cos(a);s=sin(a)
 Y=244+55*mx(c,0)**1.5*(1-.48*ab(s))+4*c
 y=244+v*464+(Y-244)*mx(1-v/.4,0)**1.28+5*c*v**4-9*ga(v-.085,a-pi/2,.055,.65)-9*ga(v-.085,a+pi/2,.055,.65)
 # diagonal folds gathered at waist, longitudinal folds in chest
 fold=ga(v-.876,0,.123,1)*(5*sin(71*v+4*c+2*s)+2.4*sin(120*v+6*s)+2*cos(85*v+8*a))
 fold+=ga(v-.67,0,.22,1)*ga(ab(c)-.54,0,.37,1)*(3.6*sin(a*22+v*15)+3*cos(18*a-v*8))
 fold+=2*ga(v-.37,0,.17,1)*cos(a*20-v*2)+ga(v-.19,0,.087,1)*sin(28*a)*2.1
 fold+=1.3*ga(v-.993,0,.008,1)+.98*ga(v-.96,0,.004,1)
 p=arr(509+(w+fold)*s,y,o+(d+fold+4*ga(ab(s)-.44,v-.32,.28,.1))*c)
 inner=neck(a,clip((y-159)/158,0,1))
 return blend(p,inner,sat(.96-v/.021))+arr(sin(a),0,cos(a))*ga(v-.03,0,.026,1)[...,None]*2.8
patch('11 • Maillot','Tissu',jersey,80,74,(974,464),cloth)
def collar(a,v):
 t=jersey(a,.037*v);t[...,1]-=3.0;t[...,0]+=sin(a)*(3.1-.1*v);t[...,2]+=cos(a)*(3.1-.1*v)
 return t
patch('12 • Bord côte','Côtelé',collar,96,10)
def rib(a,v):
 p=collar(a,0*v)
 p[...,0]-=sin(a)*v*6;p[...,2]-=cos(a)*v*6;p[...,1]+=v*v*2
 return p
patch('12 • Bord côte','Côtelé',rib,96,4,rev=True)
for val in [.959,.99,.037]:
 a=np.linspace(-pi,pi,132);t=jersey(a,np.full_like(a,val))
 tube('13 • Surpiqûres','Fil',t+arr(sin(a),0,cos(a))*.8,.49,5)
# Undersuit body, kept as a separate editable surface under garments.
def body(a,v):
 y,w,o,d=curve([[268,66,-4,55],[295,128,-4,70],[334,146,-4,80],[390,133,-1,96],[469,112,-4,87],[560,96,-6,76],[625,106,-3,79],[710,123,-6,91],[755,118,-6,90],[784,72,0,70],[794,25,5,45]],v)
 return arr(509+w*sin(a),y,o+d*cos(a))
patch('14 • Gabarit interne','Peau',body,42,38,cap=True)
for S in [-1,1]:
 lab=' G' if S==1 else ' D'
 # Acromion to wrist, orthogonal cross sections around an articulated centreline
 def arm(a,v):
  _,x,y,z,w,d=curve([[0,132,309,-4,21,29],[.08,155,350,-4,35,43],[.16,177,390,-3,37,44],[.27,202,441,0,35,43],[.36,220,470,3,36,43],[.44,235,498,6,29,35],[.48,245,511,7,28,30],[.51,251,518,11,29,32],[.56,264,535,16,34,36],[.66,286,566,24,31,34],[.78,311,606,34,24,25],[.92,339,648,43,17,19],[1,344,660,46,16.3,17]],v)
  alpha=(.47+.2*ga(v-.62,0,.27,1))*(1-.5*sat((v-.91)/.09))
  g=2.3*cos(3*a+v*4)*ga(v-.58,0,.15,1)+2.6*ga(a,v-.35,.7,.08)
  g+=.98*ga(v-.765,wrap(a-.57),.142,.089)+.82*ga(v-.705,wrap(a+.4-.31*sin(15*v)),.157,.081)
  return arr(509+S*(x+(w+g)*sin(a)*cos(alpha)),y-(w+g)*sin(a)*sin(alpha),z+(d+g)*cos(a))
 patch('15 • Bras'+lab,'Derme',arm,46,49,(256,392),skin,rev=S<0,cap=True)
 def sleeve(a,v):
  _,x,y,z,w,d=curve([[0,106,299,-5,19,21],[.07,118,309,-5,37,44],[.13,132,321,-4,45,54],[.24,149,344,-4,48,59],[.37,161,361,-3,52,61],[.58,180,395,-2,51,60],[.87,197,440,0,43,55],[1,205,458,0,42,53]],v)
  f=2.3*sin(13*a+5*v)*ga(v-.6,0,.31,1)+1.8*ga(v-.905,0,.012,1)+1.3*ga(v-.98,0,.014,1)
  return arr(509+S*(x+(w+f)*sin(a)*.89),y-(w+f)*sin(a)*.456,z+(d+f)*cos(a))
 patch('16 • Manche'+lab,'Tissu',sleeve,44,28,(302,196),cloth,rev=S<0)
 for val in [.904,.985]:
  a=np.linspace(-pi,pi,72)
  tube('13 • Surpiqûres','Fil',sleeve(a,a*0+val)+arr(S*.88*sin(a),-.46*sin(a),cos(a)),.63,5)
 # Place piping on the combined silhouette of the torso and sleeve
 for dz in [9,17]:
  pts=[]
  for func in [jersey,sleeve]:
   av,vv=np.meshgrid(np.linspace(1.02,1.66,110)*S if func==jersey else np.linspace(1.02,1.66,110),np.linspace(0,.52,270))
   pos=func(av,vv)
   pts.extend(pos[ab(pos[...,2]-dz)<.5])
  pts=np.array(pts);out=[]
  for x in np.linspace(70,204,82):
   band=pts[ab(pts[:,0]-509-x*S)<1.35]
   if len(band):out.append([509+x*S,band[:,1].min(),dz])
  out=np.array(out)
  out[:,1]=gaussian_filter(out[:,1],1.2)+.55
  tube('17 • Passepoil','Ivoire',out,1.78,7)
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
  theta=a+pi-2.37
  q=arr(509+S*(x+w*sin(theta)),y,z+w*cos(theta))
  return blend(opening[np.rint((a/pi+1)*14).astype(int)%28],q,sat(v*2.7))
 patch(nm,'Peau',thumb,28,21,rev=S<0,cap=True)
 oval('20 • Ongles'+lab,'Ongle',(509+S*340,751,89),(4.9,6.5,1.62))
 # Leg from pelvis to ankle. Patella, inner teardrop and twin calf volume.
 def leg(a,v):
  y,x,w,o,d=curve([[700,69,55,-5,70],[750,73,68,-7,80],[795,82,71,-2,82],[860,92,67,0,81],[914,98,57,4,72],[943,100,51,6,63],[973,103,46,9,54],[993,106,45,12,53],[1008,109,44,10,49],[1030,114,39,2,46],[1063,121,37,-4,45],[1113,130,45,-15,56],[1151,135,46,-18,56],[1182,139,42,-19,52],[1242,146,31,-16,39],[1311,151,23,-7,28],[1341,153,25,-5,29],[1374,153,24,-4,28]],v)
  f=6.4*ga(a,y-993,.53,22)+5.7*ga(a+.86,y-962,.52,39)+3.6*ga(a-.89,y-897,.65,61)
  return arr(509+S*(x+(w+f)*sin(a)),y,o+(d+f)*cos(a))
 patch('21 • Jambes'+lab,'Derme',leg,40,64,(316,365),skin,rev=S<0,cap=True)
 def sock(a,v):
  y,x,w,o,d=curve([[1044,119,42,-4,49],[1055,121,43,-5,52],[1082,125,48,-9,58],[1089,126,46,-10,57],[1118,131,50,-15,61],[1159,136,51,-17,62],[1185,140,47,-18,58],[1244,146,35,-15,44],[1317,151,27,-6,33],[1341,153,30,-5,34],[1378,153,27,-4,30],[1404,153,25,-5,26]],v)
  f=1.5*sin(98*v+cos(a)*3)*ga(v-.82,0,.13,1)+1.5*ga(v-.111,0,.008,1)+2.1*ga(v-.012,0,.01,1)
  return arr(509+S*(x+(w+f)*sin(a)),y+cos(a)*10*mx(0,1-7*v),o+(d+f)*cos(a))
 def knit(a,v,x,y,z):return arr(25,25,31)+noise(x,2)+((2+3*(v<.116))*sin(a*54)+1.3*cos(755*v))[...,None]
 patch('22 • Chaussettes'+lab,'Tissu',sock,42,48,(232,354),knit,rev=S<0)
 def shorts(a,v):
  y,x,w,d=curve([[672,63,70,94],[702,65,73,98],[738,67,77,102],[781,73,80,101],[805,79,79,97],[852,88,78,94],[892,94,80,91],[913,96,81,91]],v)
  f=ga(v-.56,0,.44,1)*(3.9*sin(a*11+v*5)+2*sin(a*17-6*v))+1.4*ga(v-.925,0,.009,1)
  # flatten front over groin
  c=cos(a);s=sin(a)
  return arr(509+S*(x+(w+f)*s),y-11*v**3*s,-5+(d+f)*np.sign(c)*ab(c)**(.68+.32*v)+20*ga(s+1,v-.23,.36,.25)*c)
 patch('23 • Short'+lab,'Tissu',shorts,54,34,(384,246),cloth,rev=S<0)
 for val in [.932,.989]:
  a=np.linspace(-pi,pi,82)
  tube('13 • Surpiqûres','Fil',shorts(a,a*0+val)+arr(S*sin(a),0,cos(a))*1.65,.55,5)
 for phi in [1.32,1.42]:
  v=np.linspace(.13,.998,38)
  tube('17 • Passepoil','Ivoire',shorts(v*0+phi,v)+arr(S,0,.3)*.65,1.53,7)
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
   tube('27 • Coutures'+lab,'Fil',shoe(delta*angle+0*v,v)+arr(.56*S*delta,0,0),.55,5)
  for z0 in [103,119,135]:
   a=np.linspace(.1,1.65,14)*delta
   tube('27 • Coutures'+lab,'Fil',shoe(a,(z0+62-9*sin(ab(a)))/237)+arr(1.1*S*sin(a),-cos(a),0),.52,5)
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
  p[...,2]-=.136*mn(p[...,2],0)
  if int(nm[:2])==9:
   p[...,0]=509+(p[...,0]-509)*.954
   p[...,1]-=3.7*ga(p[...,1]-49,0,42,1)
  if int(nm[:2])==8:p[...,0]=509+(p[...,0]-509)*.98
# Dark piping under hems, visible from below.
for nm,mat,p,uv,rev,cap in parts[:]:
 k=int(nm[:2])
 if k in [11,16,23] and not cap:
  ring=p[-1];axis=ring.mean(axis=0)
  strip=np.stack([ring,ring*.975+axis*.025+[0,1.4,0],ring*.87+axis*.13+[0,-2,0]])
  parts.append((nm,'Côtelé',strip.astype('f'),uv[:3],rev,False))
if repaint:Image.fromarray(atlas).save('Atlas.png',compress_level=8)
with open('surfaces.bin','wb') as fp:pickle.dump(parts,fp,protocol=4)
