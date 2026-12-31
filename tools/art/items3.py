from lib import *
from items2 import T,E,SC,leaf
I={}
def item(**k): return lambda f:I.setdefault(f.__name__,(f,k)) and f
# ───── 초콜릿 ─────
@item()
def choc():
    m=mat(.12,rough=.26,coat=.35,sss=.05,bump=.04,bscale=9); br=mat(attr='c',rough=.6,color=.14)
    def bar(M,nx,ny,seed):
        a=.36
        for i in range(nx):
            for j in range(ny):
                def f(D): r=(np.abs(D)**9).sum(1)**(-1/9); P=D*r[:,None]; k=1-.13*np.clip(P[:,2],0,1); return np.stack([P[:,0]*k*a*.485,P[:,1]*k*a*.485*1.25,P[:,2]*.085],-1)
                put(paint(blob(f,6),m),M@T((i-(nx-1)/2)*a,(j-(ny-1)/2)*a*1.25,.075))
        def g(D): r=(np.abs(D)**14).sum(1)**(-1/14); P=D*r[:,None]; n=fbm(np.stack([P[:,0]*3+seed,P[:,1]*3,P[:,2]*3],-1),5); ed=sstep(.80,1,P[:,0])+sstep(.80,1,-P[:,1]); return np.stack([P[:,0]*nx*a/2*(1.0)+.09*n*ed,P[:,1]*ny*a*1.25/2+.09*n*ed,P[:,2]*.075],-1),{'c':.12+.10*np.clip(n,0,1)*np.clip(ed,0,1)}
        put(paint(blob(g,7),br),M)
    bar(T(-.22,.30,0)@E(-14,16,18),3,2,1); bar(T(.30,-.20,.38)@E(12,-18,-24),2,2,4); bar(T(-.42,-.62,.3)@E(-18,24,40),1,2,9)
    g=np.random.default_rng(4)
    for i in range(16): a=g.uniform(0,TAU); r=g.uniform(.80,1.12); place(paint(rbox(1,.8,.6,3,4,.30,1.4,i),br),(r*np.cos(a),r*np.sin(a),-.1),tuple(g.uniform(0,90,3)),g.uniform(.018,.048))
CP=[(0,.46),(30,.50),(55,.66),(75,.94),(90,1.10),(105,.94),(125,.66),(150,.50),(180,.46),(210,.50),(235,.66),(255,.90),(270,1.02),(285,.90),(305,.66),(330,.50)]
def ribs(P): # 카카오 겉껍질의 골
    th=np.arctan2(P[...,2],P[...,0]); y=P[...,1]; return .055*np.abs(np.sin(th*5))**.6*(1-.5*np.abs(y))+.030*fbm(np.stack([np.cos(th)*4,np.sin(th)*4,y*4],-1),4)
@item(span=2.55)
def cacao():
    R0=outline(CP); R=lambda t:R0(t)*(1+.012*np.sin(t*9))
    def face(rho,th,x,y): fl=fbm(np.stack([x*8,y*8,0*x],-1),4); fi=ridged(np.stack([np.cos(th)*14,np.sin(th)*14,rho*2],-1),3); inn=1-sstep(.68,.74,rho+.03*fl); c=mix(.60+.10*fl+.10*fi,.34,inn); c=mix(c,.17,sstep(.92,.97,rho)); return -.16*inn*np.sqrt(np.clip(1-(rho/.74)**2,0,1))+.012*fl+.010*fi-.05*sstep(.92,1,rho),c
    half(R,.52,face,mat(attr='c',rough=.42,sss=.3,sssr=.05,coat=.15),mat(.20,rough=.45,bump=.4,noise=.4),lambda P:P*(1+ribs(P))[...,None]); w=mat(attr='c',rough=.24,sss=.55,sssr=.08,coat=.6)
    k=0
    for col,(x0,n,off) in enumerate([(-.165,6,0),(.165,6,.09)]):
        for j in range(n):
            y=-.56+j*.225+off; s=1-.42*abs(y)**2.2; x=x0*(1-.35*abs(y)**1.6)
            def f(D,k=k): n=fbm(D*1.7+k*5,4); return D*(1+.10*n)[:,None]*[1.18,.72,.7],{'c':.74+.16*n}
            place(paint(blob(f,6),w),(x,y,-.02),(0,0,(18 if col else -18)+k*7%12),.165*s); k+=1
    turn(0,0,-32)
@item(span=2.55)
def cacao_pod():
    def f(D):
        x,y,z=D.T; w=.50*(1-.20*y)*(1-.10*np.clip(-y,0,1)); th=np.arctan2(z,x); rb=np.abs(np.sin(th*5+.12*np.sin(y*5)))**.55; n=fbm(np.stack([np.cos(th)*3.4,np.sin(th)*3.4,y*4.4],-1),4); wt=np.clip(perlin(np.stack([np.cos(th)*7,np.sin(th)*7,y*8],-1)),0,1); r=1+(.15*rb-.10)*(1-np.abs(y)**4)+.035*n+.06*wt*rb; tip=.16*np.exp(-((1+y)/.10)); return np.stack([x*w*r,y*1.02-tip,z*w*r],-1),{'c':.17+.14*rb+.10*n}
    paint(blob(f,8),mat(attr='c',rough=.36,coat=.3,sss=.1,bump=.25,bscale=35)); t=np.linspace(0,1,20); paint(tube(np.stack([0*t,.98+.20*t,.04*t],-1),.055+.02*t**3),mat(.25,rough=.7,bump=.6)); turn(6,20,38)
@item()
def nibs(): # 볶은 카카오콩과 깨진 조각
    m=mat(attr='c',rough=.42,coat=.25,bump=.35,bscale=18); g=np.random.default_rng(5); L=[]
    for i in range(3):
        def f(D,i=i): x,y,z=D.T; n=fbm(D*2+i*7,4); r=ridged(np.stack([x*2.6+i,y*1.1,z*2.6],-1),4); return np.stack([x*.60*(1-.12*y),y*1.0,z*.42],-1)*(1+.05*n+.035*r)[:,None],{'c':.13+.10*np.clip(r,0,1)+.05*n}
        L.append(paint(blob(f,7),m))
    ghost(*L)
    for i,(x,y,r,s) in enumerate([(-.46,.40,24,.52),(.36,.52,-52,.50),(-.30,-.46,96,.50),(.54,-.26,-12,.54),(.04,.02,60,.50)]): copy(L[i%3],(x,y,.12*(i%2)),(g.uniform(-15,15),g.uniform(-25,25),r),s)
    for i in range(26): a=g.uniform(0,TAU); r=g.uniform(.72,1.10); place(paint(rbox(1,.7,.45,2.6,4,.40,1.3,i*3),mat(.10+.07*(i%3),rough=.5)),(r*np.cos(a),r*np.sin(a),-.12),tuple(g.uniform(0,180,3)),g.uniform(.03,.075))
# ───── 견과 ─────
@item()
def almond():
    def f(D):
        x,y,z=D.T; w=.58*(1-.46*np.clip(y,0,1)**1.4)*(1-.05*y); th=np.arctan2(z,x); g=ridged(np.stack([np.cos(th)*6,np.sin(th)*6,y*.9],-1),4); pore=np.clip(perlin(np.stack([x*17,y*8,z*17],-1))-.28,0,1); P=np.stack([x*w,y*1.02+.03*np.exp(-((1-y)/.03)),z*w*.62],-1)*(1+.024*g-.06*pore)[:,None]; return P,{'c':np.clip(.24+.13*g-.5*pore+.05*fbm(D*3),.03,1)}
    o=paint(blob(f,8),mat(attr='c',rough=.5,bump=.3,bscale=60,sss=.1,sssr=.04)); place(o,(-.36,.22,0),(10,18,26),.80); copy(o,(.44,-.10,.1),(-6,-20,-14),.72); copy(o,(-.08,-.70,.14),(8,14,96),.58)
@item()
def hazelnut():
    P=sphere(1)
    def f(D):
        x,y,z=D.T; th=np.arctan2(z,x); st=ridged(np.stack([np.cos(th)*6,np.sin(th)*6,y*.8],-1),4); base=sstep(-.52,-.62,y); r=1+.05*np.exp(-((1-y)/.06))*1.6-.05*base+.012*st; n=fbm(np.stack([x*9,y*9,z*9],-1),4); return D*(r+.03*n*base)[:,None]*[.96,1,.96],{'c':mix(.24+.12*st+.08*np.exp(-((y+.5)/.05)**2),.50+.14*n,base)}
    o=paint(blob(f,7),mat(attr='c',rough=.32,coat=.35,bump=.1,bscale=50)); place(o,(-.42,.36,0),(24,0,28),.58); copy(o,(.52,.12,-.05),(-46,18,-70),.52)
    def k(D): n=ridged(D*2.2,4); return D*(1+.045*n)[:,None]*[1,.94,1],{'c':.44+.22*n}
    place(paint(blob(k,7),mat(attr='c',rough=.5,sss=.25,sssr=.05,bump=.2)),(-.04,-.58,.05),(0,0,20),.46)
@item()
def peanut():
    def f(D):
        x,y,z=D.T; w=.44*(1+.20*np.cos(y*2*np.pi*.96)*-1*.55+.10*y)*np.clip(1.35-.35*y*y,0,2); w=.40+.0*y; pin=.80+.20*np.cos((y-.0)*np.pi*2)*-1; th=np.arctan2(z,x); a=np.abs(np.sin(th*7))**.5; b=np.abs(np.sin(y*17+.8*np.sin(th*7+1)))**.5; net=1-a*b; s=(.52-.15*np.exp(-((y+.05)/.26)**2)); return np.stack([x*s*(1+.055*net),y*1.05,z*s*(1+.055*net)],-1)*(1+.02*fbm(D*3,3))[:,None],{'c':.36+.20*net+.06*fbm(D*4,4)}
    o=paint(blob(f,8),mat(attr='c',rough=.7,bump=.4,bscale=35)); place(o,(-.30,.16,0),(6,10,30),.92); 
    def k(D): x,y,z=D.T; return D*[.62,.92,.60]*(1+.03*fbm(D*3,4))[:,None],{'c':.22+.10*ridged(D*[4,1.2,4],4)}
    q=paint(blob(k,6),mat(attr='c',rough=.5,bump=.2)); place(q,(.52,.22,.0),(0,0,-24),.36); copy(q,(.36,-.52,.1),(0,20,64),.36)
@item(spp=80)
def walnut(): # 반으로 쪼갠 호두
    R=outline([(0,.88),(45,.90),(80,.98),(90,1.04),(100,.98),(135,.90),(180,.88),(225,.90),(270,.92),(315,.90)])
    def face(rho,th,x,y):
        rim=sstep(.84,.89,rho+.012*fbm(np.stack([x*6,y*6,0*x],-1),3)); X=np.abs(x); q=np.stack([X*2.6+.45*perlin(np.stack([x*3,y*3,0*x],-1)),y*2.3+.35*perlin(np.stack([x*2.6,y*2.6,0*x+9],-1)),.22*np.sign(x)],-1); n=perlin(q*1.25+5); fold=(1-np.clip(np.abs(n)*2.6,0,1))**1.3; lob=.22*np.sqrt(np.clip(1-(rho/.84)**2,0,1)); mid=np.exp(-(x/.045)**2)*(1-.0*y); h=lob+.05-.20*fold**1.5-.20*mid+.012*fbm(np.stack([x*12,y*12,0*x],-1),3); gap=sstep(.78,.83,rho)*(1-rim); h=mix(h-.22*gap,.10,rim); c=mix(.52-.22*fold-.16*mid+.07*fbm(np.stack([x*7,y*7,0*x],-1),4)-.3*gap,.42,rim); return h-.05*sstep(.965,1,rho),c
    half(R,.72,face,mat(attr='c',rough=.45,sss=.25,sssr=.05,coat=.15,bump=.2,bscale=40),mat(.28,rough=.6,bump=.7,bscale=6,noise=.4),nr=520,nt=1500)
@item()
def macadamia():
    def sh(U,V): th=U*TAU; ph=np.pi*(.40+.03*np.sin(th*3)+.02*np.sin(th*7+1))+V*np.pi*(.60-.03*np.sin(th*3)-.02*np.sin(th*7+1)); r=1.0+.006*fbm(np.stack([np.cos(th)*5,np.sin(th)*5,V*5],-1),3); return np.stack([r*np.sin(ph)*np.cos(th),r*np.sin(ph)*np.sin(th),r*np.cos(ph)],-1)
    def inn(U,V): return sh(U,V)*.86+np.array([0,0,.02])
    def lip(U,V): return sh(U,0*V)*(1-V)[...,None]+inn(U,0*V)*V[...,None]
    M=T(-.30,.24)@E(16,14,0)@SC(.72); m=mat(.16,rough=.22,coat=.5,noise=.3,nscale=5)
    put(paint(sheet(sh,300,120,True),m),M); put(paint(sheet(inn,300,120,True),mat(.60,rough=.5)),M); put(paint(sheet(lip,300,8,True),mat(.45,rough=.6,bump=.4)),M)
    k=mat(.78,rough=.32,sss=.45,sssr=.10,coat=.25,noise=.10,nscale=3); f=lambda D:D*(1+.012*fbm(D*3,4))[:,None]*[1,.95,1]; put(paint(blob(f,6),k),M@SC(.80)); place(paint(blob(f,6),k),(.56,-.46,.05),(0,0,0),.46); place(paint(blob(lambda D:D*(1+.008*fbm(D*4,3)-.05*np.exp(-((1-D[:,1])/.02)))[:,None],6),m),(-.34,-.72,-.1),(30,0,30),.36)
@item()
def pecan():
    def f(D):
        x,y,z=D.T; w=.50*(1-.10*y*y); a=np.abs(x); up=z>0; gr=np.exp(-((a-.36+.05*np.sin(y*9))/.10)**2)*(np.abs(y)<.86)*(1-np.abs(y)**6); mid=np.exp(-(x/.075)**2)*(1-.4*np.abs(y)); n=ridged(np.stack([a*3.6,y*3.2,z*2],-1),4); r=1+.045*n; P=np.stack([x*w*r,y*1.0,z*.40*r*np.where(up,1,.5)],-1); P[:,2]-=up*(.17*gr+.15*mid)*np.clip(z,0,1)**.5; return P,{'c':np.clip(.26+.16*n-.12*gr-.10*mid,.03,1)}
    o=paint(blob(f,8),mat(attr='c',rough=.38,coat=.25,bump=.25,bscale=30)); place(o,(-.38,.20,0),(8,10,22),.84); copy(o,(.46,-.16,.08),(-8,-14,-20),.80)
# ───── 향신료 ─────
@item()
def cinnamon():
    m=mat(attr='c',rough=.6,bump=.45,bscale=22,color=.4)
    def stick(M,L,s,seed):
        def f(U,V):
            y=(V-.5)*L; q=(U-.5)*2; tt=np.abs(q); sg=np.sign(q+1e-9); ph=tt*TAU*1.45; r=.235-.050*ph/TAU*2.0+.0; cx=sg*.205; a=np.pi/2-ph*sg*-1 if False else (np.pi/2+sg*-1*ph); x=cx+r*np.cos(a)*1.0; z=.0+r*np.sin(a)-.235; n=fbm(np.stack([U*9+seed,V*3,0*U],-1),4); w=.010*n; return np.stack([x+w,y+.03*fbm(np.stack([U*14+seed,0*U,0*U+(V>.5)],-1),4)*(np.abs(V-.5)>.49),z+w],-1),{'c':.28+.16*n+.07*np.sin(U*160+n*6)}
        o=paint(sheet(f,420,200),m); md=o.modifiers.new('s','SOLIDIFY'); md.thickness=.026; put(o,M@SC(s))
    stick(T(-.30,.10,0)@E(34,0,20),2.0,.98,1); stick(T(.34,.16,-.25)@E(30,0,-14),1.9,.92,5); stick(T(.10,-.52,.42)@E(46,0,66),1.5,.86,9)
@item()
def clove():
    m=mat(attr='c',rough=.55,coat=.12,bump=.45,bscale=28,color=.2)
    def one(M):
        def st(U,V): th=U*TAU; r=.085+.075*V**2.2+.012*np.cos(4*th)*V; n=fbm(np.stack([np.cos(th)*3,np.sin(th)*3,V*4],-1),4); return np.stack([(r+.012*n)*np.cos(th),-1.0+1.25*V,(r+.012*n)*np.sin(th)],-1),{'c':.15+.10*n}
        put(paint(sheet(st,120,120,True),m),M)
        for k in range(4):
            def pe(U,V,k=k): u=U*2-1; w=.135*(1-V)**.75; return np.stack([u*w,V*.34,.10*V**2*-1+.05*u*u],-1),{'c':.15+.08*fbm(np.stack([u*3+k,V*3,0*u],-1),3)}
            o=paint(sheet(pe,30,30),m); o.modifiers.new('s','SOLIDIFY').thickness=.05; put(o,M@T(0,.20,0)@E(0,k*90+20,0)@T(0,0,.09)@E(58,0,0))
        put(paint(blob(lambda D:(D*(1+.05*np.abs(np.sin(2*np.arctan2(D[:,2],D[:,0])))+.03*fbm(D*3,3))[:,None],{'c':.30+.12*fbm(D*3,4)}),6),m),M@T(0,.40,0)@SC(.185))
    one(T(-.46,.18)@E(8,0,14)@SC(.80)); one(T(.12,.02,.1)@E(-10,20,-12)@SC(.86)); one(T(.66,-.02,-.05)@E(12,40,-40)@SC(.74)); one(T(-.10,-.72,.12)@E(0,10,104)@SC(.62))
@item()
def pepper():
    g=np.random.default_rng(3); L=[]
    for i in range(6):
        P=rand_sphere(46,i+3)
        def f(D,i=i,P=P): w=D+.16*np.stack([fbm(D*2+j*7+i,3) for j in range(3)],-1); d,e,_=near(w,P); r=np.exp(-((e-d)/.09)**2); return D*(1+.12*r+.03*fbm(D*2+i,3))[:,None],{'c':.07+.22*r}
        L.append(paint(blob(f,7),mat(attr='c',rough=.5,coat=.15,bump=.3,bscale=20)))
    ghost(*L)
    for i,(x,y) in enumerate(scatter(17,.40,(.86,.86),11,lambda x,y:np.hypot(x,y)<.82)): copy(L[i%6],(x,y,.22*(1-np.hypot(x,y))),tuple(g.uniform(0,360,3)),g.uniform(.185,.235))
@item(span=2.6)
def ginger():
    g=np.random.default_rng(4); mb=bpy.data.metaballs.new('mb'); mb.resolution=.045; mb.render_resolution=.045; mb.threshold=.45; o=bpy.data.objects.new('mb',mb); bpy.context.collection.objects.link(o)
    def limb(a,b,r0,r1,n=7):
        for k in np.linspace(0,1,n): e=mb.elements.new(); p=np.array(a)*(1-k)+np.array(b)*k; e.co=p; e.radius=(r0*(1-k)+r1*k)*(1+.10*math.sin(k*9))*1.42
    limb((-.92,-.30,0),(.80,.06,0),.30,.30,11); limb((-.35,-.16,0),(-.52,.62,.05),.26,.20); limb((.25,0,0),(.42,.80,-.05),.26,.17); limb((.05,-.1,.1),(.22,-.72,.1),.24,.19); limb((.42,.72,-.05),(.80,.86,0),.15,.12,4); limb((-.70,-.28,0),(-.86,-.80,.05),.22,.17,5)
    bpy.context.view_layer.update(); d=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(d)); bpy.data.objects.remove(o); q=bpy.data.objects.new('g',me); bpy.context.collection.objects.link(q); s=q.modifiers.new('s','SUBSURF'); s.levels=2; s.render_levels=2; q.select_set(True); d=bpy.context.evaluated_depsgraph_get(); m2=bpy.data.meshes.new_from_object(q.evaluated_get(d)); bpy.data.objects.remove(q); V=np.empty(len(m2.vertices)*3); m2.vertices.foreach_get('co',V); V=V.reshape(-1,3); Nn=np.empty(len(m2.vertices)*3); m2.vertices.foreach_get('normal',Nn); Nn=Nn.reshape(-1,3)
    ring=np.sin((V[:,0]*.9+V[:,1]*.55)*34+3*fbm(V*2,3)); n=fbm(V*5,4); h=.012*np.clip(ring,.4,1)+.018*n; V=V+Nn*h[:,None]; m2.vertices.foreach_set('co',V.ravel()); a=m2.attributes.new('c','FLOAT','POINT'); a.data.foreach_set('value',np.clip(.46+.14*n-.10*np.clip(ring,.5,1),0,1).astype(np.float32)); m2.polygons.foreach_set('use_smooth',np.ones(len(m2.polygons),bool)); q=bpy.data.objects.new('g',m2); bpy.context.collection.objects.link(q); paint(q,mat(attr='c',rough=.45,coat=.12,bump=.3,bscale=30,sss=.15,sssr=.04))
# ───── 고소함 ─────
@item(span=2.7)
def barley():
    m=mat(attr='c',rough=.5,sss=.15,sssr=.03,coat=.15); aw=mat(.62,rough=.45); st=mat(.5,rough=.5)
    def ear(M,n,s):
        t=np.linspace(0,1,60); C=lambda t:np.stack([.16*t*t,-1.45+2.2*t,0*t],-1); put(paint(tube(C(t),.022),st),M)
        k0=blob(lambda D:(np.stack([D[:,0]*.088*(1-.25*D[:,1]),D[:,1]*.185,D[:,2]*.070],-1)*(1+.07*np.abs(np.sin(np.arctan2(D[:,2],D[:,0])*4)))[:,None],{'c':.46+.16*fbm(D*[4,1,4],3)-.12*np.abs(np.sin(np.arctan2(D[:,2],D[:,0])*4))}),5); paint(k0,m); ghost(k0)
        for i in range(n):
            q=.44+.56*i/n; c=C(np.array([q]))[0]; 
            for sd in(-1,0,1):
                if sd==0 and i%2: continue
                a=18*sd-(i/n)*8; B=M@T(*(c+np.array([sd*.085,.02*abs(sd),.05*(1-abs(sd))])))@E(0,0,-a*1.15); copy(k0).matrix_world=B; u=np.linspace(0,1,24); L=.80-.35*(i/n); put(paint(tube(np.stack([.10*sd*u*u,.16+L*u,.04*u],-1),.0085*(1-u)+.002,6),aw),B)
    ear(T(-.22,-.12)@E(0,0,14),15,1); ear(T(.30,-.20,-.2)@E(0,0,-16),14,.94)
@item()
def toast():
    R=outline([(0,.80),(20,.86),(40,1.02),(55,1.0),(75,.92),(90,.90),(105,.92),(125,1.0),(140,1.02),(160,.86),(180,.80),(200,.83),(222,1.06),(228,1.06),(250,.90),(270,.85),(290,.90),(312,1.06),(318,1.06),(340,.83)]); P=[scatter(n,d,(1.1,1.1),s) for n,d,s in[(190,.090,2),(1300,.034,4)]]
    def face(rho,th,x,y):
        h=0; c=.56
        for Q,rr,am in((P[0],.040,.055),(P[1],.017,.026)):
            w=np.stack([x+.02*perlin(np.stack([x*9,y*9,0*x],-1)),y+.02*perlin(np.stack([x*9,y*9,0*x+4],-1))],-1); d,_,ix=near(w,Q); r=rr*(.55+.75*((ix*61)%53)/53); p=np.sqrt(np.clip(1-(d/r)**2,0,1)); h=h-am*p; c=c-.18*p
        n=fbm(np.stack([x*4,y*4,0*x],-1),4); cr=sstep(.925,.955,rho); c=mix(c-.16*np.clip(n+.1,0,1)+.05*n,.20,cr); return mix(h+.02*n,.03,cr)-.05*sstep(.965,1,rho),c
    half(R,.22,face,mat(attr='c',rough=.75,sss=.2,sssr=.03,bump=.4,bscale=50),mat(.20,rough=.6,bump=.4,bscale=20),nr=560,nt=1500)
@item()
def biscuit():
    n=26; H=np.array([[(i)*.26,(j)*.26] for i in range(-2,3) for j in range(-2,3) if i*i+j*j<7]); g=np.random.default_rng(2)
    def cake(M,s):
        def face(rho,th,x,y): d,_,_=near(np.stack([x,y],-1),H); hole=1-sstep(.022,.036,d); f=fbm(np.stack([x*11,y*11,0*x],-1),5); f2=fbm(np.stack([x*2.4,y*2.4,0*x],-1),3); ring=np.exp(-((rho-.84)/.012)**2); return -.12*hole+.012*f+.02*f2-.03*ring-.06*sstep(.93,1,rho),.50+.10*f+.12*f2-.35*hole-.10*ring-.12*sstep(.86,1,rho)
        for o in half(lambda t:1.0*(1+.028*np.cos(t*n)),.16,face,mat(attr='c',rough=.7,bump=.4,bscale=45,sss=.1,sssr=.03),mat(.34,rough=.7,bump=.4)): put(o,M@SC(s))
    cake(T(-.16,.16,0)@E(-10,14,0),.82); cake(T(.38,-.38,.32)@E(14,-16,20),.66)
    for i in range(22): a=g.uniform(0,TAU); r=g.uniform(.88,1.12); place(paint(rbox(1,.8,.7,3,3,.3,1.4,i),mat(.45,rough=.8)),(r*np.cos(a),r*np.sin(a)*.95,-.1),tuple(g.uniform(0,90,3)),g.uniform(.012,.034))
# ───── 발효 ─────
def lathe(prof,n=220,m=None,k=200):
    from scipy.interpolate import PchipInterpolator
    p=np.array(prof,float); s=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(p,axis=0).T))]); s/=s[-1]; fr,fy=PchipInterpolator(s,p[:,0]),PchipInterpolator(s,p[:,1]); o=sheet(lambda U,V:np.stack([fr(V)*np.cos(U*TAU),fy(V),fr(V)*np.sin(U*TAU)],-1),n,k,True); return paint(o,m) if m else o
GL=dict(rough=.0,trans=1,ior=1.45,spec=.5)
@item(span=2.6,key=.6,rim=1.5,fill=.03,spp=160,back=.35)
def wine():
    lathe([(0,-1.13),(.42,-1.13),(.46,-1.115),(.42,-1.095),(.12,-1.05),(.045,-.96),(.040,-.70),(.045,-.42),(.10,-.32),(.36,-.20),(.52,.08),(.53,.36),(.47,.72),(.40,1.02),(.392,1.03),(.384,1.02),(.452,.72),(.512,.36),(.502,.09),(.345,-.175),(.09,-.285),(0,-.30)],m=mat(1,**GL))
    lathe([(0,-.292),(.088,-.277),(.340,-.168),(.497,.095),(.507,.30),(.505,.335),(.480,.325),(0,.322)],m=mat(.10,rough=.02,trans=.35,ior=1.34,coat=1)); turn(16,0,-8)
@item()
def barrel(): # 오크통
    pl=np.array([-1.2,-.74,-.45,-.14,.17,.49,.77,1.2]); n=26
    def face(rho,th,x,y):
        k=np.clip(np.searchsorted(pl,x)-1,0,6); e=np.minimum(np.abs(x-pl[k]),np.abs(pl[k+1]-x)); q=np.stack([x*9+k*7.3,y*1.1+k*3.1,0*x],-1); gr=ridged(q,5); fine=fbm(np.stack([x*46,y*3.2+k,0*x],-1),3); lid=1-sstep(.775,.785,rho); gap=(1-sstep(.004,.012,e))*lid
        st=((th/TAU*n)%1); sg=(1-sstep(.02,.05,np.minimum(st,1-st)))*(1-lid)*(rho<.955); hoop=sstep(.945,.955,rho); tone=((k*37)%11)/11
        c=mix(.30+.16*gr+.06*fine+.10*tone-.26*gap,.26+.12*fbm(np.stack([np.cos(th)*20,np.sin(th)*20,rho*3],-1),3)-.18*sg,1-lid); c=mix(c,.34,hoop); h=lid*(-.13+.008*gr+.004*fine-.03*gap)+(1-lid)*(.03-.03*sg)+.02*hoop-.05*sstep(.985,1,rho); return h,c
    half(lambda t:1+0*t,.35,face,mat(attr='c',rough=.5,coat=.12,bump=.15,bscale=40),mat(.24,rough=.35,coat=.4),nr=560,nt=1500); place(paint(blob(lambda D:D*[1,1,.5],5),mat(.10,rough=.5)),(.02,-.46,-.12),s=.062); turn(-10,14,6)
def splash(m): # 왕관처럼 튀어 오르는 방울
    g=np.random.default_rng(3)
    def crown(U,V):
        th=U*TAU; k=np.abs(np.cos(th*5.5+.4*np.sin(th*2)))**2.2; hgt=(.28+.42*k*(1+.25*np.sin(th*2+1))); r=.46+.28*V**1.5*(1+.10*k)+.0; y=-.42+hgt*np.sin(V*np.pi/2)**.9; return np.stack([r*np.cos(th),y,r*np.sin(th)],-1)
    o=paint(sheet(crown,520,90,True),m); o.modifiers.new('s','SOLIDIFY').thickness=.055
    def pool(U,V): th=U*TAU; r=V*(1.02+.05*np.sin(th*3)+.03*np.sin(th*7)); y=-.44+.05*np.exp(-((V-.50)/.10)**2)+.02*np.cos(V*30)*np.exp(-((V-.72)/.14)**2)-.06*sstep(.94,1,V); return np.stack([r*np.cos(th),y,r*np.sin(th)],-1)
    paint(sheet(pool,360,220,True),m)
    for i in range(11):
        a=(i+.0)/11*TAU+.25; r=.80+g.uniform(-.05,.10); y=.28+g.uniform(-.05,.42); s=g.uniform(.035,.080); place(paint(blob(lambda D:D*[1,1.12,1],5),m),(r*np.cos(a),y,r*np.sin(a)),s=s)
    t=np.linspace(0,1,40); paint(tube(np.stack([0*t,-.42+.92*t,0*t],-1),.17*(1-t)**1.6+.035,40),m); place(paint(ball(1,1.1,1,5),m),(0,.62,0),s=.115); turn(26,0,0,(0,.02,0))
@item(key=.8,rim=1.1)
def yogurt(): splash(mat(.86,rough=.16,sss=.5,sssr=.08,coat=.6)) # 우유
@item(key=.9,rim=1.2)
def balsamic(): splash(mat(.02,rough=.03,coat=1,spec=.8))
# ───── 커피콩 ─────
@item()
def bean():
    m=mat(attr='c',rough=.34,coat=.35,bump=.22,bscale=26,color=.15)
    def f(D):
        x,y,z=D.T; up=np.clip(z,0,1); cx=.09*np.sin(y*2.6)*(1-.2*y*y); gr=np.exp(-((x-cx)/.055)**2)*sstep(1.0,.86,np.abs(y)); lip=np.exp(-((np.abs(x-cx)-.13)/.07)**2)*sstep(1.0,.80,np.abs(y)); n=fbm(D*[3,1.4,3],4); r=1+.018*n; zz=np.where(z>0,z*.34,z*.62); P=np.stack([x*.74*r,y*1.02*r,zz],-1); P[:,2]+=(z>0)*(-.26*gr+.05*lip)*up**.35; return P,{'c':np.clip(.15+.07*n+.10*lip*(z>0)-.10*gr*(z>0),.02,1)}
    o=paint(blob(f,8),m); place(o,(-.42,.34,0),(-12,-14,24),.62); copy(o,(.48,.26,-.02),(10,16,-34),.58); copy(o,(.00,-.52,.05),(-8,190,72),.58)
