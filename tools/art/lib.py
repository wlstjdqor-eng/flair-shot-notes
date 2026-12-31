import bpy, math, numpy as np
from mathutils import Vector
rng = np.random.default_rng(7)
TAU = 2*np.pi
# ---------- noise ----------
_p = np.random.default_rng(3).permutation(256); _p = np.concatenate([_p]*3)
_g = np.random.default_rng(5).normal(size=(256,3)); _g /= np.linalg.norm(_g,axis=1)[:,None]
def perlin(P):
    P = np.asarray(P,float); i = np.floor(P).astype(int); f = P-i; i &= 255; u = f*f*f*(f*(f*6-15)+10); out = 0
    for dx in (0,1):
        for dy in (0,1):
            for dz in (0,1):
                h = _p[_p[_p[i[...,0]+dx]+i[...,1]+dy]+i[...,2]+dz]
                d = (_g[h]*(f-np.array([dx,dy,dz]))).sum(-1)
                w = (u[...,0] if dx else 1-u[...,0])*(u[...,1] if dy else 1-u[...,1])*(u[...,2] if dz else 1-u[...,2])
                out = out+w*d
    return out*1.6
def fbm(P,o=4,g=.5):
    a,s,t = 1,0,0
    for k in range(o): s += a*perlin(np.asarray(P)*2**k+k*17.3); t += a; a *= g
    return s/t
def ridged(P,o=4):
    a,s,t = 1,0,0
    for k in range(o): s += a*(1-2*np.abs(perlin(np.asarray(P)*2**k+k*9.1))); t += a; a *= .5
    return s/t
def cells(P,pts,k=2):
    from mathutils.kdtree import KDTree
    raise NotImplementedError
def near(P,pts):
    from scipy.spatial import cKDTree
    P=np.asarray(P,float); d,i=cKDTree(pts).query(P.reshape(-1,P.shape[-1]),k=2); sh=P.shape[:-1]; return d[:,0].reshape(sh),d[:,1].reshape(sh),i[:,0].reshape(sh)
def sstep(a,b,x): t = np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def mix(a,b,t): return a*(1-t)+b*t
# ---------- mesh ----------
def mesh(name,V,F,cols=None,smooth=True):
    m = bpy.data.meshes.new(name); V = np.asarray(V,np.float32).reshape(-1,3); F = np.asarray(F,np.int32)
    m.vertices.add(len(V)); m.vertices.foreach_set('co',V.ravel()); k = F.shape[1]
    m.loops.add(F.size); m.loops.foreach_set('vertex_index',F.ravel()); m.polygons.add(len(F)); m.polygons.foreach_set('loop_start',np.arange(0,F.size,k,dtype=np.int32)); m.polygons.foreach_set('loop_total',np.full(len(F),k,np.int32))
    for n,c in (cols or {}).items():
        a = m.attributes.new(n,'FLOAT','POINT'); a.data.foreach_set('value',np.asarray(c,np.float32).ravel())
    m.update(calc_edges=True); m.validate()
    if smooth: m.polygons.foreach_set('use_smooth',np.ones(len(F),bool))
    o = bpy.data.objects.new(name,m); bpy.context.collection.objects.link(o); return o
def quads(nu,nv,wrapu=False,flip=False):
    u = np.arange(nu if wrapu else nu-1); v = np.arange(nv-1); U,Vv = np.meshgrid(u,v,indexing='ij'); U2=(U+1)%nu
    q = np.stack([U*nv+Vv,U2*nv+Vv,U2*nv+Vv+1,U*nv+Vv+1],-1).reshape(-1,4); return q[:,::-1] if flip else q
_ico = {}
def ico(n=6):
    if n not in _ico:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=n,radius=1); o = bpy.context.object; m = o.data
        V = np.empty(len(m.vertices)*3); m.vertices.foreach_get('co',V); F = np.empty(len(m.polygons)*3,int); m.polygons.foreach_get('vertices',F); V=V.reshape(-1,3); V/=np.linalg.norm(V,axis=1)[:,None]
        bpy.data.objects.remove(o); _ico[n]=(V,F.reshape(-1,3))
    return _ico[n]
def blob(f,n=7,name='blob'):
    """f(dir)->verts[, cols]"""
    D,F = ico(n); r = f(D); V,c = r if isinstance(r,tuple) else (r,None); return mesh(name,V,F,c)
def sheet(f,nu=200,nv=200,wrap=False,name='sheet',u=(0,1),v=(0,1)):
    U,V = np.meshgrid(np.linspace(*u,nu,endpoint=not wrap),np.linspace(*v,nv),indexing='ij'); r = f(U,V); P,c = r if isinstance(r,tuple) else (r,None); return mesh(name,P,quads(nu,nv,wrap),c)
def tube(path,rad,n=24,name='tube',cols=None):
    P = np.asarray(path,float); T = np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; rad = np.broadcast_to(rad,len(P))
    a = np.array([0,0,1.]) if abs(T[0][2])<.9 else np.array([1.,0,0]); N=[]; 
    for t in T: a = a-t*(a@t); a/=np.linalg.norm(a); N.append(a.copy())
    N=np.array(N); B=np.cross(T,N); th=np.linspace(0,TAU,n,endpoint=False)
    V = P[None]+rad[None,:,None]*(np.cos(th)[:,None,None]*N[None]+np.sin(th)[:,None,None]*B[None])
    o = mesh(name,V,quads(n,len(P),True)); return o
def place(o,loc=(0,0,0),rot=(0,0,0),s=1):
    o.location=loc; o.rotation_euler=[math.radians(a) for a in rot]; o.scale=(s,)*3 if np.isscalar(s) else s; return o
def copy(o,loc=(0,0,0),rot=(0,0,0),s=1):
    c = o.copy(); c.hide_render=False; bpy.context.collection.objects.link(c); return place(c,loc,rot,s)
# ---------- material ----------
def mat(color=.5,rough=.45,sss=0,sssr=.15,trans=0,ior=1.45,bump=0,bscale=30,attr=None,coat=0,spec=.5,sheen=0,rattr=None,noise=0,nscale=6,emit=None,absorb=0,translucent=0):
    m = bpy.data.materials.new('m'); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links; b=N['Principled BSDF']; I=b.inputs
    def g(v): return (v,v,v,1)
    I['Base Color'].default_value=g(color); I['Roughness'].default_value=rough; I['IOR'].default_value=ior; I['Specular IOR Level'].default_value=spec
    I['Subsurface Weight'].default_value=sss; I['Subsurface Radius'].default_value=(1,1,1); I['Subsurface Scale'].default_value=sssr; I['Transmission Weight'].default_value=trans; I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.08; I['Sheen Weight'].default_value=sheen
    src=None
    if attr: a=N.new('ShaderNodeAttribute'); a.attribute_name=attr; src=a.outputs['Fac']
    if noise:
        t=N.new('ShaderNodeTexCoord'); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=nscale; n.inputs['Detail'].default_value=8; L.new(t.outputs['Object'],n.inputs['Vector'])
        mr=N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=.25; mr.inputs['From Max'].default_value=.75; mr.inputs['To Min'].default_value=1-noise; mr.inputs['To Max'].default_value=1+noise; L.new(n.outputs['Fac'],mr.inputs['Value'])
        mu=N.new('ShaderNodeMath'); mu.operation='MULTIPLY'; L.new(mr.outputs['Result'],mu.inputs[0])
        if src: L.new(src,mu.inputs[1])
        else: mu.inputs[1].default_value=color
        src=mu.outputs[0]
    if src: L.new(src,I['Base Color'])
    if rattr: a=N.new('ShaderNodeAttribute'); a.attribute_name=rattr; L.new(a.outputs['Fac'],I['Roughness'])
    if bump:
        t=N.new('ShaderNodeTexCoord'); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=bscale; n.inputs['Detail'].default_value=6; L.new(t.outputs['Object'],n.inputs['Vector']); B=N.new('ShaderNodeBump'); B.inputs['Strength'].default_value=bump; B.inputs['Distance'].default_value=.02; L.new(n.outputs['Fac'],B.inputs['Height']); L.new(B.outputs['Normal'],I['Normal'])
    out=N['Material Output']
    if absorb:
        v=N.new('ShaderNodeVolumeAbsorption'); v.inputs['Density'].default_value=absorb; v.inputs['Color'].default_value=g(.25); L.new(v.outputs[0],out.inputs['Volume'])
    if translucent:
        tr=N.new('ShaderNodeBsdfTranslucent'); mx=N.new('ShaderNodeMixShader'); mx.inputs[0].default_value=translucent; L.new(b.outputs[0],mx.inputs[1]); L.new(tr.outputs[0],mx.inputs[2]); L.new(mx.outputs[0],out.inputs['Surface'])
        if src: L.new(src,tr.inputs['Color'])
        else: tr.inputs['Color'].default_value=g(color)
    return m
def paint(o,m): o.data.materials.clear(); o.data.materials.append(m); return o
# ---------- stage: camera looks down -Z, +Y is up in the picture ----------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); _ico.clear()
def light(loc,size,power,target=(0,0,0)):
    l=bpy.data.lights.new('a','AREA'); l.shape='DISK'; l.size=size; l.energy=power; o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; bpy.context.collection.objects.link(o); return o
def shoot(path,res=512,spp=64,key=1,rim=1,back=0,fill=.05,span=2.5,threads=1,low=1):
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.samples=spp; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=10; c.transparent_max_bounces=8; c.sample_clamp_indirect=4; c.film_transparent_glass=True; c.film_transparent_roughness=.2
    s.render.threads_mode='FIXED'; s.render.threads=threads
    s.render.film_transparent=True; s.render.resolution_x=s.render.resolution_y=res; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'; s.render.image_settings.color_depth='16'
    s.view_settings.view_transform='Standard'
    w=bpy.data.worlds.new('w'); w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.5,.5,.5,1); w.node_tree.nodes['Background'].inputs[1].default_value=fill; s.world=w
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=span; o=bpy.data.objects.new('c',cam); o.location=(0,0,8); bpy.context.collection.objects.link(o); s.camera=o
    # 왼쪽 위에서 비스듬히 스치는 큰 빛, 오른쪽 뒤와 왼쪽 아래의 가장자리 빛
    light((-3.4,3.0,1.7),1.5,260*key); light((3.7,1.7,-1.3),1.6,260*rim); light((-2.6,-3.4,-1.5),1.4,110*rim); light((1.2,-2.4,3.4),1.6,16*low)
    if back: light((.2,.3,-3.4),2.2,150*back)
    s.render.filepath=path; bpy.ops.render.render(write_still=True)

# ---------- shapes ----------
def outline(pts,sym=False):
    """[(degree, radius)] -> R(theta), smooth and closed"""
    from scipy.interpolate import CubicSpline
    p=dict(pts)
    if sym: p.update({(180-a)%360:r for a,r in pts})
    a=np.array(sorted(p)); r=np.array([p[k] for k in a]); a=np.append(a,a[0]+360); r=np.append(r,r[0]); f=CubicSpline(np.radians(a),r,bc_type='periodic'); return lambda t:f(t%TAU)
def half(R,depth,face,mface,mskin=None,skin=None,nr=420,nt=1200,pw=.75):
    """cut fruit. face(rho,th,x,y) -> height, gray"""
    def f(U,V):
        th=U*TAU; rho=V**pw; r=R(th)*rho; x,y=r*np.cos(th),r*np.sin(th); h,c=face(rho,th,x,y)[:2]; return np.stack([x,y,np.broadcast_to(h,x.shape)],-1),{'c':np.clip(np.broadcast_to(c,x.shape),.01,1)}
    out=[paint(sheet(f,nt,nr,True),mface)]
    if mskin:
        def g(U,V):
            th=U*TAU; ph=V*np.pi/2; r=R(th)*np.cos(ph); P=np.stack([r*np.cos(th),r*np.sin(th),-depth*np.sin(ph)],-1); return skin(P) if skin else P
        out.append(paint(sheet(g,600,160,True),mskin))
    return out
def sphere(n): # even points on a ball
    k=np.arange(n)+.5; z=1-2*k/n; a=k*np.pi*(1+5**.5); r=np.sqrt(1-z*z); return np.stack([r*np.cos(a),z,r*np.sin(a)],-1)
def look_at(n): # rotation (deg) that takes +Z to n
    e=Vector(n).to_track_quat('Z','Y').to_euler(); return [math.degrees(a) for a in e]
def ball(sx=1,sy=None,sz=None,n=4,m=None): 
    o=blob(lambda D:D*[sx,sy or sx,sz or sx],n); return paint(o,m) if m else o
def rbox(sx,sy,sz,p=7,n=6,nz=0,f=1,seed=0): # rounded box
    def g(D):
        r=(np.abs(D)**p).sum(1)**(-1/p); P=D*r[:,None]; k=1+nz*fbm(P*f*3+seed,5); return P*k[:,None]*[sx,sy,sz],{'c':np.clip(.5+.5*fbm(P*3+seed,4),0,1)}
    return blob(g,n)
def petal(L,W,curl=.2,cup=.15,ruf=0,tip=1.0,base=.18,seed=0,nu=60,nv=90,vein=.0,rf=3): # along +Y from the origin
    def g(U,V):
        u=U*2-1; w=W*(base+(1-base)*np.sin(np.pi*np.clip(V,0,1)**.85*.62+.0)**1.1)*np.sqrt(np.clip(1-((V-.60)/.401)**(4 if tip>=1 else 2)*(V>.60),0,1)); n=perlin(np.stack([u*rf+seed,V*rf,0*u+seed*1.7],-1))
        z=curl*V**2+cup*W*(u*u)*(1-.4*V)+ruf*n*V*np.abs(u)**.7; ve=vein*np.abs(np.sin(u*9))**.4*V*(1-V)
        return np.stack([u*w,V*L,z-ve],-1),{'c':np.clip(.80+.08*n-.10*np.exp(-(u/.05)**2)*(1-V),0,1)}
    return sheet(g,nu,nv)
def spin(objs,axis_rot,loc=(0,0,0),s=1): # turn a group together
    from mathutils import Matrix,Euler
    M=Matrix.Translation(loc)@Euler([math.radians(a) for a in axis_rot]).to_matrix().to_4x4()@Matrix.Scale(s,4)
    for o in objs: bpy.context.view_layer.update(); o.matrix_world=M@o.matrix_world
def scatter(n,rmin,box=(1,1),seed=1,inside=None,tries=60000):
    g=np.random.default_rng(seed); P=[]
    for _ in range(tries):
        p=g.uniform(-1,1,2)*box
        if inside is not None and not inside(*p): continue
        if all((p[0]-q[0])**2+(p[1]-q[1])**2>rmin**2 for q in P): P.append(p)
        if len(P)>=n: break
    return np.array(P)

def ghost(*L):
    for o in L: o.hide_render=True
def put(o,M):
    from mathutils import Matrix; o.matrix_world=M; return o
def rand_sphere(n,seed=1):
    g=np.random.default_rng(seed); P=sphere(n)+g.normal(size=(n,3))*(1.1/np.sqrt(n)); return P/np.linalg.norm(P,axis=1)[:,None]

def turn(a,b,c,loc=(0,0,0)): # turn everything that is on the stage
    from mathutils import Matrix,Euler
    bpy.context.view_layer.update(); M=Matrix.Translation(loc)@Euler([math.radians(v) for v in(a,b,c)]).to_matrix().to_4x4()
    for o in bpy.context.scene.objects: o.matrix_world=M@o.matrix_world
