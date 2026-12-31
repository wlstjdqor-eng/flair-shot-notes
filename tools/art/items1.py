from lib import *
I={}
def item(**k): return lambda f:I.setdefault(f.__name__,(f,k)) and f
FL=lambda P:P
# ───── 시트러스 ─────
def citrus(n,rim=.82,core=.06,R=None,skinc=.34,bump=.012,juice=.42,seeds=0,seed=1,rough=26):
    g=np.random.default_rng(seed); off=g.uniform(-.10,.10,n); edges=np.cumsum(np.concatenate([[0],1+off])); edges=edges/edges[-1]
    pts=[]; S=15.0
    def face(rho,th,x,y):
        t=(th/TAU)%1; k=np.clip(np.searchsorted(edges,t,side='right')-1,0,n-1); w=edges[k+1]-edges[k]; a=(t-edges[k])/w; tang=(a-.5)*w*TAU*rho; wall=np.minimum(a,1-a)*w*TAU*rho
        wob=.006*perlin(np.stack([x*9,y*9,0*x],-1)); mem=1-sstep(.006,.022,wall+wob); corner=(.5*w*TAU*rim*.0); lim=rim-.035*(np.abs(a-.5)*2)**5; out=sstep(lim-.012,lim+.012,rho+wob); co=1-sstep(core,core+.035,rho+wob)
        Q=np.stack([rho*S*.40+k*50,tang*S*1.25+.6*np.sin(rho*9+k)],-1); mn,mx=Q.reshape(-1,2).min(0),Q.reshape(-1,2).max(0)
        P=np.concatenate([np.stack([g.uniform(0,S*.42,230)+j*50,g.uniform(-S*.6,S*.6,230)],-1) for j in range(n)]); d1,d2,ix=near(Q,P); sac=np.clip((d2-d1)/.42,0,1); tone=(ix*7919%97)/97
        white=np.maximum(np.maximum(mem,out),co); j=juice*(.70+.50*tone)*(.55+.45*sac); pith=.90+.05*fbm(np.stack([x*14,y*14,0*x],-1),3); c=mix(j,pith,white); zest=sstep(.952,.978,rho); c=mix(c,skinc,zest)
        h=(1-white)*(.045*np.sqrt(sac)+.02*tone)+.012*white-.05*sstep(.965,1,rho); return h,c
    R=R or (lambda t:1.0+.012*np.sin(2*t+1)+.006*np.sin(5*t))
    half(R,.30,face,mat(attr='c',rough=.16,sss=.45,sssr=.06,coat=.6,translucent=.35),mat(skinc,rough=.33,sss=.2,coat=.3),lambda P:P*(1+bump*perlin(P*rough))[...,None])
    if seeds:
        m=mat(.86,rough=.35,sss=.4)
        for q in range(seeds): t=(edges[q*2%n]+edges[q*2%n+1])/2*TAU; r=.27+.05*(q%2); o=blob(lambda D:D*np.stack([.045*(1-.35*D[:,1]),0*D[:,0]+.095,0*D[:,0]+.04],-1),5); place(paint(o,m),(r*np.cos(t),r*np.sin(t),.045),(0,0,math.degrees(t)+90))
@item(back=1.5,key=.8)
def orange(): citrus(10)
@item(back=1.5,key=.8)
def lemon(): citrus(9,rim=.80,juice=.62,R=outline([(0,.93),(45,.95),(90,1.0),(135,.95),(180,.93),(225,.95),(270,1.0),(315,.95)]),skinc=.55,seeds=4,seed=4)
@item(back=1.5,key=.8)
def lime(): citrus(10,rim=.885,core=.04,juice=.36,skinc=.16,seed=8)
@item(back=1.3,key=.8)
def grapefruit(): citrus(12,rim=.79,core=.10,juice=.30,skinc=.48,seed=11,bump=.006)
_r=rand_sphere(1700,4)
def rind(P,k=1): d,e,_=near(P,_r); return np.exp(-(d/.015)**2)*k
@item()
def yuja(): # 울퉁불퉁한 유자
    def f(D):
        y=D[:,1]; r=1-.10*np.exp(-((1-y)/.10))-.05*np.exp(-((1+y)/.06)); r=r*(1+.05*fbm(D*2.6+4,3)+.018*fbm(D*9,3))-.020*rind(D); return D*r[:,None]*[1,.86,1],{'c':.60+.10*fbm(D*4,4)-.12*rind(D)}
    place(paint(blob(f,8),mat(attr='c',rough=.34,coat=.35,sss=.25,sssr=.05)),(0,0,0),(28,0,-14)); m=mat(.30,rough=.6,bump=.4)
    a=math.radians(28); top=np.array([.17,.70,.34]); paint(blob(lambda D:D*[.10,.05,.10]*(1+.25*np.cos(5*np.arctan2(D[:,2],D[:,0])))[:,None],5),m); place(bpy.context.collection.objects[-1],top,(28,0,-14))
@item()
def lemon_whole():
    def f(D):
        y=D[:,1]; w=np.sqrt(np.clip(1-y*y,0,1)); nip=np.sign(y)*(.16*np.exp(-(w/.20)**2)); r=1+.02*fbm(D*3,3)-.015*rind(D); P=D*r[:,None]*[.70,.90,.70]; P[:,1]+=nip; return P,{'c':.66+.06*fbm(D*4,3)-.10*rind(D)}
    place(paint(blob(f,8),mat(attr='c',rough=.30,coat=.35,sss=.3,sssr=.05)),(0,0,0),(10,0,-58))
@item(back=.5)
def mandarin(): # 껍질을 벗긴 귤
    m=mat(attr='c',rough=.30,sss=.5,sssr=.10,coat=.25,translucent=.2)
    for k in range(9):
        a=k/9*TAU+.1
        def f(D,k=k):
            x,y,z=D.T; P=np.stack([x*.50+.0,y*.30*(1-.30*np.clip(-x,0,1)),z*.42],-1); P[:,2]-=.35*(P[:,0]/.5)**2*.6; v=ridged(np.stack([x*2+k*5,y*3,z*2],-1),4); return P*(1+.02*fbm(D*4+k,3))[:,None],{'c':.55+.25*sstep(.55,.95,v)}
        place(paint(blob(f,6),m),(.47*np.cos(a),.47*np.sin(a),.02),(0,0,math.degrees(a)))
    paint(ball(.10,n=4),mat(.85,rough=.6)); 
# ───── 씨 있는 과일 ─────
def drupe(R,depth,pit,flesh,skinc,pitf,glow=.32,skin=dict(rough=.6,sheen=.6),fib=7,open=False):
    cx,cy,pw,ph=pit
    def face(rho,th,x,y):
        d=np.hypot((x-cx)/pw,(y-cy)/ph); fi=ridged(np.stack([np.cos(th)*fib,np.sin(th)*fib,rho*1.2],-1),4); fl=fbm(np.stack([x*5,y*5,0*x],-1),4); red=np.exp(-((d-1.0)/.55)**2)*(fi*.5+.5)
        c=flesh+.10*fl-glow*red*(d>.9)-.10*fi*sstep(.5,1,rho)*.5; c=mix(c,skinc,sstep(.962,.985,rho)); cav=1-sstep(.97,1.05,d); h=-.17*cav*np.sqrt(np.clip(1-d**2,0,1))+.009*fl+.020*fi*red-.05*sstep(.93,1,rho)+.05*(1-rho**2); return h,mix(c,flesh*.35,cav)
    half(R,depth,face,mat(attr='c',rough=.24,sss=.35,sssr=.08,coat=.5,bump=.3,bscale=40),mat(skinc,noise=.3,nscale=3,**skin))
    if not open: o=paint(blob(pitf,7),mat(attr='c',rough=.5,bump=.35,bscale=30)); place(o,(cx,cy,-.01))
@item()
def peach():
    def pit(D): x,y,z=D.T; g=ridged(np.stack([x*3.2,y*2.0,z*3.2],-1)+3,4); r=1+.12*g; P=D*r[:,None]; tip=1-.25*np.clip(y,0,1)**2; return np.stack([P[:,0]*.30*tip,P[:,1]*.415,P[:,2]*.26+np.exp(-(x/.10)**2)*.05*(z>0)],-1),{'c':.30+.26*g}
    drupe(lambda t:.98*(1+.03*np.cos(2*t))*(1-.13*np.exp(-((t-np.pi/2)/.22)**2)),.75,(0,-.04,.36,.47),.72,.34,pit)
@item()
def apricot():
    def pit(D): x,y,z=D.T; return np.stack([x*.31*(1-.1*y),y*.40,z*.22+np.exp(-(x/.07)**2)*.045*(z>0)],-1)*(1+.012*fbm(D*5,3))[:,None],{'c':.40+.08*fbm(D*4,4)}
    drupe(lambda t:.96*(1-.04*np.cos(2*t))*(1-.10*np.exp(-((t-np.pi/2)/.18)**2)),.75,(0,0,.36,.45),.62,.46,pit,glow=.10,fib=4)
@item()
def plum():
    def pit(D): x,y,z=D.T; g=ridged(np.stack([x*2.4,y*1.3,z*2.4],-1)+7,4); return np.stack([x*.23*(1-.18*y*y),y*.47,z*.18+np.exp(-(x/.06)**2)*.04*(z>0)],-1)*(1+.05*g)[:,None],{'c':.46+.20*g}
    drupe(outline([(0,.80),(45,.88),(80,.99),(90,.95),(100,.99),(135,.88),(180,.80),(225,.90),(270,1.0),(315,.90)]),.7,(0,.0,.28,.53),.44,.05,pit,glow=.22,skin=dict(rough=.25,coat=.5),fib=9)
@item(span=2.7)
def cherry():
    m=mat(.07,rough=.14,coat=1,sss=.15,noise=.5,nscale=2)
    def f(D): x,y,z=D.T; r=1-.26*np.exp(-((1-y)/.10))-.05*np.exp(-(z-.9)**2/.02)*0; return D*r[:,None]*[1.04,.96,1.0]
    o=paint(blob(f,7),m); place(o,(-.52,-.42,.05),(24,0,10),.56); copy(o,(.58,-.56,-.05),(20,0,-14),.52); q=mat(.40,rough=.5,bump=.2,sss=.2); top=np.array([.18,1.12,0])
    for a,b in(((-.50,.03,.2),(-.42,.75,.1)),((.55,-.12,.15),(.52,.62,.05))):
        t=np.linspace(0,1,50)[:,None]; P=(1-t)**2*np.array(a)+2*t*(1-t)*np.array(b)+t*t*top; paint(tube(P,.026+.02*np.exp(-t[:,0]*18)+.022*np.exp(-(1-t[:,0])*16)),q)
# ───── 사과, 배 ─────
def pome(R,seeds,line,core,flesh=.80,skinc=.20,stem=(0,.80,.12)):
    cx,cy,rx,ry=core
    def face(rho,th,x,y):
        fl=fbm(np.stack([x*6,y*6,0*x],-1),4); c=flesh+.07*fl; l=np.abs(rho-line(th)); c=c-.13*np.exp(-(l/.013)**2)*(.6+.4*np.sin(th*31)); d=np.hypot((x-cx)/rx,(y-cy)/ry); c=c-.10*np.exp(-((d-1)/.18)**2); ax=np.exp(-(x/.012)**2)*(1-sstep(.9,1.2,d))*.0
        c=mix(c,skinc,sstep(.968,.986,rho)); h=.005*fl+.05*(1-rho**2)-.05*sstep(.94,1,rho)+.0025*perlin(np.stack([x*38,y*38,0*x],-1)); 
        for sx,sy,a in seeds:
            u=(x-sx)*np.cos(a)+(y-sy)*np.sin(a); v=-(x-sx)*np.sin(a)+(y-sy)*np.cos(a); e=np.hypot(u/.105,v/.19); cav=1-sstep(.85,1.05,e); h=h-.09*cav; c=mix(c,flesh*.62,cav)
        return h,c
    half(R,.7,face,mat(attr='c',rough=.28,sss=.4,sssr=.08,coat=.35,bump=.10,bscale=70),mat(skinc,rough=.25,coat=.4,noise=.4,nscale=4))
    m=mat(.05,rough=.18,coat=.8)
    for sx,sy,a in seeds: place(paint(blob(lambda D:np.stack([D[:,0]*.062*(1-.45*D[:,1]),D[:,1]*.135,D[:,2]*.05],-1),5),m),(sx,sy,-.01),(0,0,math.degrees(a)))
    t=np.linspace(0,1,30); sx,sy,b=stem; paint(tube(np.stack([sx+b*t*t,sy+.42*t,-.02+0*t],-1),.028+.014*t**6),mat(.22,rough=.6,bump=.5))
@item()
def apple(): pome(outline([(0,.95),(35,.97),(62,.93),(78,.80),(90,.68),(102,.80),(118,.93),(145,.97),(180,.95),(215,.90),(250,.86),(262,.84),(270,.80),(278,.84),(290,.86),(325,.90)]),[(-.12,-.02,.12),(.12,-.02,-.12)],lambda t:.52+.05*np.cos(2*t),(0,-.03,.30,.36),stem=(0,.60,.12))
@item()
def pear(): pome(outline([(0,.60),(30,.62),(55,.72),(75,.94),(90,1.02),(105,.94),(125,.72),(150,.62),(180,.60),(210,.74),(240,.90),(262,.95),(270,.92),(278,.95),(300,.90),(330,.74)]),[(-.10,-.40,.15),(.10,-.40,-.15)],lambda t:.56+.03*np.cos(2*t),(0,-.40,.24,.30),flesh=.84,skinc=.42,stem=(0,.94,.10))
# ───── 포도 ─────
def berry_glass(sx,sy,loc,rot,s,seeds=2,dark=.75,stem=True):
    o=blob(lambda D:D*[sx,sy,sx],6); m=mat(dark,rough=.10,trans=1,ior=1.12,coat=1,spec=.6); nt=m.node_tree; v=nt.nodes.new('ShaderNodeVolumePrincipled'); v.inputs['Color'].default_value=(.8,.8,.8,1); v.inputs['Density'].default_value=2.2; v.inputs['Anisotropy'].default_value=.35; v.inputs['Absorption Color'].default_value=(.35,.35,.35,1); nt.links.new(v.outputs[0],nt.nodes['Material Output'].inputs['Volume']); paint(o,m); place(o,loc,rot,s)
    a=math.radians(rot[2]+90); c=np.array(loc)
    for i in range(seeds):
        q=blob(lambda D:np.stack([D[:,0]*.075,D[:,1]*(.21-.05*D[:,1]),D[:,2]*.075],-1),4); paint(q,mat(.03,rough=.6)); k=(i-(seeds-1)/2)*.24*s; place(q,c+[k*np.sin(a),-k*np.cos(a)+.02,.12*s],(0,0,rot[2]+(i-.5)*14),s)
    if stem: k=np.linspace(0,1,24); p=np.stack([c[0]+np.cos(a)*(sy*s*.99+k*.26),c[1]+np.sin(a)*(sy*s*.99+k*.26),c[2]+.05*np.sin(k*3)],-1); paint(tube(p,.030*s/.6+.03*np.exp(-k*9)),mat(.40,rough=.6,bump=.3))
@item(back=2.4,key=.55,spp=128,low=.5)
def grape(): berry_glass(.92,1.10,(-.42,.36,0),(0,0,14),.60); berry_glass(.92,1.08,(.50,.26,-.05),(0,0,-22),.55); berry_glass(.92,1.08,(.04,-.56,.05),(0,0,-176),.56,stem=False)
@item()
def raisin():
    m=mat(.10,rough=.35,coat=.35,bump=.4,bscale=20,noise=.4,nscale=6)
    for i,(x,y,r,s,b) in enumerate([(-.40,.36,30,.60,12),(.48,.18,-40,.54,-20),(-.02,-.52,80,.56,8)]):
        def f(D,i=i): w=ridged(D*[1.5,.8,1.5]+i*9,4); q=ridged(D*[4,2.2,4]+i*5,3); return D*(1+.20*w+.07*q-.12)[:,None]*[.72,1.05,.60]
        place(paint(blob(f,7),m),(x,y,0),(b,10,r),s)
# ───── 베리 ─────
def achenes(P,N,at,k=1): d,_,_=near(P,at); return np.exp(-(d/.060)**2)*k
@item(span=2.6)
def strawberry():
    S=sphere(230); 
    def body(D):
        x,y,z=D.T; w=.80*(1+.20*y-.12*y*y)*(1-.10*np.clip(-y,0,1)**3); r=1+.035*fbm(D*1.6+2,3)-.055*achenes(D,0,S); return np.stack([x*w*r,(y*1.02-.04)*r,z*w*.92*r],-1)
    f=lambda D:(body(D),{'c':.26+.07*fbm(D*3,4)+.10*sstep(.55,1,D[:,1])-.06*achenes(D,0,S)})
    paint(blob(f,8),mat(attr='c',rough=.24,sss=.35,sssr=.08,coat=.7)); m=mat(.78,rough=.35,sss=.2); q=ball(.020,.036,.013,3,m)
    B=body(S); e=1e-2
    for p,n in zip(B,S):
        if n[2]>-.35 and n[1]<.93: nn=np.array([n[0]/.8,n[1]*.8,n[2]/.75]); copy(q,p+nn/np.linalg.norm(nn)*.022,look_at(nn))
    ghost(q); g=mat(attr='c',rough=.45,sss=.2,translucent=.25,bump=.2,color=.4)
    from mathutils import Euler,Matrix
    for k in range(12):
        o=petal(.58+.10*(k%3),.125,curl=-.10-.07*(k%3),cup=.25,ruf=.07,seed=k*3.1,base=.55); paint(o,mat(.50,rough=.42,sss=.2,translucent=.2,bump=.25,bscale=25)); put(o,Matrix.Translation((0,.955,0))@Euler((math.radians(-88),0,0)).to_matrix().to_4x4()@Euler((0,0,math.radians(k/12*360+8))).to_matrix().to_4x4())
    t=np.linspace(0,1,24); paint(tube(np.stack([.10*t*t,.93+.36*t,.04*t],-1),.035+.02*np.exp(-t*8)),mat(.42,rough=.5,bump=.2))
    turn(34,6,-10)
@item(span=2.75)
def strawberry_half():
    R=outline([(0,.72),(30,.80),(60,.90),(80,.93),(90,.88),(100,.93),(120,.90),(150,.80),(180,.72),(210,.74),(240,.88),(262,1.0),(270,1.02),(278,1.0),(300,.88),(330,.74)]); n=34
    def face(rho,th,x,y):
        fi=ridged(np.stack([np.cos(th)*5,np.sin(th)*5,rho*.9],-1),4); fl=fbm(np.stack([x*6,y*6,0*x],-1),4); d=np.hypot(x/.30,(y-.12)/.55); hollow=1-sstep(.42,.60,d+.12*fl); pale=np.exp(-((d-1.05)/.42)**2); ray=np.exp(-((((th/TAU*n)%1)-.5)/.16)**2)*sstep(.42,.62,rho)*(1-sstep(.88,.95,rho))
        c=.40+.36*pale+.24*ray*(.6+.4*fi)+.05*fl; c=mix(c,.30,hollow); c=mix(c,.22,sstep(.93,.985,rho)); return -.10*hollow+.025*fi*pale+.02*fl+.04*(1-rho**2)-.05*sstep(.93,1,rho)-.012*ray,c
    S=sphere(260); half(R,.6,face,mat(attr='c',rough=.20,sss=.45,sssr=.08,coat=.6),mat(.24,rough=.25,coat=.5)); m=mat(.8,rough=.35); q=ball(.030,.016,.016,3,m)
    for k in range(n): t=(k+.5)/n*TAU; r=R(t)*.985; copy(q,(r*np.cos(t),r*np.sin(t),-.035),(0,0,math.degrees(t)+90))
    ghost(q)
    for k in range(7): o=petal(.34+.05*(k%3),.10,curl=-.14,cup=.3,ruf=.05,seed=k*3.1,base=.5); paint(o,mat(.40,rough=.45,translucent=.2,bump=.25,bscale=25)); place(o,(0,.84,-.03),(-8,0,-96+k*32))
@item(span=2.5)
def blueberry():
    def f(D):
        x,y,z=D.T; th=np.arctan2(y,x); rr=np.hypot(x,y); top=z>0; st=.24+.05*np.cos(5*th); cup=1-sstep(st*.55,st*.95,rr); lip=np.exp(-((rr-st*1.12)/.05)**2)*(.55+.45*np.cos(5*th)); r=1-.18*cup*top+.10*lip*top; b=fbm(D*2.2,5); return D*r[:,None]*[1,1,.86],{'c':np.clip(.10+.14*b+.16*lip*top-.08*cup*top,.012,1)}
    o=paint(blob(f,7),mat(attr='c',rough=.5,sheen=.5,bump=.12,bscale=80,coat=.12)); place(o,(-.46,.30,0),(-22,-18,10),.62); copy(o,(.50,.40,-.1),(14,44,70),.54); copy(o,(.08,-.52,.1),(34,-8,140),.60)
def drupelets(N,r,col,k,hair=True,seed=1,shape=lambda y:.74*(1-.22*y-.10*y*y)):
    g=np.random.default_rng(seed); S=sphere(N); paint(blob(lambda D:np.stack([D[:,0]*shape(-D[:,1])*.92,D[:,1]*.90,D[:,2]*shape(-D[:,1])*.92],-1),5),mat(col*.7,rough=.5)); m=mat(col,rough=.14,sss=.45,sssr=.10,coat=.8); q=paint(blob(lambda D:D,4),m); ghost(q); h=mat(.7,rough=.6)
    for n in S:
        if n[2]<-.5: continue
        w=shape(-n[1]); p=np.array([n[0]*w,n[1]*.92,n[2]*w]); s=r*g.uniform(.88,1.12); copy(q,p*(1+g.uniform(-.02,.03)),(g.uniform(0,90),0,g.uniform(0,90)),(s,s*g.uniform(.9,1.08),s))
        if hair and n[2]>-.2: d=n+g.normal(size=3)*.35; d/=np.linalg.norm(d); t=np.linspace(0,1,8)[:,None]; paint(tube(p+n*s*.92+d*t*g.uniform(.08,.17)+np.array([0,-.05,0])*t*t,.0045,6),h)
@item(back=.4)
def raspberry(): drupelets(92,.150,.42,0)
@item()
def blackberry(): drupelets(64,.185,.045,0,hair=False,seed=5,shape=lambda y:.76*(1-.08*y-.14*y*y))
@item(back=.8,key=.7)
def currant():
    m=mat(.06,rough=.10,coat=1,sss=.3,sssr=.2); st=mat(.42,rough=.5,bump=.2); t=np.linspace(0,1,40); P=np.stack([.10*np.sin(t*3),1.12-2.0*t,0*t],-1); paint(tube(P,.022),st); g=np.random.default_rng(3)
    for i in range(13):
        k=.16+.80*i/12; c=np.array([.10*np.sin(k*3),1.12-2.0*k,0]); a=i*2.4; r=.36*(1-.35*k); p=c+[r*np.cos(a),-.10,r*np.sin(a)*.9]; s=.215*(1-.25*k)*g.uniform(.92,1.08)
        q=paint(blob(lambda D:D*(1-.0*D[:,:1]),5),m); place(q,p,s=s); u=np.linspace(0,1,10)[:,None]; paint(tube(c+(p-c)*u*(1),.010,8),st); o=paint(blob(lambda D:D*[.30,.30,.42]*(1+.35*np.cos(5*np.arctan2(D[:,1],D[:,0])))[:,None],4),mat(.30,rough=.7)); n=np.array([np.cos(a)*.5,-.8,np.sin(a)*.5+.25]); n/=np.linalg.norm(n); place(o,p+n*s*1.02,look_at(n),s*.7)
@item()
def cranberry():
    m=mat(.13,rough=.13,coat=1,noise=.6,nscale=2.2,sss=.2)
    for x,y,r,s,b in [(-.44,.34,24,.58,8),(.50,.26,-38,.52,20),(.02,-.50,100,.56,-12)]:
        def f(D): X,y_,z=D.T; e=np.hypot(X,z); c=(y_<0)*np.exp(-(e/.13)**2); return D*(1-.20*c+.0)[:,None]*[.86,1.05,.86]
        place(paint(blob(f,7),m),(x,y,0),(b,0,r),s)
# ───── 속이 화려한 과일 ─────
@item(spp=80)
def pomegranate():
    R=outline([(0,.93),(45,.93),(75,.90),(90,.96),(105,.90),(135,.93),(180,.93),(225,.92),(270,.90),(315,.92)]); n=6; wall=lambda th,rho:np.abs(((th/TAU*n+.15*np.sin(rho*4))%1)-.5)
    def face(rho,th,x,y): fl=fbm(np.stack([x*6,y*6,0*x],-1),4); w=1-wall(th,rho)*2; mem=1-sstep(.03,.09,w*rho); inn=(1-sstep(.80,.86,rho))*(1-mem)*sstep(.08,.14,rho); c=mix(.84+.08*fl,.30,inn); c=mix(c,.16,sstep(.965,.985,rho)); return -.16*inn+.007*fl-.04*sstep(.94,1,rho),c
    half(R,.7,face,mat(attr='c',rough=.4,sss=.4,sssr=.06),mat(.17,rough=.3,coat=.4,noise=.4,nscale=4)); m=mat(.36,rough=.06,trans=.35,ior=1.3,sss=.5,sssr=.14,coat=1); g=np.random.default_rng(2)
    P=scatter(150,.118,seed=4,inside=lambda x,y:np.hypot(x,y)<.76 and np.hypot(x,y)>.15 and (1-wall(np.arctan2(y,x)%TAU,np.hypot(x,y))*2)*np.hypot(x,y)>.115)
    shapes=[blob(lambda D,i=i:D*((np.abs(D@np.linalg.qr(np.random.default_rng(i).normal(size=(3,3)))[0])**3.4).sum(1)**(-1/3.4))[:,None],5) for i in range(5)]
    for s in shapes: paint(s,m); ghost(s)
    for i,(x,y) in enumerate(P): t=math.degrees(np.arctan2(y,x)); s=g.uniform(.066,.078); copy(shapes[i%5],(x,y,-.06+g.uniform(-.03,.03)),(g.uniform(-25,25),g.uniform(-25,25),t),(s*1.28,s,s))
    for k in range(6): o=petal(.30,.12,curl=.12,cup=.2,tip=.7,base=.8); paint(o,mat(.20,rough=.4,bump=.3)); place(o,(-.15+.06*k,.86,-.02-.05*(k%2)),(8,0,38-15*k))
@item()
def fig():
    R=outline([(0,.80),(40,.72),(65,.72),(80,.90),(90,1.02),(100,.90),(115,.72),(140,.72),(180,.80),(220,.86),(270,.86),(320,.86)]); c0=-.10
    def face(rho,th,x,y):
        fi=ridged(np.stack([np.cos(th)*9,np.sin(th)*9,rho*2.0],-1),4); fl=fbm(np.stack([x*8,y*8,0*x],-1),4); d=np.hypot(x/.60,(y-c0)/.62); inn=1-sstep(.93,1.02,d+.05*fl); hol=1-sstep(.10,.32,d+.15*fl); c=mix(.88+.05*fl,.36+.22*fi*d,inn); c=mix(c,.16,hol); c=mix(c,.07,sstep(.970,.988,rho)); return inn*(-.05+.05*fi*d)-.12*hol+.007*fl-.04*sstep(.95,1,rho),c
    half(R,.62,face,mat(attr='c',rough=.26,sss=.4,sssr=.07,coat=.4),mat(.08,rough=.4,coat=.2,noise=.5,nscale=5)); m=mat(.80,rough=.25,coat=.5,sss=.3); q=blob(lambda D:D*[.8,1.2,.7],3); paint(q,m); ghost(q); g=np.random.default_rng(6)
    for x,y in scatter(360,.042,(.62,.72),3,lambda x,y:.24<np.hypot(x/.60,(y-c0)/.62)<.92): copy(q,(x,y,-.01+g.uniform(-.015,.02)),(0,0,math.degrees(np.arctan2(y-c0,x))+90),g.uniform(.015,.024))
@item()
def passionfruit():
    R=lambda t:.96+.01*np.sin(3*t)
    def face(rho,th,x,y): fl=fbm(np.stack([x*7,y*7,0*x],-1),4); inn=1-sstep(.78,.84,rho+.02*fl); c=mix(.86+.06*fl,.34,inn); c=mix(c,.08,sstep(.955,.98,rho)); return -.30*inn*np.sqrt(np.clip(1-(rho/.84)**2,0,1))+.007*fl-.04*sstep(.94,1,rho),c
    half(R,.8,face,mat(attr='c',rough=.35,sss=.35,sssr=.06),mat(.09,rough=.35,coat=.3,noise=.5,nscale=5)); s=mat(.025,rough=.2,coat=1); j=mat(.72,rough=.05,trans=.85,ior=1.25,coat=1); g=np.random.default_rng(8)
    a=blob(lambda D:np.stack([D[:,0]*.62*(1-.25*D[:,1]),D[:,1],D[:,2]*.45],-1),4); paint(a,s); b=blob(lambda D:np.stack([D[:,0]*.92,D[:,1]*1.25,D[:,2]*.85],-1)*(1+.05*fbm(D*2,2))[:,None],5); paint(b,j); ghost(a,b)
    for x,y in scatter(60,.175,(.8,.8),5,lambda x,y:np.hypot(x,y)<.70): r=(g.uniform(-20,20),g.uniform(-20,20),math.degrees(np.arctan2(y,x))+90+g.uniform(-25,25)); z=-.16+.12*np.hypot(x,y)+g.uniform(-.03,.03); copy(a,(x,y,z),r,.074); copy(b,(x,y,z),r,.098)
@item()
def guava():
    R=outline([(0,.88),(45,.88),(80,.96),(90,.99),(100,.96),(135,.88),(180,.88),(225,.92),(270,.95),(315,.92)])
    def face(rho,th,x,y): fl=fbm(np.stack([x*8,y*8,0*x],-1),4); gr=perlin(np.stack([x*40,y*40,0*x],-1)); inn=1-sstep(.60,.70,rho+.04*fl); c=mix(.74+.06*fl+.05*gr,.40+.08*fl,inn); c=mix(c,.38,sstep(.965,.985,rho)); return .008*fl+.003*gr-.03*inn+.05*(1-rho**2)-.05*sstep(.94,1,rho),c
    half(R,.75,face,mat(attr='c',rough=.32,sss=.4,sssr=.06,coat=.35),mat(.36,rough=.35,noise=.3,nscale=6)); m=mat(.86,rough=.3,coat=.4,sss=.3); q=blob(lambda D:D*[.8,1.1,.7]*(1+.1*fbm(D*2,2))[:,None],3); paint(q,m); ghost(q); g=np.random.default_rng(6)
    for x,y in scatter(130,.072,(.62,.68),9,lambda x,y:.16<np.hypot(x/.90,y/.95)<.60): copy(q,(x,y,.0+g.uniform(-.02,.02)),(g.uniform(-30,30),0,g.uniform(0,180)),g.uniform(.030,.040))
