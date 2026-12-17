"""Street to Pro. Original football motion for the 17-joint Y-up rig.

Poses are sampled offline by players.py. The engine moves the body (+Z forward,
+X anatomical left). The clip supplies weight transfer, joint rotations and
vertical travel. All clip phases cover a complete left + right stride.
"""
from math import sin, cos, pi, radians, acos, degrees
import numpy as np
from scipy.spatial.transform import Rotation

# seconds, metres per cycle, support duration as a fraction of the full cycle.
GAITS = {
    'walk': (1.00, 1.28, .56),
    'jog': (.76, 1.84, .36),
    'run': (.64, 2.48, .30),
    'sprint': (.54, 3.04, .255),
    'accelerate': (.58, 2.18, .315),
    'dribble': (.62, 2.10, .34),
    'strafeLeft': (.62, 1.03, .39),
    'strafeRight': (.62, 1.03, .39),
    'backpedal': (.66, 1.38, .40),
}
if training:
    GAITS.update(closeCarry=(.76,1.58,.42), runningCarry=(.62,2.29,.32), longPush=(.535,2.94,.27))
CLIP_DURATIONS = {key: value[0] for key, value in GAITS.items()}
CLIP_DURATIONS.update(idle=2.6,shoot=.57,shield=1.1,tackle=.5,
                      feint=.52,save=.56,turn=.46,control=.26,brake=.36)
CLIP_DURATIONS['pass'] = .45

# Locomotion profiles. Heights at lowest/highest COM, positive forward reach,
# foot pitch at impact/toe-off, heel recovery, torso lean and arm drive.
_PROFILES = {
    'walk':       (.814,.850,.278,-10,47,.165, 5,22),
    'jog':        (.764,.839,.205, -4,54,.295, 9,30),
    'run':        (.759,.847,.201, -2,61,.423,13,39),
    'sprint':     (.754,.851,.180,  3,67,.550,18,49),
    'accelerate': (.710,.798,.119,  6,63,.463,27,43),
    'dribble':    (.738,.817,.205, -1,52,.343,16,34),
    'backpedal':  (.717,.786,.209,  9,-7,.190,12,25),
    'strafe':     (.687,.755,.000,  1, 8,.153,14,18),
}

if training:
    _PROFILES.update(closeCarry=(.746,.814,.176,-5,40,.213,11,26),
                     runningCarry=(.741,.834,.196,-3,53,.355,16,36),
                     longPush=(.737,.852,.193,2,63,.51,21,47))

def _rot(pitch=0.,yaw=0.,roll=0.):
    return Rotation.from_euler('YXZ',[yaw,pitch,roll],degrees=True)

def _angles(r):
    y,x,z=r.as_euler('YXZ',degrees=True)
    return (x,y,z)

def _unit(v):
    return v / max(1e-8, np.linalg.norm(v))

def _ease(x):
    x=max(0.,min(1.,x))
    return x*x*(3-2*x)

def _curve(t, keys, start=0., end=0.):
    """Cubic Hermite through authored landmarks, shape-preserving at peaks."""
    if t<=keys[0][0]: return keys[0][1]
    if t>=keys[-1][0]: return keys[-1][1]
    def slope(i):
        if i==0:return start
        if i==len(keys)-1:return end
        a,b,c=keys[i-1:i+2]
        p=(b[1]-a[1])/(b[0]-a[0])
        q=(c[1]-b[1])/(c[0]-b[0])
        return 2*p*q/(p+q) if p*q>0 else 0
    i=next(i for i in range(len(keys)-1) if t<=keys[i+1][0])
    x,a=keys[i]; y,b=keys[i+1]; u=(t-x)/(y-x)
    return a+(b-a)*_ease(u)+(y-x)*u*(1-u)*((1-u)*slope(i)-u*slope(i+1))

def _shoe(pitch):
    """Ankle height and forward travel around the supporting heel or toe."""
    beta=radians(pitch)
    pivot=.168 if pitch>=0 else -.053
    return (.078*cos(beta)+pivot*sin(beta), pivot*(1-cos(beta))+.078*sin(beta))

def _leg(out,side,root,pelvis,target,pitch,yaw,pole):
    """Solve thigh orientation and positive knee flexion, then level the boot."""
    sign=1 if side=='left_' else -1
    v=target-root-pelvis.apply([sign*.087,0,0])
    n=_unit(v)
    length=min(.7837,max(.12,np.linalg.norm(v)))
    a,b=.395,.389
    bend=degrees(acos((length**2-a*a-b*b)/(2*a*b)))
    alpha=acos((a*a+length**2-b*b)/(2*a*length))
    hint=np.array([sin(radians(pole)),0,cos(radians(pole))])
    front=_unit(hint-n*np.dot(hint,n))
    up=-cos(alpha)*n-sin(alpha)*front
    lateral=_unit(np.cross(front,n))
    thigh=Rotation.from_matrix(np.column_stack((lateral,up,np.cross(lateral,up))))
    shin=thigh*_rot(bend)
    out[side+'upper_leg']=_angles(pelvis.inv()*thigh)
    out[side+'lower_leg']=(bend,0,0)
    out[side+'foot']=_angles(shin.inv()*_rot(pitch,yaw))

def _gait_foot(style,q,s,travel,stance,profile):
    lo,hi,reach,impact,toe,tuck,lean,pump=profile
    lateral=style=='strafe'
    reverse=style=='backpedal'
    walk=style=='walk'
    sign=-1 if reverse else 1
    runout=travel*(1-stance)
    x=s*(.267 if lateral else .126 if reverse else .101 if walk else .078)
    yaw=s*(10 if lateral else 6 if reverse else 3)
    if q<=stance:
        u=q/stance
        pitch=impact*(1-_ease(u/.28))+toe*_ease((u-.56)/.44)
        h,advance=_shoe(pitch)
        shift=travel*(.5*stance-q)
        z=sign*(reach-travel*q)+advance
    else:
        u=(q-stance)/(1-stance)
        h0,b0=_shoe(toe); h1,b1=_shoe(impact)
        z0=sign*(reach-travel*stance)+b0
        z1=sign*reach+b1
        shift=_curve(u,[(0,-travel*stance*.5),(.16,-travel*.245),
                         (.84,travel*.245),(1,travel*stance*.5)],-runout,-runout)
        if reverse or lateral:
            pitch=_curve(u,[(0,toe),(.44,15),(.8,8),(1,impact)])
            h=_curve(u,[(0,h0),(.46,tuck),(.78,.131),(1,h1)])
            z=_curve(u,[(0,z0),(.12,z0+.053),(.84,z1-.048),(1,z1)],runout,runout)
        elif walk:
            pitch=_curve(u,[(0,toe),(.2,52),(.62,2),(.82,-12),(1,impact)])
            h=_curve(u,[(0,h0),(.23,.193),(.59,.108),(.84,.113),(1,h1)])
            z=_curve(u,[(0,z0),(.09,z0-.025),(.54,.048),(.91,.303),(1,z1)],-runout,-runout)
        else:
            # Fold the trailing shin, pass the other knee, unfold, then
            # retract the foot before impact. Hip drive precedes heel recovery.
            pitch=_curve(u,[(0,toe),(.24,63+47*tuck),(.51,39),(.72,5),(.88,-4),(1,impact)])
            h=_curve(u,[(0,h0),(.13,h0+(tuck-h0)*.35),(.34,tuck),
                        (.57,.126+tuck*.47),(.77,.142+tuck*.19),(.92,.114),(1,h1)])
            z=_curve(u,[(0,z0),(.115,z0-.085),(.34,-.277),
                        (.60,.107),(.83,reach+.094+tuck*.16),(1,z1)],-runout,-runout)
            x+=s*.019*sin(pi*u)**2
            if style=='dribble' and s<0:
                touch=sin(pi*u)**4
                yaw+=17*touch
                z+=.053*touch
    if lateral:
        x+=shift
        z=.048*s+.025*sin(2*pi*q)
    return np.array([x,h,z]),pitch,yaw,s*(14 if lateral else 4)

def _gait(name,t):
    _,stride,stance=GAITS[name]
    style='strafe' if name.startswith('strafe') else name
    lateral=style=='strafe'
    reverse=name=='backpedal'
    profile=_PROFILES[style]
    low,high,_,_,_,_,lean,pump=profile
    p=2*pi*t
    wave=cos(p+.24)
    loading=cos(2*p-2*pi*stance)
    if name=='walk': loading=-cos(2*p-2*pi*stance)
    sway=cos(p-pi*stance)
    root=np.array([(.030 if name=='walk' else .014)*sway,
                   low+(high-low)*(.5-.5*loading),0.])
    sign=-1 if reverse else 1
    side=1 if name=='strafeLeft' else -1 if name=='strafeRight' else 0
    hips=(1.2*loading,-sign*wave*(3 if lateral else 7),2.2*sway)
    trunk=(lean+loading*1.35,sign*wave*(4 if lateral else 9),-3*sway-side*5)
    feet=[];arms=[]
    for s in (1,-1):
        q=(t+(0 if s==1 else .5))%1
        feet.append(_gait_foot(style,q,s,stride*(side or 1),stance,profile))
        drive=sign*cos(2*pi*q+.28)
        flex=19 if name=='walk' else 54 if lateral else 48+pump*.52
        arm=6+pump*(.78 if lateral else .91)*drive
        spread=(28 if lateral else 7)+3*abs(drive)
        if name in ('dribble','runningCarry','closeCarry'):spread+=7
        arms.append((arm,spread,-flex+drive*12,-8+drive*6))
    return root,hips,trunk,feet,arms

def _plant(x,z,yaw=0,pitch=0):
    h,shift=_shoe(pitch)
    return np.array([x,h,z+shift]),pitch,yaw,yaw*.78

def _strike(name,t):
    slide=name=='tackle'
    passing=name=='pass'
    receive=name=='control'
    hit=(.1 if slide else .08333)/CLIP_DURATIONS[name]
    def arc(a,b,c,d,e):
        return _curve(t,[(0,a),(hit,b),(.46,c),(.76,d),(1,e)])
    # The simulation buffers a short wind-up. The striking leg is already
    # loaded on entry, leaving time for a distinct follow-through and recovery.
    weight=arc(.018,.056,.073,.043,.005)
    height=arc(.774,.725,.736,.775,.812)
    lean=arc(16,12,16,13,9)
    yaw=arc(-13,10,26,12,0)
    roll=arc(-3,-8,-11,-4,0)
    ankle=arc(-.224,.371,.525,.253,.023)
    rise=arc(.243,.131,.316,.145,.078)
    pitch=arc(44,8,-9,6,0)
    bootYaw=arc(-8,-8,-5,-4,-4)
    if passing:
        lean=arc(13,10,9,13,8)
        ankle=arc(-.148,.347,.419,.205,.048)
        rise=arc(.168,.104,.184,.128,.078)
        pitch=arc(16,-3,-5,2,0)
        bootYaw=arc(-21,-47,-38,-14,-4)
        yaw*=.69
    if slide:
        height=arc(.705,.579,.566,.699,.773)
        ankle=arc(.143,.537,.575,.313,.094)
        rise=arc(.184,.121,.121,.116,.078)
        pitch=arc(4,-11,-8,0,0)
        lean=arc(23,30,31,20,13)
        yaw*=.65
    if receive:
        ankle=_curve(t,[(0,.338),(.43,.227),(1,.078)])
        rise=_curve(t,[(0,.131),(.44,.108),(1,.078)])
        bootYaw=-34+30*_ease(t)
        pitch=-6+6*_ease(t)
        height=.76-.032*sin(pi*t)+.03*t
        lean=13+4*sin(pi*t)
        yaw=8-12*t
        roll=-4
    a=1 if name=='shoot' else .74 if slide else .52 if passing else .3
    root=np.array([weight,height,0])
    hips=(0,yaw,-2)
    trunk=(lean,-yaw*.73,roll)
    feet=[_plant(.147,-.046 if slide else .036,7),
          (np.array([-.103+.033*sin(t*pi),rise,ankle]),pitch,bootYaw,bootYaw*.46)]
    arms=[(arc(-11,12,32,14,4)*a,11+arc(42,56,32,19,3)*a,-37,-11),
          (arc(35,6,-27,-14,4)*a,13+arc(24,29,12,8,2)*a,-56+17*t,-12)]
    return root,hips,trunk,feet,arms

def _balance(name,t):
    p=2*pi*t
    u=sin(t*pi)**2
    root=np.array([.016*sin(p),.823+.004*cos(p),0.])
    hips=(0,-4,0)
    trunk=(6+cos(p),4+1.6*sin(p),1.2*sin(p))
    feet=[_plant(.134,.078,7),_plant(-.139,-.086,-9)]
    arms=[(8+sin(p),5,-22,-9),(-2+2*sin(p),7,-16,-13)]
    if name=='shield':
        root=np.array([.027+.026*sin(p),.716+.012*cos(p),-.04])
        hips=(2,-14,3)
        trunk=(20+3*sin(p),15+6*cos(p),-9+3*sin(p))
        feet=[_plant(.272,.127,21),_plant(-.244,-.187,-14)]
        arms=[(-7+7*sin(p),54+7*cos(p),-39,-8),(23,34,-53,-9)]
    elif name=='feint':
        fake=_curve(t,[(0,0),(.30,1),(.48,.6),(.78,-.78),(1,0)])
        root=np.array([.086*fake,.764-.067*u,0])
        hips=(2,-14*fake,4*fake)
        trunk=(14+7*u,21*fake,-17*fake)
        feet=[_plant(.223,.08,12),_plant(-.202,-.081,-10)]
        arms=[(14*fake,26+11*fake,-43,-8),(-17*fake,26-12*fake,-48,-8)]
    elif name=='brake':
        root=np.array([.043*u,.78-.089*u,-.046*u])
        hips=(0,-7+5*t,1)
        trunk=(7-13*u+5*t,9-9*t,-5*u)
        feet=[_plant(.16,.196,9,-7*(1-t)),_plant(-.153,-.164,-8,7*u)]
        arms=[(16-11*t,12+22*u,-49+22*t,-14),(-17+22*t,15+24*u,-41+17*t,-11)]
    elif name=='turn':
        root=np.array([.056*u,.766-.066*u,0])
        hips=(1,-23+43*_ease(t),3*u)
        trunk=(14+7*u,-6+27*sin(t*pi),-12*u)
        feet=[_plant(.177,.065,17),_plant(-.198,-.15+.31*_ease(t),-19+36*_ease(t))]
        feet[1][0][1]+=.124*u
        arms=[(-26+43*t,26+16*u,-44,-8),(23-50*t,18+22*u,-49,-7)]
    elif name=='save':
        catch=_curve(t,[(0,.24),(.22,1),(.57,.77),(1,0)])
        root=np.array([.063*catch,.733-.13*catch,.078*catch])
        hips=(4*catch,0,0)
        trunk=(17+20*catch,5*catch,-8*catch)
        feet=[_plant(.312,.044,16),_plant(-.293,-.032,-12)]
        arms=[(-14-42*catch,36-25*catch,-31-9*catch,-18*catch)]*2
    return root,hips,trunk,feet,arms

def pose(name,t):
    if name in GAITS: frame=_gait(name,t)
    elif name in ('shoot','pass','control','tackle'): frame=_strike(name,t)
    else: frame=_balance(name,t)
    root,hips,trunk,feet,arms=frame
    pelvic=_rot(*hips)
    chest=_rot(*trunk)
    spine=pelvic*Rotation.from_rotvec(.55*(pelvic.inv()*chest).as_rotvec())
    gaze=_rot(trunk[0]*.22+(5 if name=='dribble' else 0),trunk[1]*.18,trunk[2]*.14)
    neck=Rotation.from_rotvec(.54*(chest.inv()*gaze).as_rotvec())
    out=dict(hips=hips,spine=_angles(pelvic.inv()*spine),chest=_angles(spine.inv()*chest),
             neck=_angles(neck),head=_angles((chest*neck).inv()*gaze))
    for i,side in enumerate(('left_','right_')):
        s=1 if i==0 else -1
        _leg(out,side,root,pelvic,*feet[i])
        if training:
            q=(t+i*.5)%1
            flex=0
            if name in GAITS:
                stance=GAITS[name][2]
                flex=_ease((q-stance*.54)/(.46*stance))*(1-_ease((q-stance)/.18))
            out[side+'forefoot']=(-13*flex,0,0)
            out[side+'toe']=(-10*flex,0,0)
        pitch,spread,elbow,twist=arms[i]
        out[side+'upper_arm']=(pitch-trunk[0]*.60,s*twist,s*spread)
        out[side+'lower_arm']=(elbow,-s*5,-s*6)
        out[side+'hand']=(-4,s*6,-s*5)
    return out,root.tolist()
