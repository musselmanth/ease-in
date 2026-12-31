"""Turns the CC0 MakeHuman base body into one muscular, faceless, jointed mannequin.

Needs a clone of makehumancommunity/mpfb2 with its base mesh, rig and weights unpacked into R/out.
Writes person.bin and person.json where it is run. Gzip the first, then copy both into public/body.
"""
import json,gzip,subprocess,sys,struct
import numpy as np
R='/tmp/src3d/mpfb2'; O=R+'/out'
def target(name):
    raw=subprocess.run(['git','-C',R,'show',f'HEAD:src/mpfb/data/targets/{name}.target.gz'],capture_output=True,check=True).stdout
    d=np.zeros((N,3))
    for l in gzip.decompress(raw).decode().split('\n'):
        p=l.split()
        if len(p)==4 and not l.startswith('#'): d[int(p[0])]=[float(x) for x in p[1:]]
    return d
V=[];F=[];G={};g=''
for l in open(O+'/base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): g=l.split()[1]
    elif l.startswith('f '):
        ids=[int(x.split('/')[0])-1 for x in l.split()[1:]]; G.setdefault(g,[]).append(ids)
V=np.array(V); N=len(V)
M='macrodetails/'
mix=[(M+'caucasian-male-young',.5),(M+'african-male-young',.25),(M+'asian-male-young',.25),
    (M+'universal-male-young-maxmuscle-averageweight',1.),(M+'proportions/male-young-maxmuscle-averageweight-idealproportions',.6),
    ('torso/torso-muscle-dorsi-incr',.45),('torso/torso-muscle-pectoral-incr',.5)]
for a in 'lr':
    mix+=[(f'arms/{a}-upperarm-muscle-incr',.55),(f'arms/{a}-upperarm-shoulder-muscle-incr',.55),(f'arms/{a}-lowerarm-muscle-incr',.4),
        (f'legs/{a}-upperleg-muscle-incr',.35),(f'legs/{a}-lowerleg-muscle-incr',.35)]
for t,k in mix: V=V+k*target(t)
def cube(n): return V[np.unique(np.array(G[n]).ravel())].mean(0)
rig=json.load(open(O+'/rig.game_engine.json')); rig=rig.get('bones',rig)
def at(e):
    if e['strategy']=='CUBE': return cube(e['cube_name'])
    if e['strategy']=='MEAN': return V[e['vertex_indices']].mean(0)
    if e['strategy']=='VERTEX': return V[e['vertex_index']]
    raise Exception(e)
names=[];
def walk(p):
    for n,b in rig.items():
        if b['parent']==p: names.append(n); walk(n)
walk(''); names=[n for n in names]
heads={n:at(rig[n]['head']) for n in names}; tails={n:at(rig[n]['tail']) for n in names}
floor=V[np.unique(np.array(G['body']).ravel())][:,1].min()
quads=[f for f in G['body']]
used=np.unique(np.concatenate([np.array(f) for f in quads])); re=-np.ones(N,int); re[used]=range(len(used))
P=V[used]; Q=[[re[i] for i in f] for f in quads]
W=np.zeros((len(names),N)); 
for n,l in json.load(open(O+'/weights.game_engine.json'))['weights'].items():
    if n in names:
        for i,w in l: W[names.index(n),i]=w
W=W[:,used]; W/=np.maximum(W.sum(0),1e-9)
# scale to meters, feet on the floor
def S(p): return (np.asarray(p)-[0,floor,0])*.1
P=S(P); heads={k:S(v) for k,v in heads.items()}; tails={k:S(v) for k,v in tails.items()}
tri=[]; 
for f in Q: tri+= [[f[0],f[1],f[2]]]+([[f[0],f[2],f[3]]] if len(f)==4 else [])
T=np.array(tri)
nb=[set() for _ in range(len(P))]
for f in Q:
    for a,b in zip(f,f[1:]+f[:1]): nb[a].add(b); nb[b].add(a)
nb=[list(x) for x in nb]
def normals(P):
    n=np.zeros_like(P); fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
    for k in range(3): np.add.at(n,T[:,k],fn)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def along(p,a,b): d=b-a; return ((p-a)@d)/(d@d)
w=lambda *ns: sum(W[names.index(n)] for n in ns)
tl=np.where(P[:,0]>0,along(P,heads['thigh_l'],heads['calf_l']),along(P,heads['thigh_r'],heads['calf_r']))
arm=w(*[n for n in names if any(k in n for k in('upperarm','lowerarm','hand','index','middle','ring','pinky','thumb'))])>.5
neck=heads['neck_01']
def smooth(mask,n,k=.5):
    global P
    ids=np.where(mask)[0]
    for _ in range(n):
        A=P.copy()
        for i in ids: A[i]=P[i]*(1-k)+k*P[nb[i]].mean(0)
        P=A

hd=heads['head']; headw=w('head')
torso=~arm&(headw<.3)&(tl<.25); thigh=~arm&(tl>=.25)&(P[:,1]>heads['foot_l'][1]+.03)
hand=w(*[n for n in names if any(k in n for k in('hand','index','middle','ring','pinky','thumb'))])>.5
def soften(mask,n):
    """Smooths away detail and pushes back out each time, so nothing gets thinner."""
    for _ in range(n): smooth(mask,1,.6); smooth(mask,1,-.62)
soften(torso|thigh|arm&~hand,3); soften(hand,3)
# Nipples, navel and groin are smoothed right away. The muscles around them stay.
near=torso|thigh
def plain(a,r,n,squash=(1,1,1)):
    """Smooths most at the middle and fades out, so no edge shows."""
    global P
    far=np.linalg.norm((P-a)/squash,axis=1)/r; ids=np.where(near&(far<1))[0]; k=.85*(1-far**2)
    for _ in range(n):
        A=P.copy()
        for i in ids: A[i]=P[i]*(1-k[i])+k[i]*P[nb[i]].mean(0)
        P=A
def front(x,y):
    c=np.where(near&(np.abs(P[:,0]-x)<.02)&(np.abs(P[:,1]-y)<.02)&(P[:,2]>0))[0]; return P[c[np.argmax(P[c,2])]]
hip=heads['thigh_l'][1]
size=np.array([np.mean([np.linalg.norm(P[i]-P[k]) for k in nb[i]]) for i in range(len(P))])
for x in(-1,1):
    # The nipples are where the mesh is finest.
    c=np.where(torso&(P[:,0]*x>.04)&(P[:,0]*x<.16)&(P[:,2]>.05)&(P[:,1]>neck[1]-.36)&(P[:,1]<neck[1]-.1))[0]; a=P[c[np.argsort(size[c])[:12]]].mean(0); print('at',a-neck); plain(a,.05,60)
plain(front(0,hip+.12),.055,60)
plain(front(0,hip-.02),.13,70,(.8,1,1.2))
# Each foot becomes one smooth rounded shape, with no toes.
NF={}; T_=np.zeros(len(P)); ends=[]
for sd,x in(('l',1),('r',-1)):
    A=heads['foot_'+sd]; B=heads['ball_'+sd]; f=(B-A)*[1,0,1]; f/=np.linalg.norm(f); r=np.array([f[2],0,-f[0]])
    ids=np.where((P[:,0]*x>0)&(P[:,1]<A[1]+.05)&~arm)[0]; o=A*[1,0,1]
    a=(P[ids]-o)@f; b=(P[ids]-o)@r; y=P[ids][:,1]; lo,hi=a.min(),a.max(); L=hi-lo
    for i,ai,bi,yi in zip(ids,a,b,y):
        t=(ai-lo)/L; T_[i]=t
        def shape(t):
            t=min(max(t,1e-4),1-1e-4)
            end=min(1,(1-((max(0,.2-t))/.2)**2)**.5)*min(1,(1-((max(0,t-.68))/.32)**2)**.5)
            wide=(.032-.003*np.exp(-((t-.38)/.12)**2)+.015*np.exp(-((t-.72)/.2)**2))*end
            high=(.098-.060*np.clip((t-.30)/.50,0,1)**.8)*(.45+.55*end) if t>.3 else .098*(.6+.4*end)
            return wide,high
        def on(t,ang):
            wide,high=shape(t); c,sn=np.cos(ang),np.sin(ang)
            yy=high*.42+(high*.58*max(sn,0)**.85 if sn>0 else -high*.42*(-sn)**.7)
            return o+f*(lo+min(max(t,0),1)*L)+r*(wide*np.sign(c)*abs(c)**.9)+np.array([0,yy,0])
        wide,high=shape(t); ang=np.arctan2((yi-high*.42)/(high*.55),bi/max(wide,.01))
        q=on(t,ang); e=1e-2; du=on(min(t+e,1),ang)-on(max(t-e,0),ang); dv=on(t,ang+e)-on(t,ang-e)
        n=np.cross(du,dv); n/=max(np.linalg.norm(n),1e-9)
        if n@(q-(o+f*(lo+.5*L)+[0,high*.42,0]))<0: n=-n
        k=np.clip((A[1]+.035-yi)/.045,0,1); k=k*k*(3-2*k)
        # Above the instep the leg takes over.
        if t<.42: k*=np.clip((A[1]+.02-yi)/.03,0,1)
        P[i]=P[i]*(1-k)+q*k; NF[i]=(k,n)
    # The front half is made fresh, because toes don't fold into a clean shape.
    ts=1-np.linspace(1,0,26)**1.7*.5; an=np.linspace(-np.pi,np.pi,41)[:-1]; ring=np.array([[on(t,g) for g in an] for t in ts])
    ends.append((ring,ts,(np.dot(B-o,f)-lo)/L,'foot_'+sd,'ball_'+sd))
P[:,1]=np.maximum(P[:,1],0)
ankle=(P[:,1]>.055)&(P[:,1]<.15)&~arm; soften(ankle,6)
# The head is a plain egg, added in the app. The neck runs up inside it.
top=float(S(V[used])[:,1].max()); full=normals(P)
for i,(k,n) in NF.items(): full[i]=full[i]*(1-k)+n*k
full/=np.maximum(np.linalg.norm(full,axis=1,keepdims=True),1e-9)
egg=np.array([0,top-.12,hd[2]+.022])
for i in np.where((headw>.05)&(P[:,1]>hd[1]-.045))[0]:
    d=(P[i]-egg)/[.08,.12,.099]; narrow=1-.2*max(0,-d[1])**1.5; d[[0,2]]/=narrow; r=np.linalg.norm(d)
    if P[i,1]>hd[1]-.005 and r>.95: d*=.95/r; d[[0,2]]*=narrow; P[i]=egg+d*[.08,.12,.099]
C=P[T].mean(1); keep=~((headw[T]>.5).any(1)&((C[:,2]>hd[2]-.03)|(C[:,1]>hd[1]+.05))|(T_[T]>.62).any(1)); T=T[keep]
use=np.unique(T); m=-np.ones(len(P),int); m[use]=range(len(use)); T=m[T]; P=P[use]; W=W[:,use]; nn=full[use]
for ring,ts,bend,a,b in ends:
    n0=len(P); R_,K=ring.shape[:2]; faces=[]
    for i in range(R_-1):
        for k in range(K):
            q=[n0+i*K+k,n0+i*K+(k+1)%K,n0+(i+1)*K+(k+1)%K,n0+(i+1)*K+k]; faces+=[[q[0],q[1],q[2]],[q[0],q[2],q[3]]]
    du=np.gradient(ring,axis=0); dv=np.roll(ring,-1,1)-np.roll(ring,1,1); n=np.cross(du,dv); mid=ring.mean(1,keepdims=True)
    n[-1]=n[-2]; n/=np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-9)
    if (n*(ring-mid)).sum()<0: n=-n
    faces=np.array(faces); allp=np.vstack([P,ring.reshape(-1,3)]); fn=np.cross(allp[faces[:,1]]-allp[faces[:,0]],allp[faces[:,2]]-allp[faces[:,0]])
    if (fn*n.reshape(-1,3)[faces[:,0]-n0]).sum()<0: faces=faces[:,::-1]
    k=np.clip((np.repeat(ts,K)-bend+.06)/.12,0,1); wx=np.zeros((len(names),R_*K)); wx[names.index(b)]=k; wx[names.index(a)]=1-k
    P=allp; nn=np.vstack([nn,n.reshape(-1,3)]); W=np.hstack([W,wx]); T=np.vstack([T,faces])
idx=np.argsort(-W,axis=0)[:4].T; wt=np.take_along_axis(W.T,idx,1); wt/=wt.sum(1,keepdims=True)
out=dict(bones=[dict(name=n,parent=rig[n]['parent'],head=[round(float(x),4) for x in heads[n]]) for n in names],verts=len(P),height=top)
json.dump(out,open('person.json','w'))
with open('person.bin','wb') as f:
    f.write(np.clip(P*16000,-32767,32767).round().astype('<i2').tobytes()); f.write((nn*127).round().astype('i1').tobytes()); f.write(idx.astype('u1').tobytes())
    w8=np.floor(wt*255).astype(int); w8[:,0]+=255-w8.sum(1); f.write(w8.astype('u1').tobytes()); f.write(T.astype('<u2').tobytes())
print(len(P),len(T),'height',top,'head bone',hd,'neck',heads['neck_01'])
