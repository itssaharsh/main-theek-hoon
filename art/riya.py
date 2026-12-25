# Makes riya.glb out of Blender Studio's Rain (CC BY 4.0): arms down, kurta, braid, jhumkas, small skeleton, faces and body poses.
# blender -b -Y rain_v3.2.blend --python riya.py -- out.glb [picture-folder]
import bpy, sys, os, math, re
import numpy as np
from mathutils import Vector, Matrix, Quaternion
args=sys.argv[sys.argv.index('--')+1:]; OUT=args[0]; PIC=args[1] if len(args)>1 else None
s=bpy.context.scene; s.render.use_simplify=False
rig=bpy.data.objects['RIG-rain']; pb=rig.pose.bones; up=lambda: bpy.context.view_layer.update()
rng=np.random.default_rng(4)

# ---- faces (x back, y up, z out; last number turns, degrees). The jaw belongs to talking, not to a mood.
F={
 'sweet':{'ACT-Lips_Corner':(0,.015,.013,0),'MSTR-Eyebrow':(-.003,.010,0,0),'ACT-Eyelid_Lower':(0,.006,0,0),'ACT-Cheek_Inner':(0,.005,0,0)},
 'laugh':{'ACT-Lips_Corner':(0,.026,.020,0),'MSTR-Eyebrow':(0,.014,0,0),'ACT-Eyelid_Lower':(0,.014,0,0),'ACT-Eyelid_Upper':(0,-.012,0,0),'ACT-Cheek_Inner':(0,.012,0,0),'MSTR-Jaw':(0,0,0,8)},
 'ice':{'ACT-Lips_Corner':(0,-.004,-.003,0),'ACT-Eyelid_Upper':(0,-.012,0,0),'ACT-Eyelid_Lower':(0,.005,0,0),'MSTR-Eyebrow':(0,-.003,0,0)},
 'doubt':{'ACT-Lips_Corner':((0,.010,.010,0),(0,-.006,-.004,0)),'MSTR-Eyebrow':((0,.026,0,0),(-.004,-.010,0,0)),'ACT-Eyelid_Upper':((0,.002,0,0),(0,-.010,0,0)),'ACT-Eyelid_Lower':(0,.006,0,0)},
 'angry':{'MSTR-Eyebrow':(-.012,-.020,0,0),'ACT-Sneer':(0,.012,0,0),'ACT-Lips_Corner':(0,-.012,.010,0),'ACT-Eyelid_Upper':(0,.006,0,0),'ACT-Eyelid_Lower':(0,.006,0,0)},
 'hurt':{'ACT-Lips_Corner':(0,-.017,0,0),'MSTR-Eyebrow':(-.011,.015,0,0),'ACT-Eyelid_Upper':(0,-.006,0,0),'ACT-Eyelid_Lower':(0,.004,0,0)},
 'wide':{'MSTR-Eyebrow':(0,.028,0,0),'ACT-Eyelid_Upper':(0,.012,0,0),'ACT-Eyelid_Lower':(0,-.006,0,0)},
 'open':{'MSTR-Jaw':(0,0,0,16)},
 'ee':{'ACT-Lips_Corner':(0,.004,.014,0),'MSTR-Jaw':(0,0,0,5)},
 'oo':{'ACT-Lips_Corner':(0,0,-.018,0),'MSTR-Jaw':(0,0,0,6)},
 'blink':{'ACT-Eyelid_Upper':(0,-.034,0,0),'ACT-Eyelid_Lower':(0,.006,0,0)},
}
KEYS={k for f in F.values() for k in f}
def face(f):
    for p in pb:
        if p.name.split('.')[0] in KEYS: p.location=(0,0,0); p.rotation_mode='XYZ'; p.rotation_euler=(0,0,0)
    for n,v in f.items():
        if n in pb: pb[n].rotation_euler=(math.radians(v[3]),0,0); continue
        a,b=v if isinstance(v[0],tuple) else (v,v); L=pb[n+'.L']; R=pb[n+'.R']; L.location=a[:3]
        lm=L.bone.matrix_local.to_3x3(); rm=R.bone.matrix_local.to_3x3()
        R.location=[b[i]*(1 if Vector((-lm.col[i].x,lm.col[i].y,lm.col[i].z)).dot(rm.col[i])>0 else -1) for i in range(3)]
    up()

# ---- a small skeleton; it is posed here by plain matrices, the big rig only gives the faces and the places of the bones
BONES=[('root',None,None),('hips','root','DEF-Pelvis'),('spine1','hips','DEF-Spine1'),('spine2','spine1','DEF-Spine2'),('chest','spine2','DEF-Spine3'),('neck','chest','DEF-Neck'),('head','neck','DEF-Head'),('eye.L','head','DEF-Eye.L'),('eye.R','head','DEF-Eye.R')]
for sd in 'LR':
    BONES+=[('clav.'+sd,'chest','DEF-Clavicle.'+sd),('arm1.'+sd,'clav.'+sd,'DEF-Upperarm1.'+sd),('arm2.'+sd,'arm1.'+sd,'DEF-Upperarm2.'+sd),('fore1.'+sd,'arm2.'+sd,'DEF-Forearm1.'+sd),('fore2.'+sd,'fore1.'+sd,'DEF-Forearm2.'+sd),('hand.'+sd,'fore2.'+sd,'DEF-Hand.'+sd)]
    for fi in ('Index','Middle','Ring','Pinky','Thumb'): BONES+=[('%s%d.%s'%(fi.lower(),i,sd),('%s%d.%s'%(fi.lower(),i-1,sd) if i>1 else 'hand.'+sd),'DEF-%s%d.%s'%(fi,i+(fi!='Thumb'),sd)) for i in (1,2,3)]
T0={n:(pb[src].matrix.copy() if src else Matrix()) for n,_,src in BONES}; PAR={n:p for n,p,_ in BONES}
R=lambda ax,deg: Matrix.Rotation(math.radians(deg),3,ax)
def figure(chest=0,lean=0,neck=0,tilt=0,shrug=0,L=None,R_=None,arm1=None): # degrees; forward is plus
    D={} # turn of each bone against the first pose, in the space of the figure
    arms={}
    for sd,a in (('L',L),('R',R_)): arms[sd]=a
    W={}
    def put(b,turn): # turn: extra turn on top of the parent's
        p=PAR[b]
        if p is None: W[b]=T0[b].copy(); D[b]=Matrix.Identity(3); return
        D[b]=turn@D[p]; M=W[p]@T0[p].inverted()@T0[b]; X_=(D[b]@T0[b].to_3x3()).to_4x4(); X_.translation=M.translation; W[b]=X_
    I=Matrix.Identity(3); put('root',I); put('hips',I)
    for b in ('spine1','spine2','chest'): put(b,R('X',chest/3)@R('Y',lean/3))
    for b in ('neck','head'): put(b,R('X',neck/2)@R('Y',tilt/2))
    put('eye.L',I); put('eye.R',I)
    for sd in 'LR':
        m=1 if sd=='L' else -1; wrist,elbow,hand,palm,curl,index,thumb=arms[sd]; fl=lambda v: Vector((v[0]*m,v[1],v[2])); E=fl(elbow)
        S0=T0['arm1.'+sd].translation; rise=max(0,min(1,(wrist[2]-1.1)/.5)); put('clav.'+sd,R('Y',-m*(rise*14+shrug)))
        S=(W['clav.'+sd]@T0['clav.'+sd].inverted()@T0['arm1.'+sd]).translation; A0,H0=T0['fore1.'+sd].translation,T0['hand.'+sd].translation; l1=(A0-S0).length; l2=(H0-A0).length
        d=fl(wrist)-S; Dd=min(d.length,(l1+l2)*.995); d.normalize(); a=(l1*l1-l2*l2+Dd*Dd)/(2*Dd); h=math.sqrt(max(0,l1*l1-a*a)); e=(E-d*E.dot(d)).normalized(); J=S+d*a+e*h; Wr=S+d*Dd
        q=(D['clav.'+sd]@(A0-S0)).rotation_difference(J-S).to_matrix(); put('arm1.'+sd,q); put('arm2.'+sd,I)
        q=(D['arm2.'+sd]@(H0-A0)).rotation_difference(Wr-J).to_matrix()
        y=fl(hand).normalized(); p=fl(palm); p=(p-y*p.dot(y)).normalized(); ry=T0['hand.'+sd].to_3x3().col[1].normalized(); rp=Vector((0,0,-1)); rp=(rp-ry*rp.dot(ry)).normalized()
        full=Matrix((y,p,y.cross(p))).transposed()@Matrix((ry,rp,ry.cross(rp))).transposed().inverted() # where the hand has to be
        fa=q@D['arm2.'+sd]; ax=(Wr-J).normalized(); rel=(full@fa.inverted()).to_quaternion(); tw=2*math.atan2(Vector((rel.x,rel.y,rel.z)).dot(ax),rel.w); tw=(tw+math.pi)%(2*math.pi)-math.pi; Tw=lambda k: Matrix.Rotation(tw*k,3,ax)
        put('fore1.'+sd,Tw(.3)@q); put('fore2.'+sd,Tw(.45)); put('hand.'+sd,full@D['fore2.'+sd].inverted())
        hinge=y.cross(p); spread=dict(Index=1,Middle=.2,Ring=-.6,Pinky=-1.4)
        for f in ('Index','Middle','Ring','Pinky'):
            c=curl if f!='Index' or index is None else index
            for i in (1,2,3): put('%s%d.%s'%(f.lower(),i,sd),Matrix.Rotation((c*(1.25,1.6,1.0)[i-1]+(.12 if i==1 and f=='Pinky' else 0)),3,hinge))
        for i in (1,2,3): put('thumb%d.%s'%(i,sd),Matrix.Rotation(thumb*(.5,.5,.7)[i-1],3,(hinge*.5+y*.6*(-1 if sd=='L' else 1)*-1).normalized()))
    return W
A=lambda wrist,elbow,hand,palm,curl=.25,index=None,thumb=.2: (wrist,elbow,hand,palm,curl,index,thumb)
down=A((.205,-.02,.86),(.35,.9,0),(.10,-.12,-1),(-1,-.1,0),.22)
side_=A((.155,-.045,.945),(1,.25,0),(-.55,-.65,-.5),(-.4,.6,-.3),.35)
P={
 'rest':lambda: figure(L=down,R_=down),
 'idle':lambda: figure(1,1,0,2,L=A((.185,-.07,.865),(.6,.8,0),(-.05,-.25,-1),(-1,.1,0),.3),R_=A((.18,-.06,.87),(.6,.8,0),(-.08,-.25,-1),(-1,.1,0),.3)),
 'clasp':lambda: figure(2,0,3,-5,L=A((.05,-.215,1.05),(.9,.2,-.7),(-.7,-.2,.55),(0,.7,-.6),.45),R_=A((.055,-.200,1.035),(.9,.2,-.7),(-.7,-.25,.55),(0,.75,-.6),.45)),
 'folded':lambda: figure(-3,0,0,0,R_=A((-.055,-.165,1.045),(.8,-.1,-.8),(-.95,.10,.18),(0,.9,-.3),.12),L=A((-.05,-.205,1.02),(.8,-.1,-.8),(-.95,.25,-.05),(.1,.9,.1),.35)),
 'hips':lambda: figure(-3,0,0,0,L=side_,R_=side_),
 'chin':lambda: figure(1,0,2,4,R_=A((.045,-.205,1.235),(.55,-.2,-1),(-.25,.30,.9),(-.2,.9,-.3),.75,.12,.25),L=A((-.055,-.19,1.02),(.8,-.1,-.8),(-.95,.1,.1),(0,.6,.8),.3)),
 'point':lambda: figure(7,0,-4,0,R_=A((.10,-.37,1.19),(.8,.1,-.7),(-.12,-1,-.06),(-.25,0,-1),1.0,0,.6),L=side_),
 'lean':lambda: figure(62,0,-34,0,L=A((.19,-.30,.68),(.9,.5,.2),(.12,-1,-.15),(0,.1,-1),.12),R_=A((.19,-.30,.68),(.9,.5,.2),(.12,-1,-.15),(0,.1,-1),.12)), # over the edge of the hole, hands on the floor
 'wind':lambda: figure(-8,-5,4,0,R_=A((.25,.08,1.42),(.9,.3,-.4),(.2,.35,.9),(0,-1,.2),.35),L=A((.18,-.27,1.12),(.8,.1,-.7),(.1,-1,.1),(0,0,-1),.3)),
 'throw':lambda: figure(16,5,-6,0,R_=A((.03,-.38,1.14),(.8,.1,-.6),(-.1,-.95,-.3),(0,-.2,-1),.1),L=A((.21,.04,.88),(.6,.8,0),(.1,.1,-1),(-1,0,0),.3)),
}
def bone_for(g): # every group of the big rig goes to the nearest small bone
    if not g.startswith('DEF-') : return None
    sd=g[-2:] if g[-2:] in('.L','.R') else ''; k=g[4:-2] if sd else g[4:]
    m=re.match(r'(COR-)?(HLP-)?(Index|Middle|Ring|Pinky)_?(\d)',k)
    if m: i=int(m[4]); return 'hand'+sd if i==1 else m[3].lower()+str(min(3,i-1))+sd
    m=re.match(r'(COR-)?(HLP-)?Thumb_?(\d)',k)
    if m: return 'thumb'+str(min(3,int(m[3])))+sd
    if k.startswith('COR-Forearm'): return 'elbow'+sd
    if k.startswith('COR-Hand'): return 'hand'+sd
    for a,b in (('Pelvis','hips'),('Spine1','spine1'),('Spine2','spine2'),('Spine3','chest'),('Spine4','chest'),('Neck','neck'),('Upperarm2','arm2'),('COR-Upperarm','arm1'),('Upperarm1','arm1'),('Forearm1','fore1'),('Forearm2','fore2'),('Hand','hand')):
        if k.startswith(a): return b+sd
    if 'Clavicle' in k: return 'clav'+sd
    if re.match(r'(COR-)?(Thigh|Shin|Foot|Toe)',k): return 'root'
    if k.startswith('Scarf'): return 'chest'
    return 'head'
def weights(o): # vertex -> {bone: share}
    gn=[bone_for(g.name) for g in o.vertex_groups]; out=[]
    for vx in o.data.vertices:
        w={}
        for g in vx.groups:
            b=gn[g.group]
            if b and g.weight>.002:
                for c in (('arm2'+b[-2:],'fore1'+b[-2:]) if b.startswith('elbow') else (b,b)): w[c]=w.get(c,0)+g.weight/2
        t=sum(w.values()); out.append({b:x/t for b,x in w.items()} if t else {'root':1.})
    return out
def move(xs,ws,W): # points from the first pose into another one
    M={b:np.array(W[b]@T0[b].inverted()) for b in W}; h=np.c_[xs,np.ones(len(xs))]; return np.array([sum(x*(M[b]@p) for b,x in w.items())[:3] for p,w in zip(h,ws)])
REST=P['rest'](); face({})
G=lambda n: bpy.data.objects['GEO-rain-'+n]
def ev(o):
    for m in o.modifiers:
        if m.type=='SUBSURF': m.levels=0
        elif m.type=='SOLIDIFY': m.show_viewport=False
    o.hide_viewport=False; o.hide_set(False); up(); dg=bpy.context.evaluated_depsgraph_get(); n=bpy.data.objects.new('X-'+o.name[9:],bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)); s.collection.objects.link(n)
    n.matrix_world=o.matrix_world.copy(); return n
FACE=['head','eyes','eyebrows','eyelashes','gums_lower','gums_upper','tongue']; BODY=['body_nomask','jeans','hair_main','hair_strand']
X={n:ev(G(n)) for n in FACE+BODY}
def xyz(me): a=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',a); return a.reshape(-1,3)
def coords(o): dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg); me=e.to_mesh(); a=xyz(me); e.to_mesh_clear(); return a
SHAPES={}
for k,f in F.items():
    face(f)
    for n in FACE: SHAPES[n,k]=coords(G(n))
face({})
for n in FACE: assert len(SHAPES[n,'open'])==len(X[n].data.vertices),n

# ---- colour sits on the corners
def paint(o,col):
    a=o.data.color_attributes.get('Col') or o.data.color_attributes.new('Col','BYTE_COLOR','CORNER'); o.data.color_attributes.active_color=a
    li=np.empty(len(o.data.loops),int); o.data.loops.foreach_get('vertex_index',li); c=np.ones((len(li),4),'f'); c[:,:3]=np.asarray(col,'f')[li] if np.ndim(col)==2 else col; a.data.foreach_set('color_srgb',c.ravel())
TEX=bpy.path.abspath('//textures/'); IMG={}
def picture(n):
    if n not in IMG: i=bpy.data.images.load(TEX+n); w,h=i.size; px=np.empty(w*h*4,'f'); i.pixels.foreach_get(px); IMG[n]=px.reshape(h,w,4)
    return IMG[n]
def skin(o):
    uv=np.empty(len(o.data.loops)*2,'f'); o.data.uv_layers['UVMap'].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); c=np.ones((len(uv),4),'f')
    for t in range(3):
        px=picture('TEX-rain_body_diffuse.%d.png'%(1001+t)); h,w=px.shape[:2]; k=np.floor(uv[:,0])==t; c[k,:3]=px[np.clip((uv[k,1]*h).astype(int),0,h-1),np.clip(((uv[k,0]-t)*w).astype(int),0,w-1),:3]
    a=o.data.color_attributes.new('Col','BYTE_COLOR','CORNER'); o.data.color_attributes.active_color=a; a.data.foreach_set('color_srgb',c.ravel())
def bake(o): # colours of materials that are made of nodes
    s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=4; a=o.data.color_attributes.new('Col','BYTE_COLOR','CORNER'); o.data.color_attributes.active_color=a
    for x in bpy.data.objects: x.select_set(False)
    hidden=[x for x in bpy.data.objects if not x.hide_render and x is not o]
    for x in hidden: x.hide_render=True
    o.hide_render=False; bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.bake(type='DIFFUSE',pass_filter={'COLOR'},target='VERTEX_COLORS'); o.select_set(False)
    for x in hidden: x.hide_render=False
def cols(o): a=np.empty(len(o.data.loops)*4,'f'); o.data.color_attributes['Col'].data.foreach_get('color_srgb',a); return a.reshape(-1,4)
def recol(o,f): c=cols(o); c[:,:3]=f(c[:,:3]); o.data.color_attributes['Col'].data.foreach_set('color_srgb',np.clip(c,0,1).ravel())
skin(X['head']); skin(X['body_nomask'])
for n in ('head','body_nomask'): recol(X[n],lambda c: c*np.array((1.22,1.13,1.04)))
for n in ('eyes','gums_lower','gums_upper','tongue','hair_main','hair_strand','jeans'): bake(X[n])
def brown(c): k=c[:,2]>c[:,0]+.04; g=c[k].mean(1); c[k]=np.stack([g*.80,g*.46,g*.25],1); return c
recol(X['eyes'],brown)
HAIR=np.array((.075,.052,.048))
for n in ('hair_main','hair_strand'): recol(X[n],lambda c: HAIR*(.55+1.1*(c.mean(1,keepdims=True)/max(1e-3,c.mean()))))
paint(X['eyebrows'],(.10,.065,.055)); paint(X['eyelashes'],(.05,.03,.03)); recol(X['jeans'],lambda c: c*np.array((.62,.68,.86)))

# ---- small helpers for new parts
def mesh(name,v,f,col,bone=None,uv=None,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v],[],[tuple(q) for q in f]); o=bpy.data.objects.new('X-'+name,me); s.collection.objects.link(o)
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    paint(o,np.asarray(col)) 
    if uv is not None:
        l=me.uv_layers.new(name='UVMap'); li=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',li); l.data.foreach_set('uv',np.asarray(uv,'f')[li].ravel())
    if bone: o.vertex_groups.new(name=bone).add(range(len(v)),1,'REPLACE')
    X[name]=o; return o
def lathe(prof,c,n=16,ax=Vector((0,0,1))): # profile of (radius, height) turned around an axis
    q=Vector((0,0,1)).rotation_difference(ax); v=[];f=[]
    for r,h in prof:
        for i in range(n): t=2*math.pi*i/n; v.append(Vector(c)+q@Vector((r*math.cos(t),r*math.sin(t),h)))
    for j in range(len(prof)-1):
        for i in range(n): a=j*n+i; b=j*n+(i+1)%n; f.append((a,b,b+n,a+n))
    return v,f
def join(parts): v=[];f=[]; [ (f.extend([tuple(i+len(v) for i in q) for q in pf]), v.extend(pv)) for pv,pf in parts ]; return v,f
def ball(c,r,n=10): return lathe([(max(1e-5,r*math.sin(math.pi*k/6)),-r*math.cos(math.pi*k/6)) for k in range(7)],c,n)
def spline(pts,n): # smooth line through points
    p=np.asarray(pts,float); p=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]); out=[]; m=len(pts)-1
    for t in np.linspace(0,m,n): i=min(int(t),m-1); u=t-i; a,b,c,d=p[i:i+4]; out.append(.5*((2*b)+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u**3))
    return np.array(out)

# ---- kurta: the skin of the body with the arms down, lifted and hung straight, then a skirt with side slits
B=X['body_nomask']; me=B.data; T=xyz(me); WB=weights(B); C=move(T,WB,REST); me.vertices.foreach_set('co',C.ravel()); me.update()
N=np.empty(len(C)*3); me.vertices.foreach_get('normal',N); N=N.reshape(-1,3)
ax=np.abs(T[:,0]); SL=.405; HEM=.865
neckline=np.where(T[:,1]<-.015, (T[:,0]**2+((T[:,2]-1.335)*.92)**2)>.088**2, T[:,2]<1.284)
inside=(ax<SL)&(T[:,2]>HEM)&(T[:,2]<1.31)&(neckline|(ax>.09))
faces=[tuple(p.vertices) for p in me.polygons if all(inside[i] for i in p.vertices)]
def rims(faces): # the open edges, walked as closed lines
    ed={}
    for q in faces:
        for a,b in zip(q,q[1:]+q[:1]): k=(min(a,b),max(a,b)); ed[k]=ed.get(k,0)+1
    nx={}
    for (a,b),k in ed.items():
        if k==1: nx.setdefault(a,[]).append(b); nx.setdefault(b,[]).append(a)
    out=[]; left=set(nx)
    while left:
        a=start=min(left); loop=[a]; left.discard(a); 
        while True:
            c=[b for b in nx[a] if b in left]
            if not c: break
            a=c[0]; loop.append(a); left.discard(a)
        out.append(loop)
    return out
used=sorted({i for q in faces for i in q}); ix={v:i for i,v in enumerate(used)}; f=[tuple(ix[i] for i in q) for q in faces]; t=T[used]; c=C[used].copy(); n=N[used]
nb=[set() for _ in used]
for q in f:
    for a,b in zip(q,q[1:]+q[:1]): nb[a].add(b); nb[b].add(a)
RL=[l for l in rims(f) if len(l)>8]; print('RIMS',[(len(l),np.round(t[l].mean(0),2).tolist()) for l in RL]); rim={i for l in RL for i in l}
torso=np.abs(t[:,0])<.14; sleeve=np.clip((np.abs(t[:,0])-.13)/(SL-.13),0,1)
c+=n*(.011+.013*sleeve[:,None]**1.5)
cy=-.025; ang=np.arctan2(c[:,1]-cy,c[:,0]); rad=np.hypot(c[:,0],c[:,1]-cy); BINS=40; best=np.zeros(BINS) # the cloth hangs from the widest place above it
for i in np.argsort(-c[:,2]):
    if not torso[i] or t[i,2]>1.19: continue
    b=(ang[i]+math.pi)/(2*math.pi)*BINS; k0_=int(b)%BINS; k1_=(k0_+1)%BINS; w=b-int(b); m=(best[k0_]*(1-w)+best[k1_]*w)*.965
    r=max(rad[i],m); c[i,0]*=r/max(rad[i],1e-6); c[i,1]=cy+(c[i,1]-cy)*r/max(rad[i],1e-6); best[k0_]=max(best[k0_]*.9995,r*(1-w*.5)); best[k1_]=max(best[k1_]*.9995,r*(.5+w*.5))
for step in range(16):
    m=c.copy()
    for l in RL: # an edge is smoothed along itself only
        p=c[l]; m[l]=p*.5+.25*(np.roll(p,1,0)+np.roll(p,-1,0))
    if step<6:
        for i in range(len(c)):
            if i not in rim: m[i]=c[i]*.45+.55*np.mean([c[j] for j in nb[i]],0)
    c=m
belly=np.where(torso&(t[:,1]<0)&(np.abs(t[:,0])<.07)&(t[:,2]>.93)&(t[:,2]<1.12))[0] # no navel in the cloth
for _ in range(40):
    m=c.copy()
    for i in belly: m[i]=np.mean([c[j] for j in nb[i]],0)
    c=m
hem=min(RL,key=lambda l:t[l][:,2].mean()+np.abs(t[l][:,0].mean())*9); necks=min(RL,key=lambda l:-t[l][:,2].mean()+np.abs(t[l][:,0].mean())*9); cuffs=[l for l in RL if l is not hem and l is not necks]
R0=len(hem); v=[p for p in c]; V0=len(v); STEPS=9; LEN=.375
for j in range(1,STEPS+1):
    u=j/STEPS
    for i in hem:
        th=math.atan2(c[i,1]-cy,c[i,0]); r=math.hypot(c[i,0],c[i,1]-cy); r=r*(1+.10*u)+.018*u+u**1.3*(.007*math.sin(9*th+1)+.004*math.sin(17*th)); v.append(np.array((r*math.cos(th),cy+r*math.sin(th),c[i,2]*(1-u)+(c[hem,2].mean()-LEN)*u)))
at=lambda j,k: hem[k%R0] if j==0 else V0+(j-1)*R0+k%R0
turnsign=np.sign(np.cross(c[hem[0]]-[0,cy,0],c[hem[1]]-[0,cy,0])[2]); SLIT=.017
for j in range(STEPS):
    for k in range(R0):
        q=(at(j,k),at(j,k+1),at(j+1,k+1),at(j+1,k)); mid=np.mean([v[i] for i in q],0)
        if j>=6 and abs(mid[1]-cy)<SLIT: continue
        f.append(q[::-1] if turnsign>0 else q)
v=np.array(v); MAIN=np.array((.84,.60,.20)); TRIM=np.array((.48,.09,.14)); arms=np.concatenate([np.abs(t[:,0]),np.zeros(STEPS*R0)])>.15
th=np.arctan2(v[:,1]-cy,v[:,0]); uv=np.stack([np.where(arms,(v[:,1]+.4*np.abs(v[:,0]))*10,th/(2*math.pi)*9),v[:,2]*10],1)
K=mesh('kurta',v,f,MAIN*np.ones((len(v),1)),uv=uv); WT={'kurta':[WB[i] for i in used]+[{'hips':1.}]*(STEPS*R0)}
def pipe(pts,r,closed=True,flat=1.,n=6): # a sewn edge
    p=np.asarray(pts,float); tn=np.roll(p,-1,0)-np.roll(p,1,0) if closed else np.gradient(p,axis=0); tn/=np.linalg.norm(tn,axis=1,keepdims=True)+1e-9; o=p-p.mean(0) if closed else np.tile((0.,-1,0),(len(p),1)); s1=np.cross(tn,o); s1/=np.linalg.norm(s1,axis=1,keepdims=True)+1e-9; s2=np.cross(s1,tn); M=len(p); vv=[p[i]+s1[i]*r*math.cos(2*math.pi*j/n)+s2[i]*r*flat*math.sin(2*math.pi*j/n) for i in range(M) for j in range(n)]
    return vv,[(i*n+j,i*n+(j+1)%n,((i+1)%M)*n+(j+1)%n,((i+1)%M)*n+j) for i in range(M if closed else M-1) for j in range(n)]
pp=[pipe(v[l],.0052,flat=.55) for l in [necks]+cuffs]; wl=[WT['kurta'][i] for l in [necks]+cuffs for i in l for _ in range(6)]
last=[at(STEPS,k) for k in range(R0)]; run=[];runs=[]
for k in range(R0*2): # the lower edge, in the pieces between the slits
    i=last[k%R0]
    if abs(v[i,1]-cy)<SLIT*.8:
        if len(run)>6: runs.append(run)
        run=[]
    else: run.append(i)
    if k>=R0 and len(runs)>=2: break
def front(x,z): k=np.where((v[:,1]<-.02)&(np.abs(v[:,0])<.05)&~arms)[0]; w=1/(1e-5+(v[k,0]-x)**2+(v[k,2]-z)**2)**2; return np.array((x,(v[k,1]*w).sum()/w.sum(),z))
runs=runs[-2:] if len(runs)>=2 else runs; pp+=[pipe(v[r],.0055,False,.55) for r in runs]; wl+=[{'hips':1.}]*sum(len(r)*6 for r in runs)
for x in (-.011,.011): ln=[front(x,z)+np.array((0,-.001,0)) for z in np.linspace(1.232,1.095,9)]; pp.append(pipe(ln,.0024,False)); wl+=[{'chest':1.}]*54
mesh('piping',*join(pp),TRIM); WT['piping']=wl
bt=[ball(front(0,z)+np.array((0,-.002,0)),.0052) for z in (1.215,1.18,1.145,1.11)]; mesh('buttons',*join(bt),(.93,.74,.36),'chest')
deep=((ax<SL-.05)&(T[:,2]>.15)&(T[:,2]<1.24)&((ax>.085)|(T[:,2]<1.16))) # skin under the cloth goes
import bmesh
def cut(o,mask): bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); lay=bm.verts.layers.int.new('was'); [w.__setitem__(lay,w.index) for w in bm.verts]; bmesh.ops.delete(bm,geom=[q for q in bm.faces if all(mask[w.index] for w in q.verts)],context='FACES'); was=[w[lay] for w in bm.verts]; bm.to_mesh(o.data); bm.free(); return was
WT['body_nomask']=[WB[i] for i in cut(B,deep)]; cut(X['jeans'],xyz(X['jeans'].data)[:,2]>.63)

# ---- braid: three strands around a line that comes over the shoulder
line=spline([(0,.100,1.575),(.004,.165,1.560),(.040,.165,1.450),(.092,.110,1.335),(.128,.020,1.283),(.128,-.075,1.225),(.112,-.135,1.120),(.100,-.150,1.000),(.095,-.148,.880),(.093,-.140,.800)],150)
tan=np.gradient(line,axis=0); tan/=np.linalg.norm(tan,axis=1,keepdims=True); side=np.zeros_like(line); w=np.array((1.,0,0))
for i in range(len(line)): w=w-tan[i]*w.dot(tan[i]); w/=np.linalg.norm(w); side[i]=w
nor=np.cross(tan,side); L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(line,axis=0),axis=1))]); tot=L[-1]; END=.90
parts=[];pc=[]
for k in range(3):
    v3=[];f3=[];SD=10; M=0
    for i in range(len(line)):
        u=L[i]/tot
        if u>END: break
        size=(.030-.014*u)*(1 if u>.04 else .55+u*11); ph=2*math.pi*(L[i]/.092+k/3); o=line[i]+side[i]*size*.95*math.sin(ph)+nor[i]*size*.42*math.sin(2*ph); d=side[i]*math.cos(ph)*.8+tan[i]; d/=np.linalg.norm(d); a=np.cross(nor[i],d); a/=np.linalg.norm(a); b=np.cross(d,a)
        for j in range(SD):
            q=2*math.pi*j/SD; v3.append(o+a*math.cos(q)*size*.78+b*math.sin(q)*size*.52); pc.append(HAIR*(1.0+.75*max(0,math.cos(3*q+k))**2+.25*rng.random()))
        M+=1
    f3=[(j*SD+i,j*SD+(i+1)%SD,(j+1)*SD+(i+1)%SD,(j+1)*SD+i) for j in range(M-1) for i in range(SD)]+[tuple(range(SD))[::-1],tuple(range((M-1)*SD,M*SD))]
    parts.append((v3,f3))
bv,bf=join(parts); mesh('braid',bv,bf,np.array(pc)); e=int(np.searchsorted(L/tot,END)); tail=[]
for k in range(9): # the loose end
    a=2*math.pi*k/9; q=[line[e-2]+side[e]*math.cos(a)*r+nor[e]*math.sin(a)*r+np.array((0,0,-h)) for r,h in ((.004,0),(.013,.03),(.012,.06),(.004,.098))]; ln=spline(q,7); vv=[];n6=6
    for i,p in enumerate(ln): r=.0065*(1-(i/6)**2*.9); vv+= [p+side[e]*r*math.cos(2*math.pi*j/n6)+nor[e]*r*math.sin(2*math.pi*j/n6) for j in range(n6)]
    tail.append((vv,[(j*n6+i,j*n6+(i+1)%n6,(j+1)*n6+(i+1)%n6,(j+1)*n6+i) for j in range(6) for i in range(n6)]))
mesh('braid_end',*join(tail),HAIR*1.35)
mesh('ties',*join([lathe([(.0165,-.010),(.0195,-.004),(.0195,.004),(.0165,.010)],line[e-3],14,Vector(tan[e-3])),lathe([(.026,-.012),(.031,-.005),(.031,.005),(.026,.012)],line[4],16,Vector(tan[4]))]),TRIM*1.15)
# a second, smaller strand on the other side of the face
hs=X['hair_strand']; h2=hs.data.copy(); hv=xyz(h2); hv[:,0]*=-1; piv=hv[np.argmax(hv[:,2])].copy(); hv=piv+(hv-piv)*np.array((.86,.9,1.12)); h2.vertices.foreach_set('co',hv.ravel()); h2.flip_normals(); o=bpy.data.objects.new('X-strand2',h2); s.collection.objects.link(o); X['strand2']=o

# ---- gold: jhumkas, bangles, nose pin; a bindi
gold=(.95,.70,.28); ears={}
for sd,m in (('L',1),('R',-1)):
    hv=xyz(X['head'].data); k=np.where((hv[:,0]*m>.10)&(hv[:,1]>-.06)&(hv[:,1]<.06))[0]; low=k[np.argmin(hv[k,2])]; p=hv[low]+np.array((.002*m,-.004,.006)); ears[sd]=Vector(p)
    prof=[(.0005,-.012),(.004,-.013),(.0085,-.018),(.0125,-.026),(.0140,-.033),(.0150,-.034),(.0140,-.036),(.0005,-.030)]
    bits=[ball(p+np.array((.003*m,0,0)),.0062),ball(p+np.array((.002*m,0,-.010)),.0028),lathe(prof,p+np.array((.002*m,0,0)),18)]+[ball(p+np.array((.002*m+.0135*math.cos(a),.0135*math.sin(a),-.0385)),.0025,6) for a in np.linspace(0,2*math.pi,11)[:-1]]+[ball(p+np.array((.002*m,0,-.041)),.0038)]
    mesh('jhumka'+sd,*join(bits),gold,'jhumka.'+sd)
    Hn=REST['hand.'+sd].translation; d=(Hn-REST['fore2.'+sd].translation).normalized(); gs=[];gc=[]
    for i in range(6):
        cc=Hn-d*(.018+.0075*i); r=.0272+.0012*i; pr=[(r+.0027*math.cos(q),.0027*math.sin(q)) for q in np.linspace(0,2*math.pi,7)]; g=lathe(pr,cc,22,d); gs.append(g); gc+=[gold if i in(0,3,5) else TRIM*1.3]*len(g[0])
    mesh('bangles'+sd,*join(gs),np.array(gc),'fore2.'+sd)
hv=xyz(X['head'].data)
hl=max(rims([tuple(p.vertices) for p in X['head'].data.polygons]),key=lambda l:(hv[l][:,2].mean()<1.36)*len(l)); print('SEAM',len(hl),np.round(hv[hl].mean(0),3)) # a fine chain where head and body meet
cp=hv[hl]+(hv[hl]-hv[hl].mean(0))*np.array((1,1,0))*.02
for _ in range(6): cp=cp*.5+.25*(np.roll(cp,1,0)+np.roll(cp,-1,0))
fr=cp[np.argmin(cp[:,1])]; ch=join([pipe(cp,.0019),ball(fr+np.array((0,-.004,-.007)),.0055)]); mesh('chain',*ch,gold,'chest')
def pin(name,p,r,col): # moves with the skin point next to it
    k=np.argmin(np.linalg.norm(hv-p,axis=1)); nn=X['head'].data.vertices[int(k)].normal; vv,ff=ball(hv[k]+np.array(nn)*r*.25,r); mesh(name,vv,ff,col,'head')
    for q in F: SHAPES[name,q]=np.array([np.array(a) for a in vv])+SHAPES['head',q][k]-hv[k]
    FACE.append(name)
brow=hv[(np.abs(hv[:,0])<.006)&(hv[:,1]<-.08)&(hv[:,2]>1.49)&(hv[:,2]<1.53)]; pin('bindi',brow[np.argmin(np.abs(brow[:,2]-1.507))],.0052,(.55,.03,.07))
no=hv[(hv[:,0]<-.012)&(hv[:,0]>-.026)&(hv[:,2]>1.408)&(hv[:,2]<1.425)]; pin('nosepin',no[np.argmin(no[:,1])],.0026,gold)

# ---- the skeleton in the file: the same bones, standing with the arms down
ad=bpy.data.armatures.new('riya'); ao=bpy.data.objects.new('riya',ad); s.collection.objects.link(ao); bpy.context.view_layer.objects.active=ao; bpy.ops.object.mode_set(mode='EDIT')
for n,p,src in BONES:
    b=ad.edit_bones.new(n); M=REST[n]; b.head=M.translation; b.tail=M.translation+(M.to_3x3().col[1].normalized() if src else Vector((0,0,1)))*.05
    if src: b.align_roll(M.to_3x3().col[2])
    if p: b.parent=ad.edit_bones[p]
for sd in 'LR': b=ad.edit_bones.new('jhumka.'+sd); b.head=ears[sd]; b.tail=ears[sd]+Vector((0,0,-.04)); b.parent=ad.edit_bones['head']
cutU=[0,.18,.40,.62,.82,1.01]
for i in range(5): j=int(np.searchsorted(L/tot,cutU[i])); j2=min(len(line)-1,int(np.searchsorted(L/tot,cutU[i+1]))); b=ad.edit_bones.new('braid%d'%(i+1)); b.head=line[j]; b.tail=line[j2]; b.parent=ad.edit_bones['head' if i==0 else 'braid%d'%i]
bpy.ops.object.mode_set(mode='OBJECT'); ARMR={b.name:b.matrix_local.copy() for b in ad.bones}

for n,o in X.items():
    w=WT.get(n)
    if n in('braid','braid_end','ties'):
        w=[]
        for p in xyz(o.data): u=L[np.argmin(np.linalg.norm(line-p,axis=1))]/tot; x=np.interp(u,[(cutU[k]+cutU[k+1])/2 for k in range(5)],range(5)); k=int(x); w.append({'braid%d'%(k+1):1-(x-k),**({'braid%d'%(k+2):x-k} if k<4 and x>k else {})})
    elif n=='head': w=weights(o)
    elif n=='eyes': w=[{'eye.L' if p[0]>0 else 'eye.R':1.} for p in xyz(o.data)]
    elif w is None: b={'jeans':'root'}.get(n) or (o.vertex_groups[0].name if len(o.vertex_groups)==1 else 'head'); w=[{b:1.}]*len(o.data.vertices)
    assert len(w)==len(o.data.vertices),(n,len(w),len(o.data.vertices))
    if 'was' in o.data.attributes: o.data.attributes.remove(o.data.attributes['was'])
    o.vertex_groups.clear()
    for b in sorted({b for x in w for b in x}): o.vertex_groups.new(name=b)
    for i,x in enumerate(w):
        for b,y in x.items(): o.vertex_groups[b].add([i],y,'REPLACE')
    for m in list(o.modifiers): o.modifiers.remove(m)
    M=o.matrix_world.copy(); o.parent=ao; o.matrix_world=M; o.modifiers.new('a','ARMATURE').object=ao
    if n in FACE:
        o.shape_key_add(name='Basis')
        for k in F: o.shape_key_add(name=k,from_mix=False).data.foreach_set('co',np.asarray(SHAPES[n,k],'f').ravel())

# ---- poses of the body, kept as clips of one picture
ao.animation_data_create()
for pn,fn in P.items():
    if pn=='rest': continue
    W=fn(); act=bpy.data.actions.new(pn); ao.animation_data.action=act
    for b in ao.pose.bones: b.matrix_basis=Matrix(); b.rotation_mode='QUATERNION'
    up()
    for n,p,src in BONES: 
        if src: ao.pose.bones[n].matrix=(W[n]@REST[n].inverted())@ARMR[n]; up()
    for b in ao.pose.bones:
        for fr in (1,2): b.keyframe_insert('rotation_quaternion',frame=fr); b.keyframe_insert('location',frame=fr)
    tr=ao.animation_data.nla_tracks.new(); tr.name=pn; tr.strips.new(pn,1,act); tr.mute=True
    ao.animation_data.action=None
[setattr(b,'matrix_basis',Matrix()) for b in ao.pose.bones]; up()

# ---- materials, one picture for the cloth
im=bpy.data.images.new('buti',256,256); px=np.ones((256,256,4),'f'); yy,xx=np.mgrid[0:256,0:256]; weave=.965+.035*np.sin(xx*math.pi/2)*np.sin(yy*math.pi/2)
flower=np.zeros((256,256))
for cx,cy2 in ((64,64),(192,192)):
    d=np.hypot(xx-cx,yy-cy2); a=np.arctan2(yy-cy2,xx-cx); flower=np.maximum(flower,np.clip((13+7*np.cos(5*a)-d)/2,0,1)*(d>4)); flower=np.maximum(flower,np.clip((3.2-d)/1.5,0,1)*.0)
px[...,0]=weave*(1-flower)+flower*.60; px[...,1]=weave*(1-flower)+flower*.20; px[...,2]=weave*(1-flower)+flower*.75; px=np.clip(px,0,1); px[...,3]=1
im.pixels.foreach_set(px.ravel().astype('f')); im.pack()
def material(n,rough,metal=0,tex=None):
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; c=nt.nodes.new('ShaderNodeVertexColor'); c.layer_name='Col'; b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if tex: i=nt.nodes.new('ShaderNodeTexImage'); i.image=tex; x=nt.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs['Factor'].default_value=1; nt.links.new(i.outputs[0],x.inputs[6]); nt.links.new(c.outputs[0],x.inputs[7]); nt.links.new(x.outputs[2],b.inputs['Base Color'])
    else: nt.links.new(c.outputs[0],b.inputs['Base Color'])
    m.use_backface_culling=n not in('cloth','hair'); return m
MT={'skin':material('skin',.55),'hair':material('hair',.42),'cloth':material('cloth',.85,0,im),'denim':material('denim',.9),'eyes':material('eyes',.08),'mouth':material('mouth',.4),'gold':material('gold',.28,.9),'matte':material('matte',.6)}
USE=dict(head='skin',body_nomask='skin',eyes='eyes',eyebrows='hair',eyelashes='matte',gums_lower='mouth',gums_upper='mouth',tongue='mouth',jeans='denim',hair_main='hair',hair_strand='hair',strand2='hair',kurta='cloth',piping='matte',buttons='gold',braid='hair',braid_end='hair',ties='matte',bindi='matte',nosepin='gold',chain='gold',jhumkaL='gold',jhumkaR='gold',banglesL='gold',banglesR='gold')
for n,o in X.items():
    o.data.materials.clear(); o.data.materials.append(MT[USE[n]])
    if n!='kurta':
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    for a in [a.name for a in o.data.color_attributes if a.name!='Col']: o.data.color_attributes.remove(o.data.color_attributes[a])
for o in bpy.data.objects: o.select_set(o is ao or o in X.values())
print('TRI',sum(len(p.vertices)-2 for o in X.values() for p in o.data.polygons))
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_skins=True,export_morph=True,export_morph_normal=True,export_morph_animation=False,export_vertex_color='MATERIAL',export_optimize_animation_size=False,export_force_sampling=False,export_image_format='WEBP')
print('SIZE',os.path.getsize(OUT))

# ---- pictures for a first look
if PIC:
    for o in list(bpy.data.objects):
        if o not in X.values() and o is not ao: bpy.data.objects.remove(o)
    def light(loc,e,size,col): d=bpy.data.lights.new('l','AREA'); d.energy=e; d.size=size; d.color=col; o=bpy.data.objects.new('l',d); s.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector((0,0,1.2))-o.location).to_track_quat('-Z','Y').to_euler()
    light((-1.3,-1.5,2),45,.8,(1,.86,.7)); light((1.6,-1,1.5),14,1.2,(.75,.85,1)); light((.8,1.5,2.2),50,.6,(1,.9,.8))
    w=bpy.data.worlds.new('w'); w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.20,.24,.25,1); s.world=w; s.render.film_transparent=False
    s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=20; s.cycles.use_denoising=True; s.cycles.max_bounces=4; s.render.threads_mode='FIXED'; s.render.threads=6; s.render.use_compositing=False; s.render.use_sequencer=False; s.view_settings.view_transform='Standard'
    cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); s.collection.objects.link(cam); s.camera=cam
    def shot(name,loc,look,lens,w,h): cd.lens=lens; cam.location=loc; cam.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100; s.render.filepath=PIC+'/'+name+'.png'; bpy.ops.render.render(write_still=True)
    def show(clip,shape=None,v=1):
        ao.animation_data.action=None
        for t in ao.animation_data.nla_tracks: t.mute=t.name!=clip
        s.frame_set(1)
        for n in FACE:
            for k in X[n].data.shape_keys.key_blocks: k.value=v if k.name==shape else 0
    which=(args[2] if len(args)>2 else 'full,side,back,face').split(',')
    if 'full' in which: show('idle','sweet'); shot('full',(.0,-3.4,1.1),(0,0,.86),50,420,840)
    if 'side' in which: shot('side',(2.4,-2.2,1.2),(0,0,.86),50,420,840)
    if 'back' in which: shot('back',(1.2,3.0,1.3),(0,0,.9),50,420,840)
    if 'face' in which: shot('face',(.16,-1.2,1.44),(0,0,1.38),70,600,840)
    for k in which:
        if k in P: show(k,args[3] if len(args)>3 else 'sweet'); shot('p-'+k,(.25,-2.2,1.35),(0,-.05,1.12),50,420,560)
