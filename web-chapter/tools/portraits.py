# Jaw and crown. Facial landmarks are expressed in mm relative to the 1.50 m plane.
H='head'
base_faces=len(m.faces)
def landmark(x,y,z):
    return np.array([x,y+1500,z])/1000
def draw(c,pts,n=5,shade=1):
    stroke(H,c,[(*landmark(*v[:3]),v[3]/1000) for v in pts],n,shade)
def plane(cols,rows,fn,reverse=False):
    first=len(m.v)
    for j in range(rows):
        for i in range(cols):
            p,c,l=fn(i,j)
            m.vertex(landmark(*p),H,c,l)
            if i*j:
                a=first+j*cols+i
                q=[a-cols-1,a-cols,a,a-1]
                if reverse:q.reverse()
                m.faces.extend([(q[0],q[1],q[2]),(q[0],q[2],q[3])])
# Cranium, cheek and maxilla profile. Each section gives height, half-width,
# front, back and underside occlusion. Nose and sockets share the same mesh.
profile=np.array([
    (-102,14,84,38,.68),(-99,26,91,21,.79),(-94,33,96,7,.94),
    (-86,46,99,-21,1),(-77,56,99,-47,.94),(-71,60,99,-57,.92),
    (-66,63,100,-66,.97),(-61,65,100,-73,.96),(-55,67,100,-77,.96),
    (-47,70,98,-82,1),(-38,73,98,-86,1),(-33,75,99,-88,1),
    (-29,76,99,-89,1),(-24,77,99,-90,1),(-18,79,99,-92,1),
    (-10,81,100,-95,1),(0,83,100,-98,1),(9,84,100,-101,1),
    (17,84,101,-103,1),(23,84,102,-104,1),(30,84,103,-105,1),
    (39,85,105,-106,1),(53,86,103,-107,1),(71,85,99,-106,.98),
    (92,81,91,-100,.93),(111,73,77,-91,.94),(128,60,58,-76,.92),
    (142,39,37,-50,.87),(148,16,10,-22,.86)])
def gaussian(x,w):return math.exp(-(x/w)**2)
def sculpt(x,y):
    # brow ridge, glabella, infraorbital rim, cheek, tip, nostril wings
    a=abs(x)
    orbit=gaussian(a-35,22)*gaussian(y-17,14)
    fold=gaussian(a-36,27)*gaussian(y-37,10)
    cheek=gaussian(a-48,23)*gaussian(y+8,17)
    tip=gaussian(y+23,9)*gaussian(x,9)
    wing=gaussian(y+29,5)*gaussian(a-11,6)
    bridge=gaussian(x,10)*(16*gaussian(y+12,23)+6*gaussian(y-13,24))
    lip=gaussian(x,20)*gaussian(y+61,9)
    return 3*fold-6*orbit+4*cheek+10*tip+10*wing+bridge+2*lip,1-.19*orbit-.18*wing-.12*lip-.2*gaussian(x,15)*gaussian(y+34,4)
def facez(x,y):
    w,f,b=(np.interp(y,profile[:,0],profile[:,j]) for j in (1,2,3))
    return (f+b)*.5+(f-b)*.5*max(0,1-(abs(x)/w)**2.32)**.49+sculpt(x,y)[0]
# concentrate samples in the central facial region
frontal=[0,3.8,7.4,11,15,20,26,32,38,44,50,56,62,69,76,81]
angles=[math.asin(a/84) for a in frontal]+list(np.linspace(pi/2,1.5*pi,13))+[-math.asin(a/84) for a in frontal[:0:-1]]
start=len(m.v)
for y,w,f,b,shade in profile:
    for t in angles:
        x=w*sin(t)
        if cos(t)>1e-5:
            z=facez(x,y); shade2=sculpt(x,y)[1]
        else:
            z=(f+b)*.5+(f-b)*.5*cos(t);shade2=.98
        m.vertex(landmark(x,y,z),H,skin,shade2*(1-(1-shade)*(.22 if -94<y<0 else 1)))
surfaces(start,len(profile),len(angles))
# Lips on a curved arc. Baked occlusion along the mouth and beneath the nose.
def lips(i,j):
    t=(i-8)/8; x=23*t
    bulge=1-t*t
    center=-61+t*1.1+2.7*t*t
    y=center+[-5.7,-2.5,-.65,.45,3.5,4.7][j]*bulge+(.16*j-.4)
    if j>=4:y+=1.3*gaussian(abs(x)-6,4)
    z=facez(x,y)+[-.1,2.1,2.55,2.55,1.65,-.4][j]*bulge+.25
    return (x,y,z),skin,[.85,.94,.46,.31,.76,.9][j]
plane(17,6,lips)
for sign in [-1,1]:
    def arc(x,y,height,r):
        return (sign*x,y,facez(x,y)+height,r)
    draw(skin,[arc(3,-31,1,.65),arc(7,-30,1.75,1.6),arc(10,-30,.6,.7)],5,.4)
    # Pinna and helix
    loft(H,skin,[(1.469,.005,.006,-.007,.082,.85),(1.477,.011,.011,-.006,.084,.98),
        (1.497,.014,.016,-.006,.085,.93),(1.512,.013,.013,-.009,.086),(1.517,.007,.008,-.009,.086)],10,sign)
    draw(skin,[(sign*89,-23,3,2),(sign*95,-7,4,3.4),(sign*95,6,-1,3.8),(sign*90,11,0,3),(sign*84,7,5,2.8)],6,.65)
    draw(skin,[(sign*89,-26,1,1),(sign*97,-6,3,2),(sign*97,9,0,2.8),(sign*90,13,1,2.7),(sign*83,11,6,2)],6)
    # Sclera and iris share a convex lens to avoid floating pupils at oblique angles.
    def lens(x,y):
        return 102.2-.34*(x-34)-.011*(x-34)**2-.009*(y-16)**2
    def rim(t):
        return 14+6*t+6.6*sin(pi*t),14+6*t-10.2*sin(pi*t)
    def eye(i,j):
        t=i/14; x=14+43*t
        hi,low=rim(t)
        y=low-.24+(hi-low+.48)*j/4
        return (sign*x,y,lens(x,y)),0xfff9f2,[.87,1,1,.94,.72][j]
    plane(15,5,eye,sign<0)
    # Gradient iris, limbal ring and catchlights
    start=len(m.v)
    for r,c in [(10.1,ink),(8.2,0x713b25),(5,0xa8632a),(4.9,0x16121f),(.6,0x14101a)]:
        for i in range(16):
            t=2*pi*i/16
            x=34+r*sin(t)
            hi,low=rim((x-14)/43)
            y=min(hi,max(low,16-r*cos(t)))
            m.vertex(landmark(sign*x,y,lens(x,y)+.7),H,c,.74+.25*cos(t))
    # Ring indexing starts at 6 o'clock, faces wind toward +Z.
    for j in range(4):
        for i in range(16):
            a=start+16*j+i; b=start+16*j+(i+1)%16
            for tri in ((a,b,a+16),(b,b+16,a+16)):
                m.faces.append(tri if sign>0 else tri[::-1])
    for off,y,r in [(-3,19,1.85),(4.2,12.5,.85)]:
        x=34+off*sign
        pearl(H,white,landmark(sign*x,y,lens(x,y)+1.2),(r*.001,r*.001,.00075),5)
    # Upper and lower eyelids, angular tapered brow
    def lid(i,j):
        t=i/12;x=14+t*43
        hi,low=rim(t)
        w=sin(pi*t)**.55
        y=[low-3*w-1,low-1*w,low+.2*w,hi-.8*w,hi+1.6*w+.15,hi+4*w+2,hi+7*w+3][j]
        z=lens(x,y)+[-.6,1.3,1.35,1.45,1.45,.25,-2][j]
        return (sign*x,y,z),[skin,skin,ink,ink,ink,skin,skin][j],[.9,.97,.95,1,1,.97,.82][j]
    # Two distinct strips leave the sclera exposed.
    plane(13,3,lid,sign<0)
    plane(13,4,lambda i,j:lid(i,j+3),sign<0)
    draw(ink,[(sign*49,23,lens(49,23)+1,1.4),(sign*57,20,lens(57,20)+.6,1.3),(sign*62,21,facez(62,21)+1,.3)],4)
    draw(ink,[arc(12,33,.6,.9),arc(19,34,1,3.3),arc(29,37,1,3.8),arc(45,42,1,3),arc(54,42,1,2.3),arc(64,39,.2,.4)],6)
print("Face triangles",len(m.faces)-base_faces)
# Hair. Project onto an anatomical hairline with short temples and a rounded nape.
def hairline(a):
    t=abs(math.atan2(sin(a),cos(a)))
    return np.interp(t,[0,.24,.64,.78,.9,1.05,1.19,1.28,1.36,1.58,1.78,1.96,2.38,pi],
        [68,71,68,65,56,52,22,6,16,23,21,-13,-29,-35])
def scalp(t,u,volume=1):
    y=hairline(t)+(155-hairline(t))*u
    # Match the back of the skull to the full occipital contour.
    w,f,b=(np.interp(y,profile[:,0],profile[:,j]) for j in (1,2,3))
    if y>148:
        w,f,b=np.array([16,10,-22])*max(.025,(155-y)/7)
    a=w*sin(t); z=(f+b)*.5+(f-b)*.5*cos(t)
    if cos(t)>0:
        z=(f+b)*.5+(f-b)*.5*max(0,1-abs(sin(t))**2.32)**.49
    return np.array([a,y,z])+np.array([sin(t),u,cos(t)])*volume
def strand(path,n=6,shade=1):
    # Tapered cross-section follows the local tangent. Dark roots, brighter ridges.
    start=len(m.v); tangent=np.array([0.,0.,1.])
    pts=np.array([q for q,w in path])
    for k,(q,w) in enumerate(path):
        d=pts[min(len(pts)-1,k+1)]-pts[max(0,k-1)]
        d/=max(1e-8,np.linalg.norm(d))
        if abs(d@tangent)>.98:tangent=np.array([1.,0.,0.])
        a=np.cross(d,tangent);a/=max(1e-8,np.linalg.norm(a))
        tangent=np.cross(a,d)
        for j in range(n):
            angle=2*pi*j/n
            p=q+w*(a*sin(angle)+tangent*cos(angle))
            m.vertex(landmark(*p),H,hair,shade*(.65+.35*sin(pi*k/(len(path)-1)))*(.88+.12*sin(2*angle+k)))
    surfaces(start,len(path),n)
for h in range(6):
    m=Mesh('Coiffure'+str(h)); meshes.append(m)
    start=len(m.v)
    for k,u in enumerate([0,.045,.15,.30,.45,.6,.75,.88,.94,.98]):
        for i in range(44):
            a=2*pi*i/44
            p=scalp(a,u,(.35 if k==0 else 4)+rng.uniform(-.45,.5))
            m.vertex(landmark(*p),H,hair,(.6 if k==0 else .85)*rng.uniform(.82,1))
    surfaces(start,10,44)
    if h==0:
        # Cropped fade with short grain
        for i in range(100):
            a=i*2.39996;u=rng.uniform(.09,.86)
            strand([(scalp(a,u,3),2.6),(scalp(a+.026,u+.045,5),2.1),(scalp(a+.02,u+.086,4),.25)],4,rng.uniform(.68,1))
    if h==1:
        # A brushed wave follows each side of the crown and tapers into the fade.
        for j in range(8):
            for i in range(5):
                path=[]
                for k in range(8):
                    t=(k/7+.028)*1.32
                    a=i*1.257+t-.22*j
                    u=.32+j*.079+.033*sin(5*a+j*.61)
                    if cos(a)>.5:u-=.30*(cos(a)-.5)*2*(1-j/8)
                    path.append((scalp(a,u,3.8+j*.68),(.47+sin(pi*k/7)*5.5)))
                strand(path,6,rng.uniform(.81,1))
    if h==2:
        # Curl clusters with independent lobes, depth and rotation
        for i in range(88):
            a=i*2.39996; r=sqrt(i/87); b=sin(a); c=cos(a)
            q=np.array([85*r*b,159-67*r*r+7*c*r,101*c*r-3])
            w=rng.uniform(12,21); offset=rng.random()*pi
            start=len(m.v)
            for k,t in enumerate([-1.26,-.52,.23,.8,1.325]):
                for j in range(7):
                    v=j*2*pi/7+offset
                    p=q+np.array([sin(v)*cos(t),sin(t),cos(v)*cos(t)])*w*rng.uniform(.82,1.15)
                    m.vertex(landmark(*p),H,hair,rng.uniform(.65,1)*(.78+.18*sin(t)))
            surfaces(start,5,7)
    if h==3:
        # Loose locks with uneven lengths and a slightly swept fringe
        for i in range(37):
            a=i*2.39996
            c=cos(a); b=sin(a); w=rng.uniform(6,11); sway=rng.uniform(-.12,.12)
            end=-18+max(c,0)*72+rng.uniform(-11,13)
            path=[]
            for j,(r,y,f) in enumerate([(.1,151,.51),(.46,160,.93),(.8,142,1),(1,105,.93),(1.05,72,.88),(1.06,(end+72)/2,.81),(1.07,end,.71),(1.064,end-6,.13)]):
                v=a+sway*j/6+.052*sin(j*1.14+a*3)
                path.append((np.array([92*r*sin(v),y,109*r*cos(v)]),w*f))
            strand(path,7,rng.uniform(.72,1))
    if h==4:
        # Interleaved cornrows over a low cut
        for i in range(-4,5):
            for side in (-1,1):
                path=[]
                for j in range(17):
                    t=j/16
                    a=-1.85+t*3.38
                    b=i*.234
                    q=np.array([95*sin(b)+3*side*cos(pi*j),55+107*cos(a)*cos(b)+3*side*sin(j*1.3),113*sin(a)*cos(b)])
                    if j==0:q[1]-=10
                    path.append((q,5.9 if 0<j<16 else 1))
                strand(path,6)
    if h==5:
        # Medium layered hair with a swept part and tapered tufts at the nape.
        for i in range(36):
            a=i*2.39996
            c=cos(a); b=sin(a)
            end=-29+max(0,c)*89+rng.uniform(-14,12)
            lean=rng.uniform(-.13,.14)
            path=[]
            for j,(r,y,w) in enumerate([(.16,150,9),(.45,156,15),(.72,138,19),(.95,103,16),(1,68,13),(1.05,(68+end)/2,8),(1.08,end,.25)]):
                v=a+.17*cos(j*.8)+lean*j/6
                q=np.array([93*r*sin(v),y,110*r*cos(v)])
                path.append((q,w))
            strand(path,7,rng.uniform(.73,1))
