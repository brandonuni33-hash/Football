import numpy as np
from scipy.ndimage import map_coordinates,gaussian_filter
from PIL import Image
def smooth(t):
 t=np.clip(t,0,1);return t*t*(3-2*t)
def ga(x,y,w,h):return np.exp(-(x/w)**2-(y/h)**2)
def sculpt(p,arm):
 x,y,z=p.T.copy()*1000;u=abs(x);s=np.sign(x);m=smooth((z-23)/46)*smooth((y-1490)/51)
 # Define the ramus below the cheek, broaden the rear jaw, taper the chin
 x+=s*(4.4*ga(u-49,y-1559,23,26)-3.4*ga(u-26,y-1532,18,14)+2.5*ga(u-52,y-1606,17,21))*smooth((z+36)/53)
 z+=m*(2.5*ga(u-39,y-1606,18,13)-2.5*ga(u-41,y-1582,13,16))
 # brow, orbital rim, almond-shaped aperture
 z+=m*(3.25*ga(u-27,y-1638,24,7)-1.2*ga(u-31,y-1619,13,4))
 x+=s*(u-31)*.21*ga(u-31,y-1625,22,10)*smooth((z-41)/19)
 y+=((u-31)*.081+-.12*np.tanh((y-1625)/2.6))*ga(u-31,y-1625,19,9)*smooth((z-39)/22)
 # tip, bridge, nasal wings
 z+=m*(2.2*ga(u,y-1609,7,18)+2.4*ga(u,y-1589,8,7)+2.5*ga(u-13,y-1585,4,4)-1.8*ga(u-8,y-1583,3,2))
 x+=s*m*(1.9*ga(u-13,y-1585,6,6)-.9*ga(u-6,y-1607,7,13))
 y+=m*(5.6*ga(u,y-1585,22,18)+1.2*ga(u-8,y-1585,8,5))
 # vermilion and chin projection
 z+=m*(-7.2*ga(u,y-1569,25,10)+2*ga(u-6,y-1566,6,3)+2.4*ga(u,y-1558,16,3.8)-1.6*ga(u,y-1551,17,5)+4.8*ga(u,y-1536,23,12))
 x+=s*m*-.35*ga(u-19,y-1562,10,7)
 y+=m*(.85*ga(u-5,y-1566,4,3)-.7*ga(u-20,y-1563,4,3)-2.4*ga(u,y-1528,20,10))
 x-=s*m*1.75*ga(u-31,y-1625,19,13)
 # asymmetric ear flare
 x+=s*(6.7+.32*s)*ga(u-78,y-1629,13,19)*smooth((30-z)/24)
 # Fingers curl around each palm according to distance from the metacarpals
 hand=arm*smooth((987-y)/68)
 a=smooth((895-y)/78)
 x+=s*hand*(4*ga(y-892,0,29,1)-10*a-6*a*a)
 z+=hand*(64-z)*(.18+.19*a)
 y+=hand*(950-y)*.102
 x+=s*hand*(2*a+2.5*ga(y-876,0,37,1))
 # anatomically separate thumb path
 thumb=ga(u-328,y-902,17,31)*smooth((z-80)/13)
 x+=s*thumb*7;z-=thumb*5
 return np.stack((x,y,z),axis=-1)*.001

def portrait(p):
 x,y,z=p.T.copy()*1000;u=abs(x);s=np.sign(x)
 f=smooth((z-23)/43)
 # angular jaw and zygomatic arch
 x+=s*(4.1*ga(u-48,y-1554,15,20)-2.4*ga(u-61,y-1582,11,15))*smooth((z+34)/55)
 z+=f*(3.6*ga(u-40,y-1606,17,10)-2.5*ga(u-41,y-1582,15,16)-2*ga(u-26,y-1549,12,10))
 # orbital fold, lid roll and inner canthus
 line=1631.2-.018*(u-31)**2+.073*(u-31)
 z+=f*ga(u-31,0,17,1)*(1.55*ga(y-line,0,1.8,1)-1.9*ga(y-line-2.6,0,1.35,1)+2*ga(y-1639,0,4,1)+1.4*ga(y-1619,0,2.1,1))
 x+=s*f*(u-30)*.075*ga(u-30,y-1625,22,10)
 y+=f*(.41*np.tanh((y-1625)/3)+.052*(u-30))*ga(u-30,y-1625,20,8)
 # bridge and lips
 x-=s*f*1.6*ga(u-14,y-1591,9,10)
 z+=f*(1.9*ga(u,y-1608,6,16)-2*ga(u,y-1551,16,4)+1.5*ga(u-6,y-1566,5,3)-2.1*ga(u,y-1562,18,1.1))
 # turn auricle forward about its root
 a=smooth((u-63)/17)*smooth((8-z)/17)*smooth((z+49)/19)*ga(y-1610,0,38,1)
 x+=s*a*(4.5-.15*(z+20));z+=a*9
 # sternomastoid, larynx and clavicular hollow
 neck=smooth((1531-y)/24)*smooth((y-1418)/22)*smooth((z+5)/35)
 d=u-(12+.39*(y-1444))
 z+=neck*(5.2*ga(d,0,7,1)-2.7*ga(d-11,0,8,1)+4*ga(u,y-1489,8,10)-5*ga(u,y-1443,11,12))
 x+=s*neck*(2.5*ga(d,0,9,1)+3*ga(u-42,y-1440,16,23))
 return np.stack((x,y,z),-1)*.001

def pigment():
 yy,xx=np.mgrid[0:1024,0:1024];x=(xx/1023-.5)*156;y=1700-yy/1023*202;u=abs(x)
 macro=np.asarray(Image.open('Macro.png').convert('RGB'),float)
 mx=658+x*np.interp(y,[1520,1562,1590,1625,1642],[5.3,5.25,5.5,5.25,5.23])
 my=np.interp(y,[1500,1520,1547,1562,1572,1589,1594,1626,1641,1672,1700],[1060,995,894,808,754,689,652,483,416,256,102])
 photo=np.stack([map_coordinates(c,(my,mx),order=1,mode='nearest') for c in macro.transpose(2,0,1)],-1)
 base=np.array([203.,127.,88.])
 detail=photo-gaussian_filter(photo,(2.3,2.3,0))
 w=smooth((y-1519)/27)*smooth((1677-y)/19)*smooth((54-u)/14)*smooth((y-1528-u*.86)/14)
 eye=smooth((9-abs(y-1626))/3)*smooth((u-11)/6)*smooth((50-u)/5)
 w*=1-eye
 rgb=base+w[...,None]*((photo-base)*.86+detail*.32+[12,7,6])
 brow=smooth((y-1632)/4)*smooth((1650-y)/5)*smooth((u-6)/5)*smooth((58-u)/6)
 rgb+=(photo-rgb)*brow[...,None]
 rgb-=ga(u-31,y-1629,22,6)[...,None]*[41,35,28]
 rgb-=ga(u-31,y-1620,16,2)[...,None]*[26,22,17]
 rgb-=ga(u,y-1562,18,1)[...,None]*[51,39,26]
 rgb+=ga(u,y-1558,14,2)[...,None]*[18,9,8]
 noise=np.random.default_rng(26).normal(0,1,y.shape)
 rgb+=noise[...,None]*1.6
 def save(a,name):Image.fromarray(a.clip(0,255).astype('uint8')).save(name+'.png')
 save(rgb,'Complexion')
 relief=gaussian_filter(noise,.65)+detail.mean(2)*w*.04
 dy,dx=np.gradient(relief)
 save(np.stack([128-21*dx,128+21*dy,254-2*(dx*dx+dy*dy)],-1),'Pores')
 save(143+noise*4-12*ga(u,y-1598,13,28)-21*ga(u,y-1562,22,7)+42*brow,'Gloss')
