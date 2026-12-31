"""Turns the CC0 MakeHuman base body into one small clothed, jointed figure."""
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
sex=sys.argv[1] if len(sys.argv)>1 else 'male'
mixes={'male':[('macrodetails/caucasian-male-young',.5),('macrodetails/african-male-young',.25),('macrodetails/asian-male-young',.25),('macrodetails/universal-male-young-averagemuscle-averageweight',.45),('macrodetails/universal-male-young-maxmuscle-averageweight',.55)],
'female':[('macrodetails/caucasian-female-young',.5),('macrodetails/african-female-young',.25),('macrodetails/asian-female-young',.25),('macrodetails/universal-female-young-averagemuscle-averageweight',.5),('macrodetails/universal-female-young-maxmuscle-averageweight',.5)]}
for t,w in mixes[sex]: V=V+w*target(t)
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
ar=np.where(P[:,0]>0,along(P,heads['upperarm_l'],heads['lowerarm_l']),along(P,heads['upperarm_r'],heads['lowerarm_r']))
arm=w(*[n for n in names if any(k in n for k in('upperarm','lowerarm','hand','index','middle','ring','pinky','thumb'))])>.5
leg=w('thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r','ball_l','ball_r')
waist=heads['spine_01'][1]+.03
HEM=.62; SLEEVE=.52; neck=heads['neck_01']
shorts=((P[:,1]<waist-.035)&(tl<HEM)&~arm)
collar=P[:,1]-.55*(P[:,2]-neck[2])+1.6*np.maximum(0,.055-np.abs(P[:,0]))*(P[:,2]>neck[2]) < neck[1]+.012
shirt=(P[:,1]>=waist-.035)&~arm&collar&(w('head')<.3)|(arm&(ar<SLEEVE))
shoe=P[:,1]<heads['foot_l'][1]+.0
def smooth(mask,n,k=.5):
    global P
    ids=np.where(mask)[0]
    for _ in range(n):
        A=P.copy()
        for i in ids: A[i]=P[i]*(1-k)+k*P[nb[i]].mean(0)
        P=A
smooth(shirt&~arm,26); smooth(shorts,14); smooth(shoe,40,.7)
# Clothes don't show every detail of a chest.
for side in(-1,1):
    c=np.where(shirt&~arm&(P[:,0]*side>.03)&(P[:,1]>neck[1]-.32)&(P[:,1]<neck[1]-.1))[0]; a=P[c[np.argmax(P[c,2])]]
    smooth(shirt&~arm&(np.linalg.norm(P-a,axis=1)<(.05 if sex=='male' else .042)),140,.8)
nn=normals(P); off=np.zeros(len(P))
edge=np.clip((neck[1]+.012-(P[:,1]-.55*(P[:,2]-neck[2])+1.6*np.maximum(0,.055-np.abs(P[:,0]))*(P[:,2]>neck[2])))/.03,.12,1); off[shirt]=.010; off[shorts]=.013+.016*np.clip(tl[shorts],0,1); off[arm&shirt]=.006+.010*np.clip(ar[arm&shirt],0,1); off[shoe]=.013
hd=heads['head']; h=P-hd; top=P[:,1].max()
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
sc=(top-hd[1])/.154
_e=h/sc; _m=(_e[:,0]>.076)&(_e[:,1]>-.02)&(_e[:,1]<.07)&(w('head')>.6); EZ=float(np.median(_e[_m,2])); EY=float((_e[_m,1].min()+_e[_m,1].max())/2); print('ear',EZ,EY,_m.sum())
line=(-.012+(.121 if sex=='male' else .118)*ss(-.045,.085,h[:,2]/sc)+.012)*sc-.012*sc
hair=(w('head')>.5)&(h[:,1]>line)&~((np.abs(h[:,0])>.066*sc)&(((h[:,2]/sc-EZ)/.027)**2+((h[:,1]/sc-EY)/.036)**2<1))
off[hair]=.003+.013*np.clip((h[:,1]-line)[hair]/(.06*sc),0,1); off[shirt&(P[:,1]<waist+.08)]+=.007; off[shirt&~arm]*=edge[shirt&~arm]
P=P+nn*off[:,None]; smooth(hair,3)
# A sole that sticks out a little and sits flat.
sole=shoe&(P[:,1]<.032); fl=nn.copy(); fl[:,1]=0; P=P+np.where(sole,.006,0)[:,None]*fl; low=shoe&(nn[:,1]<-.35)&(P[:,1]<.04); P[low,1]=0
nn=normals(P)
idx=np.argsort(-W,axis=0)[:4].T; wt=np.take_along_axis(W.T,idx,1); wt/=wt.sum(1,keepdims=True)
# eyes
extra=[]
for n in('helper-l-eye','helper-r-eye'):
    ids=np.unique(np.array(G[n]).ravel()); c=S(V[ids]); extra.append([*c.mean(0),(c.max(0)-c.min(0)).max()/2])
region=np.zeros(len(P),np.uint8); region[shirt]=1; region[shorts]=2; region[shoe]=3; region[hair]=4
np.savez(f'{sex}.npz',P=P,T=T)
out=dict(bones=[dict(name=n,parent=rig[n]['parent'],head=[round(float(x),4) for x in heads[n]],tail=[round(float(x),4) for x in tails[n]]) for n in names],eyes=[[round(float(x),4) for x in e] for e in extra],verts=len(P),tris=len(T),waist=waist,hem=HEM,sleeve=SLEEVE,neck=neck.tolist(),shoe=float(heads['foot_l'][1]),height=float(P[:,1].max()),hs=float(sc),ear=[EY,EZ])
json.dump(out,open(f'{sex}.json','w'))
with open(f'{sex}.bin','wb') as f:
    f.write(np.clip(P*16000,-32767,32767).round().astype('<i2').tobytes()); f.write((nn*127).round().astype('i1').tobytes()); f.write(idx.astype('u1').tobytes())
    w8=np.floor(wt*255).astype(int); w8[:,0]+=255-w8.sum(1); f.write(w8.astype('u1').tobytes())
open('faces.bin','wb').write(T.astype('<u2').tobytes())
print(sex,len(P),len(T),'height',P[:,1].max(),'regions',np.bincount(region)); print({k:np.round(heads[k],2).tolist() for k in('pelvis','spine_01','neck_01','head','thigh_l','calf_l','foot_l','ball_l','upperarm_l','lowerarm_l','hand_l','middle_01_l')})
