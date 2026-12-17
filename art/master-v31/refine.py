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

def pigment():
 # 3D surface lookup table. Neutral margins are used for posterior surfaces.
 yy,xx=np.mgrid[0:1024,0:1024];x=(xx/1023-.5)*156;y=1700-yy/1023*202;u=abs(x)
 macro=np.asarray(Image.open('Macro.png').convert('RGB'),float)
 mx=659+x*np.interp(y,[1520,1562,1590,1625,1680],[5.3,5.63,5.05,5.03,5])
 my=np.interp(y,[1500,1519,1547,1562,1572,1589,1594,1626,1641,1672,1700],[1060,995,894,804,752,697,657,483,416,256,102])
 photo=np.stack([map_coordinates(c,(my,mx),order=1,mode='nearest') for c in macro.transpose(2,0,1)],-1)
 base=np.array([201.,128.,89.])
 detail=photo-gaussian_filter(photo,(2.3,2.3,0))
 weight=smooth((y-1518)/28)*smooth((1675-y)/23)*smooth((55-u)/19)
 weight*=1-smooth((17-abs(y-1626))/8)*smooth((u-11)/6)
 weight*=1-smooth((17-abs(y-1641))/6)*smooth((u-9)/7)
 weight*=smooth((y-1540)/28+.95*(1-smooth((u-19)/12)))
 weight*=1-.76*ga(u-9,y-1589,9,3)
 rgb=base+weight[...,None]*((photo-base)*.64+detail*.36+[8,5,4])
 rgb-=ga(u-31,y-1629,21,5)[...,None]*[52,48,35]
 rgb-=ga(u-31,y-1620,16,2)[...,None]*[22,20,18]
 rgb-=ga(u-29,y-1637,22,5)[...,None]*[23,22,18]
 rgb-=ga(u,y-1562,18,1.05)[...,None]*[48,38,27]
 rgb+=ga(u,y-1558,14,2)[...,None]*[18,9,8]
 rgb+=np.random.default_rng(26).normal(0,1.45,y.shape)[...,None]
 Image.fromarray(rgb.clip(0,255).astype('uint8')).save('Complexion.png')
