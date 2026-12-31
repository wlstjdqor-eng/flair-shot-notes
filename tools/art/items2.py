from lib import *
from mathutils import Euler,Matrix
I={}
def item(**k): return lambda f:I.setdefault(f.__name__,(f,k)) and f
def T(x,y,z=0): return Matrix.Translation((x,y,z))
def E(a=0,b=0,c=0): return Euler([math.radians(v) for v in(a,b,c)]).to_matrix().to_4x4()
def SC(s): return Matrix.Scale(s,4)
FLOWER=dict(rough=.55,sss=.25,sssr=.05,translucent=.35)
# ───── 열대과일 ─────
@item()
def pineapple():
    n=13; R=lambda t:.98*(1+.045*np.abs(np.sin(t*n/2))**.7)
    def face(rho,th,x,y):
        fi=ridged(np.stack([np.cos(th)*13,np.sin(th)*13,rho*1.3],-1),4); fl=fbm(np.stack([x*6,y*6,0*x],-1),4); core=1-sstep(.20,.22,rho); ring=np.exp(-((rho-.27)/.05)**2); eye=np.exp(-((((th/TAU*n)%1)-.5)/.20)**2)*np.exp(-((rho-.86)/.055)**2)
        c=.60+.20*fi*sstep(.25,.5,rho)+.06*fl+.10*ring-.28*eye; c=mix(c,.02,core); c=mix(c,.24,sstep(.945,.975,rho)); h=.026*fi*sstep(.22,.45,rho)-.6*core-.04*eye-.05*sstep(.94,1,rho); return h,c
    half(R,.35,face,mat(attr='c',rough=.20,sss=.4,sssr=.07,coat=.6,translucent=.15),mat(.18,rough=.6,bump=.6,bscale=14))
@item()
def mango(): # 격자로 칼집을 낸 망고
    R=outline([(0,.74),(45,.84),(90,1.02),(135,.84),(180,.74),(225,.84),(270,1.0),(315,.84)])
    def face(rho,th,x,y):
        u=x*.92+y*.38; v=-x*.38+y*.92; k=4.1; du=np.abs(((u*k+.5)%1)-.5)*2; dv=np.abs(((v*k*.82+.5)%1)-.5)*2; e=np.maximum(du**5,dv**5); gr=sstep(.42,.86,e); fl=fbm(np.stack([x*5,y*5,0*x],-1),4); dome=.42*(1-rho**2)
        inn=1-sstep(.90,.95,rho); c=mix(.64+.10*fl,.34,gr*inn); c=mix(c,.24,sstep(.955,.98,rho)); return dome-.34*gr*inn*(1-.4*rho)+.02*fl-.03*(du**2+dv**2)*inn-.04*sstep(.94,1,rho),c
    half(R,.25,face,mat(attr='c',rough=.20,sss=.45,sssr=.09,coat=.6),mat(.22,rough=.3,coat=.4,noise=.4,nscale=3),nr=520,nt=1500)
@item()
def lychee():
    P=rand_sphere(330,3)
    def f(D): d,e,_=near(D,P); b=1-np.clip(d/(d+e+1e-6)*2,0,1); return D*(1+.10*b**1.4-.02)[:,None],{'c':.20+.26*b+.05*fbm(D*3,3)}
    s=paint(blob(f,8),mat(attr='c',rough=.45,coat=.2,sss=.15)); place(s,(-.42,.34,-.1),(20,-10,20),.66); t=np.linspace(0,1,20); paint(tube(np.stack([-.50-.10*t,.98+.30*t,-.1+0*t],-1),.035),mat(.35,rough=.6,bump=.5))
    place(paint(blob(lambda D:D*[1,1.06,1]*(1+.03*fbm(D*1.5,3))[:,None],6),mat(.86,rough=.13,sss=.8,sssr=.35,coat=.8)),(.44,-.36,.05),(0,0,20),.56)
    def g(U,V): # 벗긴 껍질
        th=U*TAU; ph=.52*np.pi+V*.48*np.pi+.10*np.sin(th*5)*(1-V)+.05*np.sin(th*11)*(1-V); D=np.stack([np.sin(ph)*np.cos(th),np.cos(ph),np.sin(ph)*np.sin(th)],-1); d,e,_=near(D,P); b=1-np.clip(d/(d+e+1e-6)*2,0,1); return D*(1.07+.09*b)[...,None],{'c':.20+.26*b}
    place(paint(sheet(g,700,260,True),mat(attr='c',rough=.45,coat=.2)),(.44,-.38,.05),(26,0,30),.58)
@item()
def melon(): # 그물 무늬 멜론
    P=rand_sphere(420,9)
    def f(D):
        w=D+.05*np.stack([fbm(D*3+i*7,3) for i in range(3)],-1); d,e,_=near(w,P); net=np.exp(-((e-d)/.030)**2); r=1+.035*net-.03*np.exp(-((1-D[:,1])/.05)); return D*r[:,None]*[1,.95,1],{'c':.26+.46*net+.06*fbm(D*3,4)}
    place(paint(blob(f,8),mat(attr='c',rough=.6,bump=.3,bscale=40)),(0,-.10,0),(24,0,-10),.92); m=mat(.5,rough=.6,bump=.5,bscale=20); t=np.linspace(0,1,30); a=np.array([.15,.70,.35]); paint(tube(a+np.stack([.06*t,.36*t,.05*t],-1),.055-.01*t),m); u=np.linspace(-1,1,40); paint(tube(np.stack([.20+.26*u,1.06+.06*u*u*np.sign(u)+.05*u,.40+0*u],-1),.045+.012*np.abs(u)**3),m)
# ───── 꽃 ─────
def flower(M,n,L,W,seed=0,open=62,**k):
    out=[]
    for i in range(n): o=petal(L*(1+.05*math.sin(i*2.1+seed)),W,seed=seed+i*3.7,**k); out.append(put(o,M@E(0,0,i/n*360+seed*20)@E(90-open,0,0)))
    return out
@item(span=2.6,back=.5)
def jasmine():
    m=mat(.86,**FLOWER); g=mat(.42,rough=.5,sss=.2); c=mat(.30,rough=.6)
    for x,y,a,b,s,q in[(-.40,.32,18,12,.82,0),(.52,-.34,-24,26,.70,2)]:
        M=T(x,y)@E(a,b,0)@SC(s)
        for o in flower(M,6,.98,.27,seed=q,open=76,curl=-.16,cup=-.55,ruf=.05,tip=.6,base=.36): paint(o,m)
        put(paint(ball(.075,n=3),c),M@T(0,0,-.03)); put(paint(tube([(0,0,0),(0,0,-.3),(.05,-.05,-.7)],.07),g),M)
    for x,y,r,s in[(.52,.62,-28,.52),(-.62,-.62,140,.46)]:
        put(paint(blob(lambda D:np.stack([D[:,0]*.20*(1-.35*D[:,1]),D[:,1]*.52,D[:,2]*.20*(1-.35*D[:,1])],-1)*(1+.03*np.sin(np.arctan2(D[:,2],D[:,0])*5+D[:,1]*5))[:,None],6),m),T(x,y)@E(0,0,r)@SC(s)); u=np.linspace(0,1,12); put(paint(tube(np.stack([.05*u*u,-.5-.75*u,0*u],-1),.07-.02*u),g),T(x,y)@E(0,0,r)@SC(s))
@item(back=.25,spp=80)
def rose():
    m=mat(.58,rough=.5,sss=.3,sssr=.05,translucent=.2,sheen=.3); G=E(-16,10,0); N=34
    for k in range(N):
        q=k/(N-1); a=k*137.5; Rk=.10+.88*q**.92; H=.62-.42*q; W=1.25-.35*q
        def f(U,V,q=q,Rk=Rk,H=H,W=W,k=k):
            u=U*2-1; ed=1-.10*np.abs(u)**3-.05*np.cos(u*2.2); v=V*ed; n=perlin(np.stack([u*1.6+k*3.3,v*1.6,0*u+k],-1)); th=u*W*np.sin(np.clip(.30+v*1.25,0,np.pi/2)); r=Rk*(.42+.58*v**.75)+.10*q*v**7+.035*n*v+.02*u*u; z=H*v**.9-.16*q*v**8-.12*u**4*v+.03*n*v; return np.stack([r*np.sin(th),r*np.cos(th),z-.3*q],-1)
        put(paint(sheet(f,70,60),m),G@E(0,0,a))
@item(back=.5)
def hibiscus():
    m=mat(attr='c',rough=.5,sss=.3,sssr=.05,translucent=.35,color=.6); M=E(-14,16,8)
    for i in range(5):
        def f(U,V,i=i):
            u=U*2-1; W=.62*np.sin(np.pi*np.clip(V,0,1)**.72*.60+.12)*np.sqrt(np.clip(1-((V-.55)/.451)**4*(V>.55),0,1)); n=perlin(np.stack([u*2.4+i*5,V*3,0*u],-1)); fr=np.sin(u*13+V*4+i)*.045*V**5; v=np.abs(np.sin((u*4.2)*np.pi*.5+.0))**.35; z=-.18*V**2.2+.30*u*W*.9+.10*n*V+fr; return np.stack([u*W,V*1.04,z-.012*(1-v)*V],-1),{'c':.56+.10*V-.34*np.exp(-(V/.22)**2)-.10*(1-v)*(1-V*.5)}
        put(paint(sheet(f,170,150),m),M@E(0,0,i*72)@E(14,0,0))
    t=np.linspace(0,1,40); S=np.stack([.24*t,.10*t+.10*t*t,.80*t],-1); put(paint(tube(S,.036-.012*t),mat(.72,rough=.4,sss=.3)),M); y=mat(.92,rough=.5); g=np.random.default_rng(4)
    for i in range(60): k=g.uniform(.42,.96); p=np.array([.24*k,.10*k+.10*k*k,.80*k]); a=g.uniform(0,TAU); d=np.array([np.cos(a),np.sin(a),.3])*g.uniform(.07,.12); put(paint(tube(p+d*np.linspace(0,1,5)[:,None],.005,6),y),M); put(paint(ball(.019,n=2),y),M@T(*(p+d)))
@item(span=2.6,back=.4)
def blossom(): # 오렌지꽃
    m=mat(.88,**FLOWER); y=mat(.62,rough=.5); w=mat(.86,rough=.5,sss=.3)
    for x,y0,a,b,s,q in[(-.36,.34,14,14,.88,1),(.50,-.42,-20,-18,.72,3)]:
        M=T(x,y0)@E(a,b,0)@SC(s)
        for o in flower(M,5,.92,.30,seed=q,open=66,curl=-.34,cup=.35,ruf=.03,tip=1,base=.45): paint(o,m)
        for i in range(18): t=i/18*TAU; u=np.linspace(0,1,10); r=.13+.13*u**1.5; put(paint(tube(np.stack([r*np.cos(t),r*np.sin(t),.42*u],-1),.018,8),w),M); put(paint(ball(.034,.034,.06,3),y),M@T(.26*np.cos(t),.26*np.sin(t),.44))
        put(paint(tube([(0,0,0),(0,0,.3),(0,0,.44)],.030),w),M); put(paint(ball(.07,.07,.05,3),y),M@T(0,0,.46))
    for x,y0,r,s in[(.62,.46,-30,.30),(-.55,-.62,150,.26)]: put(paint(blob(lambda D:D*[.62,1,.62],5),m),T(x,y0)@E(0,0,r)@SC(s))
@item(span=2.7)
def lavender():
    m=mat(attr='c',rough=.6,sheen=.4,color=.4); g=np.random.default_rng(5); st=mat(.35,rough=.6,bump=.3)
    b=[paint(blob(lambda D,i=i:(np.stack([D[:,0]*.058*(1+.35*D[:,1]),D[:,1]*.115,D[:,2]*.058*(1+.35*D[:,1])],-1)*(1+.10*np.cos(np.arctan2(D[:,2],D[:,0])*5))[:,None],{'c':.30+.30*sstep(.3,1,D[:,1])+.1*fbm(D*3+i,3)}),4),m) for i in range(3)]; ghost(*b)
    for x0,lean,L,q in[(-.30,.16,1.0,0),(.34,-.10,.82,3),(.02,.02,1.12,7)]:
        t=np.linspace(0,1,40); C=lambda t:np.stack([x0*1.5*(1-t)*.55+x0*t+lean*t*t*.6,-1.2+2.3*L*t,-.05*q*.2+0*t],-1); paint(tube(C(t),.018),st)
        for w in range(11):
            k=.40+.50*(w/10)**.9+g.uniform(-.008,.008); c=C(np.array([k]))[0]; s=1.25-.55*(w/10)
            for j in range(9): a=j/9*TAU+w*.9+g.uniform(-.3,.3); d=np.array([np.cos(a)*.85,.55+g.uniform(-.35,.45),np.sin(a)*.85]); d/=np.linalg.norm(d); o=copy(b[j%3]); o.matrix_world=T(*(c+d*np.array([.092,.07,.092])*s+g.normal(size=3)*.008))@Vector(d).to_track_quat('Y','Z').to_matrix().to_4x4()@SC(s)
@item(span=2.7,back=.4)
def acacia(): # 아래로 늘어진 아카시아꽃
    m=mat(.88,**FLOWER); st=mat(.40,rough=.6); g=np.random.default_rng(8); t=np.linspace(0,1,50); C=lambda t:np.stack([-.42+.62*t**.8+.1*np.sin(t*3),1.18-2.25*t**1.1,0*t],-1); paint(tube(C(t),.020),st)
    pet=[petal(.30,.150,curl=.10,cup=.55,ruf=.04,seed=i*3,base=.5,nu=36,nv=40) for i in range(3)]; keel=paint(blob(lambda D:np.stack([D[:,0]*.075,D[:,1]*.135,D[:,2]*.085+.05*D[:,1]**2],-1),4),m); cal=paint(ball(.055,.06,.055,3),st)
    for p in pet: paint(p,m)
    ghost(*pet,keel,cal)
    for i in range(30):
        k=.10+.88*i/29; c=C(np.array([k]))[0]; a=i*2.4+g.uniform(-.2,.2); s=1.12-.62*k; d=np.array([np.cos(a),-.45,np.sin(a)*.9+.15]); d/=np.linalg.norm(d); e=c+d*.20*s; paint(tube(c+(e-c)*np.linspace(0,1,6)[:,None],.008,6),st); B=T(*e)@Vector(d).to_track_quat('Y','Z').to_matrix().to_4x4()@SC(s*1.05)
        copy(cal).matrix_world=B; copy(keel).matrix_world=B@T(0,.13,.03)
        if k<.86: copy(pet[i%3]).matrix_world=B@E(48,0,0); copy(pet[1]).matrix_world=B@E(8,50,-20)@SC(.8); copy(pet[2]).matrix_world=B@E(8,-50,20)@SC(.8)
# ───── 차 ─────
def leaf(L,W,veins=9,serr=.0,curl=.15,seed=0,c0=.34,pt=1.5,puck=.0):
    def f(U,V):
        u=U*2-1; w=W*np.sin(np.pi*V**.80)**.85*(1-.25*V)*(1+serr*(np.abs(((V*veins*3)%1)-.5)*2-.5)); sl=V*veins-np.abs(u)*1.9; ve=np.exp(-((((sl)%1)-.5)/.10)**2)*(1-np.abs(u))**.4; mid=np.exp(-(u/.045)**2); bl=np.sin(np.pi*((sl)%1))**2; n=fbm(np.stack([u*2+seed,V*5,0*u],-1),3)
        return np.stack([u*w,V*L,curl*(4*V*(1-V)-.6)*L*.4+.22*W*u*u*2-.018*ve-.03*mid+.035*n+puck*bl*(1-u*u)*np.sin(np.pi*V)],-1),{'c':np.clip(c0+.20*ve+.32*mid+.05*n,0,1)}
    return sheet(f,110,260)
@item()
def tealeaf():
    m=mat(attr='c',rough=.32,sss=.2,sssr=.04,coat=.35,translucent=.2)
    for M in[T(-.02,-.62)@E(0,0,34)@E(0,14,0),T(.02,-.55)@E(0,0,-36)@E(0,-16,0)]: put(paint(leaf(1.45,.40,11,.05,.30,c0=.26,puck=.03),m),M)
    put(paint(leaf(1.05,.16,8,.02,.2,c0=.46),m),T(0,-.45,.12)@E(0,30,-2)); put(paint(blob(lambda D:np.stack([D[:,0]*.075*(1-.6*D[:,1]),D[:,1]*.46,D[:,2]*.075*(1-.6*D[:,1])],-1),5),mat(.62,rough=.45,sheen=.8)),T(.03,.18,.20)@E(0,0,-6)); t=np.linspace(0,1,24); paint(tube(np.stack([.05*np.sin(t*2),-.40-.75*t,0*t],-1),.035+.01*t),mat(.42,rough=.4))
@item()
def mint():
    m=mat(attr='c',rough=.42,sss=.2,sssr=.04,coat=.2,translucent=.2)
    for i,(a,L,z,b) in enumerate([(62,1.02,-.10,12),(-58,1.04,-.10,-12),(118,.92,-.16,10),(-122,.94,-.16,-10),(14,.80,.02,20),(-30,.62,.10,-24),(178,.72,-.05,0),(40,.50,.14,10),(-150,.46,.12,0)]): put(paint(leaf(L,.34*L/.9,7,.13,.34,seed=i*3,c0=.30,puck=.055),m),T(0,0,z)@E(0,0,a)@E(16+z*60,b,0))
    for i in range(6): put(paint(leaf(.26,.10,6,.1,.5,seed=i,c0=.46,puck=.02),m),T(0,0,.20)@E(0,0,i*60+15)@E(48,0,0))
@item()
def blacktea():
    m=mat(.10,rough=.42,coat=.3,bump=.7,bscale=16,noise=.6,nscale=4); g=np.random.default_rng(12)
    for i in range(96):
        r=.95*np.sqrt(g.uniform(0,1)); a=g.uniform(0,TAU); L=g.uniform(.28,.62); t=np.linspace(0,1,40); cv=g.uniform(-1.6,1.6); ang=g.uniform(0,TAU)+cv*(t-.5); P=np.cumsum(np.stack([np.cos(ang),np.sin(ang),.25*np.sin(t*5+i)],-1),0)*L/40; P-=P.mean(0); rad=.034*g.uniform(.7,1.3)*np.sin(np.pi*np.clip(t,.04,.96))**.45*(1+.30*np.sin(t*g.uniform(14,26)+i)); o=paint(tube(P,rad,12),m); o.scale=(1,1,.8); o.location=(r*np.cos(a),r*np.sin(a),.32*(1-r)*g.uniform(0,1)+i*.0015)
@item()
def oolong():
    m=mat(attr='c',rough=.40,coat=.3,bump=.5,bscale=14); g=np.random.default_rng(3); L=[paint(blob(lambda D,i=i:(D*(1+.34*ridged(D*1.5+i*11,4)-.10)[:,None]*[1,.86,.9],{'c':.10+.22*np.clip(ridged(D*1.5+i*11,4),0,1)}),6),m) for i in range(5)]; ghost(*L)
    for i,(x,y) in enumerate(scatter(26,.31,(.92,.92),7,lambda x,y:np.hypot(x,y)<.86)): copy(L[i%5],(x,y,.25*(1-np.hypot(x,y))),(g.uniform(0,360),g.uniform(0,360),g.uniform(0,360)),g.uniform(.17,.225))
@item(span=2.6)
def lemongrass():
    g=np.random.default_rng(2)
    for x,r,s in[(-.34,9,1),(.06,-3,1.05),(.44,-13,.94)]:
        M=T(x,0)@E(0,0,r)@SC(s)
        for k in range(4):
            def f(U,V,k=k): th=U*TAU; R=(.150-.022*k)*(1-.36*V+.30*np.exp(-(V/.13)**2))*(1+.02*np.sin(th*24+k)); y=-1.12+V*(1.55+.24*k)+.16*np.cos(th+k*2.2)*(V>.98); return np.stack([R*np.cos(th),y,R*np.sin(th)],-1),{'c':.74-.32*V+.10*np.sin(th*24+k)*V}
            put(paint(sheet(f,220,120,True),mat(attr='c',rough=.42,sss=.3,sssr=.04,coat=.2)),M)
        def cut(U,V): th=U*TAU; q=V*.185; return np.stack([q*np.cos(th),0*q-1.125,q*np.sin(th)],-1),{'c':.5+.3*np.sin(V*40)}
        put(paint(sheet(cut,80,60,True),mat(attr='c',rough=.5)),M)
        for j in range(3): t=np.linspace(0,1,40); d=(j-1)*.22; put(paint(tube(np.stack([d*t*t*1.2,.42+.95*t,.05*(j-1)+.1*t],-1),.055*(1-t)**.6+.006,14),mat(.46,rough=.45,bump=.2)),M)
# ───── 달콤함 ─────
@item(key=.9,back=.7)
def honeycomb():
    R=outline([(0,.98),(40,.92),(75,1.0),(110,.88),(150,1.0),(190,.90),(230,.98),(275,.86),(315,1.0)]); k=5.2
    def hexd(x,y):
        a=np.stack([x*k,y*k],-1); s=np.array([1,3**.5]); h=s/2; p=(a%s)-h; q=((a-h)%s)-h; g=np.where((p**2).sum(-1,keepdims=True)<(q**2).sum(-1,keepdims=True),p,q); return .5-np.maximum(np.abs(g[...,0]),np.abs(g[...,0])*.5+np.abs(g[...,1])*3**.5/2),np.round((a-g)*2).astype(int)
    def face(rho,th,x,y):
        w=.025; xx=x+w*perlin(np.stack([x*3,y*3,0*x],-1)); yy=y+w*perlin(np.stack([x*3,y*3,0*x+7],-1)); d,i=hexd(xx,yy); H=((i[...,0]*37+i[...,1]*91)%17)/17; wall=1-sstep(.055,.12,d); full=(H>.32); ed=sstep(.90,1,rho); c=mix(np.where(full,.30+.18*H,.07),.74,wall); h=mix(np.where(full,-.055+.06*np.sqrt(np.clip(d,0,.5)),-.30),.02*perlin(np.stack([x*9,y*9,0*x],-1))+.02,wall)-.10*ed; return h,c
    half(R,.42,face,mat(attr='c',rough=.12,sss=.35,sssr=.08,coat=1),mat(.5,rough=.4,sss=.3,bump=.6,bscale=9),nr=520,nt=1500)
    m=mat(.42,rough=.05,trans=.5,ior=1.35,coat=1,sss=.3)
    for x,y,s in[(-.32,-.98,.07),(.30,-1.02,.055)]: place(paint(blob(lambda D:np.stack([D[:,0]*(1-.55*np.clip(D[:,1],0,1)),D[:,1]*(1.3+.8*(D[:,1]>0)),D[:,2]*(1-.55*np.clip(D[:,1],0,1))],-1),5),m),(x,y,.05),s=s)
@item()
def caramel():
    m=mat(.34,rough=.16,sss=.5,sssr=.12,coat=.7,bump=.06,bscale=8)
    for i,(p,r,s) in enumerate([((-.36,-.30,0),(26,34,12),.46),((.50,-.36,-.1),(30,-28,-10),.42),((.06,.46,-.05),(22,-38,30),.44)]): place(paint(rbox(1,1,.86,6.5,6,.035,1,i*5),m),p,r,s)
@item()
def sugar():
    m=mat(attr='c',rough=.28,sss=.3,sssr=.03,coat=.5,color=.4); g=np.random.default_rng(6)
    def cube(i):
        P=rand_sphere(2600,i+20)
        def f(D): r=(np.abs(D)**9).sum(1)**(-1/9); Q=D*r[:,None]; d,e,ix=near(D,P); k=((ix*131)%97)/97; b=np.clip((e-d)/.03,0,1); return Q*(1+.030*b*(.4+k)+.03*fbm(D*3+i,3))[:,None]*[1,.92,.80],{'c':.20+.34*k*b}
        return paint(blob(f,8),m)
    for i,(p,r,s) in enumerate([((-.38,-.34,0),(28,30,8),.46),((.48,-.28,-.1),(24,-34,-12),.43),((.02,.44,0),(20,-30,34),.45)]): place(cube(i),p,r,s)
    c=paint(rbox(1,1,1,6,3),mat(.42,rough=.2,sss=.4)); ghost(c)
    for i in range(60): a=g.uniform(0,TAU); r=g.uniform(.75,1.12); copy(c,(r*np.cos(a),r*np.sin(a)*.9-.05,-.3),tuple(g.uniform(0,90,3)),g.uniform(.012,.026))
@item(span=2.6)
def vanilla():
    m=mat(attr='c',rough=.30,coat=.45,bump=.35,bscale=30,color=.1)
    for i,(a,b,c) in enumerate([((-1.05,-.62,0),(-.2,.55,.1),(.98,.72,0)),((-.72,-1.02,-.1),(.35,-.12,.0),(.72,1.08,-.05)),((-1.12,-.10,.08),(.05,-.32,.16),(1.08,.20,.1))]):
        t=np.linspace(0,1,260); P=(1-t)[:,None]**2*np.array(a)+2*(t*(1-t))[:,None]*np.array(b)*1.0+(t**2)[:,None]*np.array(c); T0=np.gradient(P,axis=0); T0/=np.linalg.norm(T0,axis=1)[:,None]; N=np.cross(T0,[0,0,1.]); N/=np.linalg.norm(N,axis=1)[:,None]; B=np.cross(T0,N)
        def f(U,V,i=i): th=U*TAU; j=(V*259).astype(int); w=ridged(np.stack([np.cos(th)*2.2+i*4,np.sin(th)*2.2,V*2.2],-1),4); r=.074*(np.clip(np.sin(np.pi*np.clip(V,.012,.99))*3,0,1)**.5)*(1+.26*w+.10*np.sin(th*9)); return P[j]+r[...,None]*(np.cos(th)[...,None]*N[j]+np.sin(th)[...,None]*B[j]),{'c':.07+.09*np.clip(w,0,1)}
        paint(sheet(f,140,260,True),m)
@item(span=2.5,back=.8)
def maple():
    key=[(90,1.10),(101,.72),(107,.76),(114,.50),(122,.62),(128,.60),(140,1.02),(147,.80),(153,.86),(163,.42),(171,.56),(176,.52),(186,.80),(196,.56),(203,.56),(222,.40),(244,.52),(258,.34),(268,.16)]
    def R(t):
        d=np.degrees(t)%360; d=np.where(d<90,180-d,np.where(d>270,540-d,d)); a,r=np.array(key).T; return np.interp(d,a,r)
    vein=[90,140,40,186,-6,244,296]
    def f(U,V):
        th=U*TAU; rho=V**.8; r=R(th)*rho; x,y=r*np.cos(th),r*np.sin(th); ve=0
        for a in vein:
            ca,sa=math.cos(math.radians(a)),math.sin(math.radians(a)); al=x*ca+y*sa; ac=np.abs(-x*sa+y*ca); w=.014*(1-al*.7); ve=np.maximum(ve,np.exp(-(ac/np.clip(w,.004,1))**2)*(al>0)); sl=((al*7-ac*7)%1); ve=np.maximum(ve,.55*np.exp(-((sl-.5)/.07)**2)*(al>.05)*(ac<al*.55)*(1-ac*2).clip(0,1))
        n=fbm(np.stack([x*2.5,y*2.5,0*x],-1),4); return np.stack([x,y+.0,.16*n-.10*rho**2*np.cos(th*5-.5)*.6-.018*ve],-1),{'c':np.clip(.36+.08*n+.36*ve,0,1)}
    put(paint(sheet(f,1400,240,True),mat(attr='c',rough=.42,coat=.2,translucent=.45,bump=.12,bscale=26)),T(0,-.04)@E(8,-10,-8)); t=np.linspace(0,1,24); put(paint(tube(np.stack([.10*t*t,-.10-.95*t,.02+0*t],-1),.022+.012*t**4),mat(.5,rough=.4)),T(0,-.04)@E(8,-10,-8))
@item()
def sugarcane():
    def cane(M,L,s):
        def f(U,V): th=U*TAU; y=(V-.5)*L; nd=np.exp(-((y-.12)/.045)**2); gr=-.05*np.exp(-((y-.12+.075)/.022)**2); n=perlin(np.stack([np.cos(th)*9,np.sin(th)*9,y*.8],-1)); return np.stack([(.27+.045*nd+gr*.6+.004*n)*np.cos(th),y,(.27+.045*nd+gr*.6+.004*n)*np.sin(th)],-1),{'c':.40+.10*n-.18*nd+.14*np.exp(-((y-.12+.15)/.05)**2)}
        put(paint(sheet(f,260,300,True),mat(attr='c',rough=.28,coat=.4,sss=.2,sssr=.04)),M@SC(s))
        P=scatter(170,.035,(.27,.27),4,lambda x,y:np.hypot(x,y)<.245)
        for sg in(-1,1):
            def g(U,V): th=U*TAU; q=V*.268; x,z=q*np.cos(th),q*np.sin(th); d,e,_=near(np.stack([x,z],-1),P); dot=np.exp(-(d/.0085)**2); return np.stack([x,sg*(L/2+.004*fbm(np.stack([x*20,z*20,0*x],-1),3)-.006*dot-.02*sstep(.93,1,V)),z],-1),{'c':.80-.40*dot-.4*sstep(.94,.97,V)}
            put(paint(sheet(g,360,120,True),mat(attr='c',rough=.35,sss=.4,sssr=.04,coat=.3)),M@SC(s))
    cane(T(-.36,.06,0)@E(38,0,24),1.5,.98); cane(T(.40,.20,-.25)@E(34,0,-18),1.4,.92); cane(T(.10,-.62,.35)@E(58,0,72),1.1,.86)
