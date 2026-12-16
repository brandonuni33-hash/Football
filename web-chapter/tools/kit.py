"""Teen sports kit and anatomy for the Quartier bind mesh.

Executed by players.py before the face is added. Distances are in metres.
No additional bones, materials or runtime draw calls are required.
"""
def make_kit():
    def bell(x):
        return math.exp(-x*x)
    def sat(x):
        return max(0.,min(1.,x))
    def ease(x):
        q=sat(x)
        return q*q*(3.-2.*q)

    # A jersey with a slightly longer back, ribs and creases gathered at the
    # waist. Pressure creases change direction between the hem and the ribs.
    def jersey(x,y,z,t,k,l):
        a,b=sin(t),cos(t)
        waist=bell((y-1.024)/.098)
        side=abs(a)**3
        low=sat((1.17-y)*5)
        crease=.0052*sin(9*t+2.3*y)+.0027*sin(13*t-10*y)
        ripple=(.0036*sin(85*y+5*a-1.3*b)+.002*sin(117*y-6*a))
        r=crease*(.17+.47*low+.35*side)+ripple*waist*(.55+side)
        r+=.004*bell((y-1.258)/.041)*max(0,b)*sin(2*t)**2
        y+=low*(.006*sin(3*t+17*y)+.012*side+.008*b)
        y-=.023*max(0,b)**4*ease((y-1.299)/.063)
        return (x+a*r,y,z+b*r),l+8*r-.11*side
    loft(torso,shirt,[
        (.896,.153,.116,-.005,0,.7),(.901,.157,.119,-.005,0,.94),
        (.911,.158,.121,-.005),(.922,.158,.121,-.005,0,.87),
        (.944,.154,.118,-.003),(.967,.15,.116,-.002,0,.94),
        (.983,.152,.113,-.001),(.994,.15,.111,-.002,0,.88),
        (1.01,.156,.114,-.001),(1.028,.15,.11,-.001,0,.94),
        (1.055,.141,.1,0,0,.94),(1.085,.14,.098),
        (1.133,.144,.101),(1.175,.152,.106,.002),(1.203,.161,.11,.004),
        (1.236,.167,.112,.004),(1.265,.17,.111,.004),
        (1.29,.168,.104,.001),(1.312,.162,.094,-.002),
        (1.335,.143,.081,-.004),(1.35,.116,.073,-.003),
        (1.362,.078,.064,-.002,0,.88),(1.36,.049,.043,-.004,0,.63)],
        32,shape=jersey,flat=.901)
    loft(torso,trim,[(.899,.1568,.1195,-.005),(.904,.1586,.121,-.005)],32,shape=jersey,flat=.9)
    loft(torso,skin,[(1.31,.078,.064,-.004,0,.61),(1.342,.068,.058,-.003,0,.68),
        (1.371,.053,.052,-.003,0,.88),(1.4,.046,.048,.001,0,.87),
        (1.423,.046,.048,.004,0,.68),(1.466,.058,.058,.008,0,.73)],16)
    def collar(x,y,z,t,k,l):
        return (x,y-.027*max(0,cos(t))**4,z),l
    loft(torso,trim,[(1.354,.092,.075,-.002,0,.79),(1.361,.087,.074,-.002),
                    (1.369,.069,.061,-.002),(1.365,.053,.05,-.002,0,.84)],24,shape=collar)
    # Embroidered shield and its diagonal sash follow chest curvature.
    def crest(x,y,z,t,k,l):
        return (x,y,z-.31*(x-.077)),l
    loft('chest',trim,[(1.21,.002,.001,.108,.077), (1.22,.016,.002,.108,.077),
        (1.245,.019,.002,.108,.077),(1.25,.008,.002,.108,.077)],8,shape=crest,flat=.46)
    stroke('chest',accent,[(.065,1.228,.114,.0022),(.089,1.242,.107,.0024)],5)
    for i in range(3):
        x=-.09+i*.009
        stroke('chest',trim,[(x,1.222,.108+.3*(x+.077),.0025),
            (x+.008,1.232+i*.005,.111+.3*(x+.077),.0023)],5)

    # The upper legs meet in a shared saddle. The top loop of each leg is
    # shaped as half of the full seat section rather than a pair of ellipses.
    # Inside edges collapse into a curved gusset under the pelvis.
    for side,s in [('left_',1),('right_',-1)]:
        thigh,calf,foot=(side+k for k in ('upper_leg','lower_leg','foot'))
        def legs(x,y,z):
            if y<.159:return (foot,calf,ease((y-.039)/.109))
            if y<.627:
                # The inside of the knee folds over less distance than the patella.
                reach=.062+.023*sat((z+.04)*12)
                return (calf,thigh,ease(.5+(y-.468)/(2*reach)))
            return (thigh,'hips',ease((y-.738-.022*abs(x))/.184))
        n=20
        def shorts_ring(y,w,d,x0,z0,l,merge,edge=0):
            ring=[]
            for i in range(n):
                t=i*2*pi/n
                a,b=sin(t),cos(t)
                out=max(0,a)
                side_curve=sin(5*t+y*18)*.0034+sin(8*t-y*10)*.0027
                drape=.0029*sin(y*59+3*b)*bell((y-.763)/.066)+side_curve*(1-merge)
                x=x0+(w+drape)*a
                z=z0+(d+drape)*b
                h=y+(.006*b+.016*out**5+.004*sin(3*t))*(1-merge)
                if i<=n//2:
                    # Front to outside to back.
                    x=x*(1-merge)+(2*w+drape)*a*merge
                else:
                    # Mirrored panels meet exactly along the centre line.
                    x*=1-merge
                    h-=merge*.024*a
                if merge==1 and i>n//2: x=0
                point=(x*s,h,z)
                m.vertex(point,legs,trim if edge else shorts,l+9*drape-.14*max(0,-a))
                ring.append(len(m.v)-1)
            return ring
        def bridge(r,q,sg):
            for i in range(len(r)):
                j=(i+1)%len(r)
                a,b,c,d=r[i],r[j],q[i],q[j]
                m.faces.extend([(a,b,c),(b,d,c)] if sg>0 else [(a,c,b),(b,c,d)])
        # Inner hems under the flare of the shorts. No flat lids at the crotch.
        rows=[(.622,.073,.075,.088,.004,.53,0),(.608,.082,.084,.089,.004,.74,0),
            (.615,.083,.086,.089,.004,.97,0),(.625,.083,.086,.089,.004,.97,0),
            (.638,.083,.086,.089,.004,.9,0),(.665,.081,.087,.088,.004,.98,.015),
            (.707,.081,.09,.087,.002,.94,.055),(.737,.081,.095,.086,-.002,.96,.16),
            (.76,.081,.101,.082,-.005,.9,.42),(.778,.08,.105,.08,-.006,.9,.7),
            (.794,.079,.109,.079,-.008,.93,1.)]
        rings=[shorts_ring(*r) for r in rows]
        for k in range(len(rings)-1):
            if k==2:bridge(shorts_ring(*rows[2],1),shorts_ring(*rows[3],1),s)
            else:bridge(rings[k],rings[k+1],s)
        base=rings[-1][:n//2+1]
        for y,w,d,z,l in [(.816,.16,.112,-.008,.96),(.85,.157,.114,-.007,.99),
                              (.877,.152,.112,-.006,.86),(.9,.146,.11,-.005,.67),(.941,.132,.096,-.004,.53)]:
            nxt=[]
            for i in range(n//2+1):
                t=i*2*pi/n
                m.vertex((s*w*sin(t),y,z+d*cos(t)),legs,shorts,l)
                nxt.append(len(m.v)-1)
            for i in range(n//2):
                a,b,c,d=base[i],base[i+1],nxt[i],nxt[i+1]
                m.faces.extend([(a,b,c),(b,d,c)] if s>0 else [(a,c,b),(b,c,d)])
            base=nxt
        # Contrast piping sewn into the outside edge.
        stripe=[(*m.v[r[5]],.0046) for r in rings[3:]]
        stripe.extend([(s*.16,.816,-.008,.0046),(s*.157,.85,-.007,.0046),(s*.151,.893,-.006,.004)])
        stroke(legs,trim,stripe,5)

        # Quadriceps, kneecap, shin and calf. Offset volumes avoid a tube
        # silhouette and keep the lower leg curved even in a straight stance.
        def knee(x,y,z,t,k,l):
            a=s*sin(t); b=cos(t)
            q=bell((y-.478)/.022)*max(0,b)**5
            v=bell((y-.526)/.026)*max(0,-a)**3
            return (x+sin(t)*v*.004,y+.006*a,z+q*.007),l-.08*max(0,-b)+.02*q
        loft(legs,skin,[(.32,.042,.043,-.014,.089,.74),(.366,.046,.045,-.011,.089,.8),
            (.394,.043,.044,-.005,.087),(.421,.041,.045,-.002,.086),
            (.449,.044,.047,.003,.085,.94),(.466,.048,.049,.004,.085),
            (.481,.048,.05,.005,.085),(.499,.047,.049,.006,.085),
            (.516,.05,.053,.006,.085),(.535,.054,.06,.005,.085),
            (.569,.059,.067,.002,.085),(.602,.064,.071,.001,.085,.91),
            (.637,.068,.075,.001,.085,.74),(.691,.068,.074,.001,.085,.58)],16,s,knee)
        def knit(x,y,z,t,k,l):
            a,b=sin(t),cos(t)
            r=.0018*bell((y-.153)/.052)*sin(220*y+t*2)
            return (x+r*a,y+.003*b,z+r*b),l+14*r
        loft(legs,sock,[(.056,.028,.034,0,.087),(.089,.031,.034,0,.087,.75),
            (.109,.035,.038,-.002,.087),(.117,.033,.036,-.002,.087,.92),
            (.131,.032,.035,-.003,.087),(.142,.031,.035,-.004,.087,.91),
            (.15,.033,.037,-.004,.087),(.163,.032,.036,-.005,.087,.92),
            (.185,.033,.038,-.006,.087),(.217,.037,.044,-.008,.088),
            (.264,.046,.054,-.013,.09),(.302,.053,.061,-.015,.091),
            (.328,.053,.06,-.015,.09),(.351,.05,.056,-.012,.089),
            (.369,.048,.052,-.01,.088),(.382,.048,.051,-.008,.087),
            (.386,.047,.05,-.007,.087),(.389,.042,.044,-.007,.087,.78)],14,s,knit)
        for y,h,w,d,z in [(.345,.006,.052,.059,-.013),(.361,.014,.0505,.0555,-.01)]:
            loft(legs,shirt,[(y,w,d,z,.089),(y+h,w-.001,d-.001,z+.001,.088)],14,s,knit)
        # Turf trainers. Taper around the arch, broad forefoot and raised toes.
        def shoe(x,y,z,t,k,l):
            a,b=sin(t),cos(t)
            factor=.94-.14*bell((z-.032)/.046)+.14*bell((z-.123)/.05)
            x=s*.087+(x-s*.087)*factor+s*.004*sin(22*z)
            return (x,y+.011*max(0,b)**6+.004*max(0,-b)**6,z),l
        loft(foot,sole,[(.003,.045,.112,.061,.087,.55),(.006,.05,.122,.061,.087,.71),
            (.014,.051,.125,.061,.087,.93),(.021,.051,.125,.061,.087)],20,s,shoe,.745)
        loft(foot,boot,[(.018,.0515,.125,.061,.087,.78),(.025,.051,.126,.061,.087),
            (.037,.05,.124,.061,.087),(.047,.048,.116,.058,.087),
            (.057,.046,.102,.049,.087),(.067,.045,.083,.031,.087),
            (.079,.044,.067,.016,.087),(.089,.043,.059,.009,.087),
            (.099,.042,.05,.001,.087),(.102,.039,.045,-.001,.087),
            (.095,.032,.037,-.001,.087,.49)],20,s,shoe,.78)
        stroke(foot,accent,[(s*.089,.1,.047,.009),(s*.09,.085,.073,.016),(s*.091,.068,.112,.011)],8,.85)
        for i in range(5):
            z=.05+i*.014; y=.107-i*.008
            stroke(foot,white,[(s*.066,y-.011,z,.002),(s*.09,y,z,.0025),(s*.115,y-.011,z+.004,.002)],4)
        stroke(foot,shirt,[(s*.134,.057,-.021,.001),(s*.134,.041,.024,.007),
                           (s*.141,.045,.082,.007),(s*.143,.047,.118,.001)],5)
        stroke(foot,accent,[(s*.106,.035,-.055,.002),(s*.087,.032,-.062,.006),(s*.066,.035,-.055,.002)],5)

        # Narrow raglan sleeves with an angled opening and mobile shoulder cap.
        arm,fore,hand=(side+k for k in ('upper_arm','lower_arm','hand'))
        def arms(x,y,z):
            if y<.88:return (hand,fore,ease((y-.765)/.066))
            if y<1.135:return (fore,arm,ease((y-.963)/.127))
            return (arm,'chest',ease((y-1.249+.74*(.183-abs(x)))/.112))
        loft(arms,skin,[(.772,.022,.026,.001,.238),(.798,.024,.027,0,.238),
            (.815,.025,.028,0,.237),(.849,.026,.031,0,.235),(.891,.03,.037,.001,.232),
            (.929,.036,.044,.001,.23),(.963,.039,.044,.001,.228),
            (.987,.038,.041,-.002,.226),(1.009,.034,.037,-.005,.225,.94),
            (1.028,.033,.037,-.006,.225),(1.044,.034,.036,-.004,.223,.97),
            (1.063,.036,.04,-.001,.22),(1.094,.04,.046,.003,.216),
            (1.13,.043,.049,.003,.213),(1.165,.043,.049,.001,.208,.85),
            (1.217,.04,.047,.001,.203,.52)],14,s)
        def sleeve(x,y,z,t,k,l):
            a,b=sin(t),cos(t)
            r=bell((y-1.215)/.059)*(.0029*sin(7*t+7*y)+.0018*sin(98*y+3*b))
            return (x+r*a,y+.011*a*s*sat((1.282-y)*10)-.004*b,z+r*b),l+10*r-.16*max(0,-a*s)
        loft(arms,shirt,[(1.163,.044,.051,0,.209,.62),(1.156,.053,.062,0,.209,.81),
            (1.167,.054,.063,0,.209),(1.185,.054,.064,0,.207),
            (1.207,.054,.067,0,.204,.96),(1.236,.056,.073,0,.199),
            (1.268,.06,.078,0,.19),(1.292,.062,.078,0,.18),
            (1.313,.062,.075,-.001,.167),(1.329,.058,.069,-.002,.153),
            (1.341,.048,.06,-.002,.138),(1.347,.029,.038,-.002,.119)],18,s,sleeve)
        loft(arms,trim,[(1.157,.054,.063,0,.209),(1.168,.055,.064,0,.209)],18,s,sleeve)
        stroke(arms,trim,[(s*.075,1.362,0,.004),(s*.124,1.349,0,.006),
            (s*.178,1.336,0,.006),(s*.208,1.322,0,.006),(s*.232,1.307,0,.0055),
            (s*.244,1.286,0,.005),(s*.25,1.263,0,.004)],6)
        if s==1:
            loft(arms,trim,[(.802,.025,.029,0,.238),(.808,.026,.03,0,.238),
                (.828,.027,.031,0,.236),(.834,.027,.031,0,.236,.84)],10,s)
        loft(arms,glove,[(.711,.016,.031,0,.242,.9),(.732,.02,.036,0,.242),
            (.759,.023,.038,0,.24),(.783,.023,.032,0,.24),(.802,.023,.026,0,.238)],12,s)
        stroke(hand,glove,[(s*.233,.764,.018,.014),(s*.221,.736,.037,.013),
            (s*.211,.718,.044,.011),(s*.205,.706,.042,.007)],7)
        for i in range(4):
            z=.026-i*.017; y=.651+(.012,.002,.009,.023)[i]
            stroke(hand,glove,[(s*.243,.727,z,.011),(s*.24,(y+.726)*.5,z,.009),
                 (s*.226,y+.005,z,.008),(s*.214,y,z,.006),(s*.209,y+.004,z,.003)],6,.93)
make_kit()
