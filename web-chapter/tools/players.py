"""Generate the Street to Pro cast and authored motion clips; metres, Y up, +Z forward.
Run with Python 3, numpy, scipy. No downloaded meshes, motion capture or textures.
"""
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
# Shirt & folds, stitched hem, high raglan collar and trim
def fabric(x,y,z,t,k,l):
    amt=(1-abs(y-1.09)*3)
    fold=sin(10*t+4*y)*.005+sin(7*t+13*y)*.006
    return (x+fold*amt*sin(t),y+.008*sin(3*t+y*17)*amt,z+fold*amt*cos(t)),l+fold*amt*7
loft(torso,shirt,[(.913,.154,.116,0,0,.79),(.933,.165,.118),(.982,.16,.118,.004),
 (1.01,.167,.112,.006,0,.91),(1.046,.151,.105,.004,0,.82),(1.11,.152,.105,.002),
 (1.165,.169,.108,.002),(1.245,.19,.114,.004),(1.298,.2,.1),(1.334,.168,.085),
 (1.365,.082,.071,0,0,.83)],24,shape=fabric,flat=.87)
loft(torso,trim,[(.914,.162,.12),(.924,.164,.121)],24,shape=fabric,flat=.87)
loft(torso,skin,[(1.33,.069,.061,0,0,.78),(1.38,.053,.054,0,0,.89),(1.419,.05,.05,.002,0,.67),(1.474,.062,.06,.008,0,.74)])
loft(torso,trim,[(1.352,.109,.089),(1.375,.078,.073),(1.374,.055,.057)],18,shape=lambda x,y,z,t,k,l:((x,y-max(0,cos(t))**4*.024,z+.018*cos(t)),l))
# Crest
for s in (-1,1):
    x=s*.083
    if s==1:
        loft('chest',trim,[(1.212,.003,.003,.112,x),(1.225,.018,.004,.112,x),(1.252,.019,.004,.111,x)],8,flat=.45)
        stroke('chest',accent,[(x,1.22,.117,.002),(x,1.247,.117,.004)])
    else:
        for i in range(3):
            stroke('chest',trim,[(x+i*.01-.008,1.226,.115,.003),(x+i*.01,1.233+i*.006,.115,.003)],4)
# Shorts seat
loft('hips',shorts,[(.755,.119,.078,0,0,.65),(.807,.157,.111),(.886,.159,.119,0,0,.8),(.96,.145,.105,0,0,.68)],18)
for side,s in [('left_',1),('right_',-1)]:
    thigh=side+'upper_leg'; calf=side+'lower_leg'; foot=side+'foot'
    legs=bilinear((.04,foot),(.135,calf),(.41,calf),(.525,thigh),(.743,thigh),(.947,'hips'))
    loft(legs,skin,[(.348,.044,.044,-.011,.087),(.386,.047,.046,-.007,.087),(.427,.047,.048,.002,.087),
        (.468,.051,.056,.008,.087),(.49,.053,.053,.008,.087),(.545,.06,.064,.007,.084),
        (.626,.071,.074,.006,.082,.84),(.694,.066,.074,0,.079,.63)],14,s)
    def folds(x,y,z,t,k,l):
        a=.005*sin(6*t+y*5)*min(1,(.887-y)*6)
        return (x+a*sin(t),y+.008*cos(t),z+a*cos(t)),l+a*12
    loft(legs,shorts,[(.615,.092,.093,.003,.09,.83),(.628,.093,.094,.003,.09),
       (.694,.089,.092,0,.088,.93),(.772,.09,.109,0,.08),(.81,.092,.117,0,.076),(.864,.085,.11,0,.074,.86)],16,s,folds)
    loft(legs,trim,[(.617,.095,.096,.003,.09),(.628,.096,.097,.003,.09)],16,s,folds)
    stroke(legs,trim,[(s*.185,.627,0,.006),(s*.177,.694,0,.007),(s*.171,.777,0,.007),(s*.163,.85,0,.006)])
    # Socks taper around the calf, inset bands
    loft(legs,sock,[(.058,.032,.037,0,.087),(.103,.035,.037,0,.087,.73),(.138,.034,.036,0,.087,.87),
        (.145,.036,.038,0,.087),(.153,.033,.036,0,.087,.89),(.213,.041,.046,-.009,.087),
        (.31,.057,.064,-.015,.087),(.356,.055,.059,-.012,.087),(.389,.051,.053,-.007,.087)],14,s)
    for y,h,c in [(.348,.009,shirt),(.365,.017,shirt)]:
        loft(legs,c,[(y,.057,.061,-.012,.087),(y+h,.056,.06,-.011,.087)],14,s)
    # Football trainers with contrast outsole, laces and side flash
    def shoe(x,y,z,t,k,l):
        return (x+s*max(z,0)*.05,y+.006*max(0,cos(t))**6,z),l
    loft(foot,sole,[(.002,.048,.123,.062,.087,.67),(.013,.054,.127,.062,.087),(.026,.054,.127,.062,.087)],16,s,shoe,.73)
    loft(foot,boot,[(.021,.053,.129,.062,.087,.72),(.038,.054,.129,.062,.087),(.056,.05,.116,.061,.087),
        (.069,.047,.08,.03,.087),(.09,.044,.069,.012,.087),(.107,.042,.053,-.005,.087),(.096,.03,.042,0,.087,.51)],16,s,shoe,.77)
    for i in range(4):
        z=.048+i*.017; y=.111-i*.01
        stroke(foot,white,[(s*.064,y-.009,z,.0025),(s*.09,y,z,.003),(s*.115,y-.009,z,.0025)],4)
    stroke(foot,trim,[(s*.14,.065,-.018,.001),(s*.137,.05,.045,.009),(s*.146,.049,.122,.001)])
    # Sleeves, arms, wrist tape
    arm=side+'upper_arm'; fore=side+'lower_arm'; hand=side+'hand'
    arms=bilinear((.756,hand),(.839,fore),(.98,fore),(1.071,arm),(1.268,arm),(1.378,'chest'))
    loft(arms,skin,[(.772,.024,.027,0,.238),(.805,.025,.03,0,.237),(.866,.029,.035,0,.233),
        (.954,.041,.048,0,.229),(.992,.04,.043,0,.227), (1.028,.034,.04,-.003,.225),
        (1.068,.039,.043,.001,.22),(1.123,.046,.054,.003,.216,.88),(1.205,.046,.051,0,.2,.57)],12,s)
    loft(arms,shirt,[(1.131,.064,.072,0,.212,.85),(1.154,.065,.074,0,.212),
        (1.223,.066,.079,0,.205),(1.285,.072,.089,0,.185),(1.329,.064,.079,0,.166),
        (1.347,.029,.05,0,.149)],14,s)
    loft(arms,trim,[(1.134,.066,.074,0,.212),(1.154,.067,.076,0,.212)],14,s)
    stroke(arms,trim,[(s*.098,1.362,0,.007),(s*.164,1.344,0,.01),(s*.226,1.326,0,.01),(s*.25,1.29,0,.011),(s*.272,1.22,0,.009),(s*.276,1.159,0,.009)])
    if s==1: loft(arms,trim,[(.803,.027,.032,0,.237),(.839,.029,.035,0,.235)],10,s)
    # Palm, thumb and curved fingers
    loft(arms,glove,[(.703,.018,.032,0,.242,.87),(.725,.022,.038,0,.242),(.758,.025,.04,0,.24),(.8,.024,.03,0,.238)],10,s)
    stroke(hand,glove,[(s*.232,.763,.019,.014),(s*.221,.73,.041,.013),(s*.21,.708,.049,.009)])
    for i in range(4):
        z=.026-i*.017; y=.642+(.012,.002,.009,.023)[i]
        stroke(hand,glove,[(s*.244,.724,z,.012),(s*.24,(y+.724)*.5,z,.01),(s*.222,y,z,.008),(s*.213,y+.003,z,.004)],6,.93)
# Jaw, cheekbone, recessed eye sockets, brows, nose, ears
H='head'
def visage(x,y,z,t,k,l):
    if z>.03:
        eye=math.exp(-((abs(x)-.038)/.024)**2-((y-1.523)/.016)**2)
        z-=.007*eye
        l-=.12*eye
    return (x,y,z),l
loft(H,skin,[(1.397,.017,.031,.052,0,.76),(1.404,.034,.052,.04,0,.83),
    (1.42,.051,.07,.026),(1.448,.072,.088,.011),(1.475,.081,.099,.003),
    (1.498,.087,.104,.001),(1.521,.086,.102,.001),(1.541,.088,.104,.001),
    (1.575,.086,.1,0),(1.612,.071,.089,0),(1.64,.045,.055),(1.649,.018,.024)],24,shape=visage,flat=.87)
loft(H,skin,[(1.466,.006,.007,.102,0,.67),(1.471,.013,.013,.105,0,.86),(1.479,.013,.015,.11),(1.49,.009,.012,.107),(1.526,.008,.004,.098)],10)
stroke(H,0x793f3c,[(-.021,1.446,.097,.0008),(0,1.445,.102,.0027),(.021,1.448,.097,.0012)])
stroke(H,0x351b21,[(-.023,1.448,.097,.001),(-.003,1.448,.104,.0014),(.021,1.45,.097,.001)])
for s in (-1,1):
    pearl(H,skin,(s*.084,1.492,-.004),(.014,.028,.018))
    pearl(H,skin,(s*.089,1.493,.005),(.009,.019,.012),8,.72)
    pearl(H,skin,(s*.01,1.47,.116),(.004,.002,.003),6,.46)
    # Almond eyes on a sloped plane, eyelid and tapered brow
    def lid(x,y,z,t,k,l):
        return (x,y+.14*(abs(x)-.036),z-.34*(abs(x)-.036)),l
    loft(H,white,[(1.51,.012,.003,.097,.036),(1.519,.023,.005,.096,.036),(1.528,.017,.004,.096,.036)],12,s,lid)
    pearl(H,0x473025,(s*.035,1.519,.1),(.0102,.0108,.004))
    pearl(H,ink,(s*.034,1.52,.103),(.0061,.0077,.002))
    pearl(H,white,(s*.035-.0035,1.524,.105),(.0024,.0024,.001),6)
    stroke(H,ink,[(s*.014,1.518,.103,.0008),(s*.028,1.527,.103,.0023),(s*.046,1.53,.1,.0026),(s*.061,1.525,.088,.001)])
    stroke(H,ink,[(s*.012,1.536,.106,.002),(s*.025,1.538,.105,.0046),(s*.048,1.545,.096,.004),(s*.065,1.541,.081,.001)])
# Buzz, waves, curly top, locks, cornrows, swept
for h in range(6):
    m=Mesh('Coiffure'+str(h)); meshes.append(m)
    def hairline(x,y,z,t,k,l):
        c=cos(t); fringe=(.037*c+.035*max(c,0)+.026*abs(sin(t))**4)
        return (x,y+fringe*max(0,(1.59-y)/.102),z),l
    loft(H,hair,[(1.474,.084,.093,.003,0,.71),(1.49,.091,.111,.001,0,.78),(1.537,.094,.112,.001,0,.88),
        (1.59,.091,.106),(1.625,.078,.092),(1.65,.048,.057),(1.657,.018,.025)],20,shape=hairline)
    if h==1:
        for i in range(-4,5):
            x=i*.016
            stroke(H,hair,[(x,1.565,.099-4*x*x,.007),(x-.014,1.609,.083-3*x*x,.015),
                        (x+.015,1.639-4*x*x,.035,.023),(x,1.646-4*x*x,-.041,.014),(x,1.607,-.082+3*x*x,.005)],7,rng.uniform(.75,1))
    if h==2:
        for i in range(34):
            a=i*2.3999; r=sqrt(i/33)
            pearl(H,hair,(sin(a)*.087*r,1.667-.067*r*r,cos(a)*.092*r),(.029,.031,.031),6,rng.uniform(.69,1))
    if h==3:
        for i in range(23):
            a=i*2.4; c=cos(a); b=sin(a); t=rng.uniform(.86,1.08)
            stroke(H,hair,[(0,1.646,.014,.013),(b*.055,1.667,c*.06,.018),
              (b*.095,1.626,c*.101,.014),(b*.106,1.57,c*.113,.012),(b*.108*t,1.514+c*.054+rng.uniform(-.026,.018),c*.111*t,.009)],6,rng.uniform(.65,1))
    if h==4:
        for i in range(-4,5):
            x=i*.018; drop=7*x*x
            stroke(H,hair,[(x,1.565,.107-5*x*x,.006),(x,1.626-drop,.084-4*x*x,.013),
                (x,1.66-drop,0,.012),(x,1.62-drop,-.086+4*x*x,.013),
                (x,1.553,-.113+4*x*x,.011),(x*.95,1.468,-.106+4*x*x,.009),(x*.72,1.4+rng.uniform(-.01,.018),-.096,.005)],7,rng.uniform(.72,1))
    if h==5:
        for i in range(18):
            a=i*2.4; c=cos(a); b=sin(a)
            stroke(H,hair,[(.023,1.643,-.015,.027),(b*.061,1.646,c*.067,.037),
                (b*.086-.009,1.599,c*.094,.031),(b*.094-.021,1.496+.04*c+max(c,0)*.033+rng.uniform(-.02,.024),c*.117,.001)],6,rng.uniform(.58,1))
# Clips are animated in local space. Positive X rotation moves a foot backwards.
def pose(name,t):
    lean,sink,dx,roll,twist=5,.016,0,0,0
    p=2*pi*t
    left=[-12,20,-8,-4,9,-18]
    right=left.copy()
    if name in ['walk','run','sprint','dribble']:
        amp,knee,arm,lean,sink,bob={
            'walk':(22,52,22,6,.035,.022),
            'run':(41,95,42,13,.056,.049),
            'sprint':(55,119,57,21,.069,.077),
            'dribble':(36,83,34,16,.061,.038)}[name]
        sink+=bob*sin(2*p+.9)
        dx=.015*sin(p); roll=2*cos(p); twist=12*cos(p)
        for vec,q in [(left,p),(right,p+pi)]:
            # Touchdown -> load -> push -> recovery. Heel folds on the backswing.
            def track(a): return np.interp(q%(2*pi),np.linspace(0,2*pi,9),a)
            a=amp*track([-.77,-.36,.42,.64,.04,-.87,-1.22,-1.04,-.77])
            b=knee*track([.11,.29,.12,.43,.85,1,.71,.36,.11])
            toe=track([0,0,12,48,68,35,3,-4,0])*(.6 if name=='walk' else 1)
            if name=='dribble' and vec==right:
                a-=8*max(0,cos(q)); toe-=7*max(0,cos(q))
            vec[:]=[a,b,toe-a-b,arm*cos(q+.45)+arm*.48,8+abs(cos(q))*5,-arm*1.3-7]
    elif name in ['shoot','pass','tackle','control']:
        amp={'shoot':1,'pass':.77,'tackle':.9,'control':.56}[name]
        contact,weight={'shoot':(.08333/.57,.665),'pass':(.08333/.45,.78),'tackle':(.1/.5,.8),'control':(.15,.55)}[name]
        u=np.interp(t,[0,contact,.39,.69,1],[0,weight,1.14,.55,.19])
        lean=9-10*u; twist=(24-u*42)*amp
        dx=.096; roll=10; sink=.078
        left=[-27,46,-19,43*u-17,43,-35]
        right=[amp*(20-79*u),max(9,65*(1-u)),amp*(14*u-7),32-55*u,32,-32]
        if name=='tackle':
            sink=.198; lean=28; left=[-35,90,-55,13,39,-47]; right[0]=-57*u
        if name=='control':
            right=[-32+t*23,17,14,12,22,-32]; lean=8; roll=4
    elif name in ['shield','brake','turn','feint','save']:
        lean,sink,roll,twist={
          'shield':(19,.106,4,36),'brake':(-6,.082,0,11),
          'turn':(14,.1,14,31),'feint':(23,.12,21*sin(p),29*cos(p)),
          'save':(23,.165,0,0)}[name]
        dx=.075*sin(p) if name=='feint' else .023
        left=[-34,52,-18,-20,55,-27]
        right=[-13,41,-28,13,40,-44]
        u=sin(t*pi)
        if name=='save':
            # Close arms around the ball, bring it in, rise again.
            dx+=.052*u; lean+=7*u
            left=right=[-44+12*t,65-17*t,-21+5*t,-44+33*t,54-37*u,-38-36*u]
        elif name=='shield':
            dx+=.026*sin(p); roll+=5*sin(p); twist+=9*cos(p)
            left[4]+=7*cos(p)
            right[0]+=4*sin(p)
        elif name=='turn':
            dx-=.059*u; roll-=8*t; twist-=24*t
            right[0]-=21*u; right[1]+=18*u; left[4]-=21*t
        elif name=='brake':
            dx+=.022*u; lean+=17*t; twist-=8*t
            left[0]+=24*t; left[1]-=28*t; left[4]-=36*t
            right[0]-=8*u; right[1]+=9*u; right[4]-=27*t
    else:
        sink=.019+.004*cos(p); twist=4+3*sin(p); lean=5+cos(p)
        dx=.011*sin(p); right=[-7,18,-11,-1,8,-17]
    angles={'hips':(0,-twist*.36,0),'spine':(lean*.58,twist*.62,roll*.66),
       'chest':(lean*.42,twist*.74,roll*.34),'neck':(-lean*.4,-twist*.47,-roll*.43),
       'head':(-lean*.28,-twist*.45,-roll*.39)}
    for side,s,v in [('left_',1,left),('right_',-1,right)]:
        a,b,c,d,e,f=v
        spread={'idle':6,'save':17,'shield':16,'brake':10,'turn':12,'feint':15}.get(name,2.1)
        angles.update({side+'upper_leg':(a,.12*twist+s*3,s*spread),
            side+'lower_leg':(b,0,0),side+'foot':(c,0,-s*spread),
            side+'upper_arm':(d,-s*10,e*s),side+'lower_arm':(f,s*6,-s*8),side+'hand':(-6,0,-s*7)})
    return angles,[dx,.865-sink,0]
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
sk=dict(name='RIGLAB_HUMANOID',inverseBindMatrices=data(ibm,'MAT4'),joints=list(range(17)),skeleton=0)
for i,m in enumerate(meshes):
    at=dict(POSITION=data(m.v),NORMAL=data(m.normals()),COLOR_0=data(m.col,'VEC4','B',True),
        JOINTS_0=data(m.j,'VEC4','B'),WEIGHTS_0=data(m.w,'VEC4','B',True))
    primitives.append(dict(name=m.name,primitives=[dict(attributes=at,indices=data(np.ravel(m.faces),'SCALAR','H'),material=0)]))
    for accessor in at.values(): views[accessor]['target']=34962
    views[-1]['target']=34963
    nodes.append(dict(name=m.name,mesh=i,skin=0))
    print(m.name,len(m.v),len(m.faces))
for name,duration in dict(idle=2.6,walk=1,run=.68,sprint=.54,dribble=.65,pass_=.45,
        shoot=.57,shield=1.1,tackle=.5,feint=.52,save=.56,turn=.46,control=.26,brake=.36).items():
    name=name.strip('_')
    n=21 if name in ['walk','run','sprint','dribble'] else 13 if name in ['shoot','pass','tackle','feint'] else 7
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
        # Shift hips to avoid sliding below the pitch for flat foot, heel and toe contact.
        low=2
        for side in ['left_','right_']:
            v=np.zeros(3); r=rots[0]; parent='hips'
            for j in ('upper_leg','lower_leg','foot'):
                k=side+j; v+=r.apply(bones[k][1]-bones[parent][1]); r=r*rots[keys.index(k)]; parent=k
            low=min(low,*[(v+r.apply([0,-.077,z]))[1] for z in (-.053,.168)])
        p[1]=-low+(.032*max(0,-sin(t*pi*4+.9)) if name in ['run','sprint','dribble'] else 0)
        qs.append(rots.as_quat()); xyz.append(p)
    track(0,'translation',xyz,'VEC3')
    for i in range(len(keys)):track(i,'rotation',np.array(qs)[:,i],'VEC4')
    clips.append(dict(name=name,samplers=samples,channels=channels))
gltf=dict(asset=dict(version='2.0',generator='Street to Pro | Quartier'),scene=0,
    scenes=[dict(nodes=[0]+list(range(17,len(nodes))))],nodes=nodes,meshes=primitives,animations=clips,
    skins=[sk],materials=[dict(pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.86))],
    buffers=[dict(byteLength=len(buf))],bufferViews=views,accessors=accessors)
js=json.dumps(gltf,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
out=Path(__file__).resolve().parents[1]/'public/actors/joueurs.glb'
out.parent.mkdir(exist_ok=True,parents=True)
out.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(buf)+len(js),len(js),b'JSON')+js+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
