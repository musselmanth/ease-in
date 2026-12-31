import {WebGLRenderer,Scene,PerspectiveCamera,HemisphereLight,DirectionalLight,BufferGeometry,BufferAttribute,MeshStandardMaterial,SkinnedMesh,Skeleton,Bone,Vector3,Quaternion,Matrix4,Mesh,CylinderGeometry,SphereGeometry,CircleGeometry,Group,Color,PCFShadowMap,ShadowMaterial,BoxGeometry,Uint8BufferAttribute} from 'three';
const v=(x,y,z)=>new Vector3(x,y,z), X=v(1,0,0),Y=v(0,1,0),Z=v(0,0,1);
const q=(axis,deg)=>new Quaternion().setFromAxisAngle(axis,deg*Math.PI/180);
const mix=(a,b,t)=>a+(b-a)*t, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const smooth=t=>t*t*(3-2*t), mj=t=>t*t*t*(10-15*t+6*t*t); // minimum-jerk: how people really move
const frame=(d,n)=>{const y=d.clone().normalize(),x=n.clone().addScaledVector(y,-n.dot(y)).normalize(),z=x.clone().cross(y);return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z))};
const turn=(d0,n0,d1,n1)=>frame(d1,n1).multiply(frame(d0,n0).invert());

export class Body{
  constructor(info,buf,faces,look){
    const n=info.verts;let o=0;const take=(T,c)=>{const a=new T(buf,o,c);o+=a.byteLength;return a};
    const P=Float32Array.from(take(Int16Array,n*3),x=>x/16000),N=Float32Array.from(take(Int8Array,n*3),x=>x/127),I=take(Uint8Array,n*4),Wt=take(Uint8Array,n*4),T=new Uint16Array(faces);
    this.b={};this.bind={};this.tail={};this.names=info.bones.map(b=>b.name);this.parent={};
    const bones=info.bones.map(e=>{const b=new Bone();b.name=e.name;this.b[e.name]=b;this.bind[e.name]=v(...e.head);this.tail[e.name]=v(...e.tail);this.parent[e.name]=e.parent;if(e.parent){this.b[e.parent].add(b);b.position.copy(this.bind[e.name]).sub(this.bind[e.parent])}else b.position.copy(this.bind[e.name]);return b});
    const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(P,3));g.setAttribute('normal',new BufferAttribute(N,3));g.setAttribute('skinIndex',new Uint8BufferAttribute(I,4));g.setAttribute('skinWeight',new Uint8BufferAttribute(Wt,4,true));g.setIndex(new BufferAttribute(T,1));
    const B=this.bind,al=(i,a,c)=>{const d=c.clone().sub(a);return v(P[i*3],P[i*3+1],P[i*3+2]).sub(a).dot(d)/d.lengthSq()};
    const zone=new Float32Array(n*4),isArm=this.names.map(x=>/arm|hand|index|middle|ring|pinky|thumb/.test(x)?1:0),isHead=this.names.map(x=>x=='head'?1:0);
    for(let i=0;i<n;i++){const s=P[i*3]>0?'l':'r';zone[i*4]=al(i,B['upperarm_'+s],B['lowerarm_'+s]);zone[i*4+1]=al(i,B['thigh_'+s],B['calf_'+s]);let a=0,h=0;for(let k=0;k<4;k++){a+=isArm[I[i*4+k]]*Wt[i*4+k]/255;h+=isHead[I[i*4+k]]*Wt[i*4+k]/255}zone[i*4+2]=a;zone[i*4+3]=h}
    g.setAttribute('zone',new BufferAttribute(zone,4));
    this.u={mus:{value:Array.from({length:8},()=>v(0,0,0))},musB:{value:Array.from({length:8},()=>v(0,0,0))},musR:{value:new Float32Array(8)},musF:{value:new Float32Array(8)},glow:{value:0}};
    const m=new MeshStandardMaterial({roughness:.82});m.onBeforeCompile=s=>{Object.assign(s.uniforms,this.u);
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 zone;varying vec4 vZone;varying vec3 vBp;varying vec3 vBn;').replace('#include <begin_vertex>','#include <begin_vertex>\nvZone=zone;vBp=position;vBn=normal;');
      const H=info.bones.find(b=>b.name=='head').head,E0=info.eyes[0][0]>0?info.eyes[0]:info.eyes[1];const c=h=>{const k=new Color(h);return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`};
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vZone;varying vec3 vBp;varying vec3 vBn;uniform vec3 mus[8];uniform vec3 musB[8];uniform float musR[8];uniform float musF[8];uniform float glow;').replace('#include <color_fragment>',`
      vec3 col=${c(look.skin)};float ay=vBp.y;bool arm=vZone.z>.5;
      bool shirt=arm?vZone.x<${info.sleeve}:(ay>${(info.waist-.035).toFixed(3)}&&vZone.w<.5&&ay-.55*(vBp.z-(${info.neck[2].toFixed(3)}))-1.6*max(0.,.055-abs(vBp.x))*step(0.,vBp.z-(${info.neck[2].toFixed(3)}))*-1.<${(info.neck[1]+.012).toFixed(3)});
      bool shorts=!arm&&ay<=${(info.waist-.035).toFixed(3)}&&vZone.y<${info.hem};
      if(shirt)col=${c(look.shirt)};if(shorts)col=${c(look.shorts)};
      if(ay<${(info.shoe+.012).toFixed(3)}&&!arm)col=${c(look.shoe)};if(ay<.020&&!arm)col=vec3(.86,.88,.85);
      if(vZone.w>.4){vec3 h=(vBp-vec3(0.,${H[1]},${H[2]}))/${info.hs.toFixed(4)};float line=-.012+${look.long?'.118':'.121'}*smoothstep(-.045,.085,h.z);
        if(h.y>line&&!(abs(h.x)>.066&&length(vec2((h.z-(${info.ear[1].toFixed(4)}))/.027,(h.y-(${info.ear[0].toFixed(4)}))/.036))<1.))col=${c(look.hair)};
        float bx=(abs(vBp.x)-(${E0[0].toFixed(4)})-.003),by=vBp.y-(${E0[1].toFixed(4)})-.0225+bx*bx*9.;if(abs(bx)<.0175&&abs(by)<.0036*(1.-.35*bx/.0175)&&vBp.z>${(E0[2]-.02).toFixed(4)})col=mix(col,${c(look.hair)},.85);
        float mx=abs(vBp.x),my=vBp.y-(${E0[1].toFixed(4)})+.0665;if(mx<.021&&abs(my-mx*mx*4.)<.0042*(1.-mx/.026)&&vBp.z>${(E0[2]).toFixed(4)})col=mix(col,vec3(.55,.2,.17),.55);}
      float g=0.;for(int i=0;i<8;i++){if(musR[i]<=0.)continue;vec3 a=mus[i],b=musB[i],p=vBp;p.x=abs(p.x);vec3 d=b-a;float t=clamp(dot(p-a,d)/max(dot(d,d),1e-5),0.,1.);float r=musR[i]*(.55+.45*sin(3.1416*clamp(t*.9+.05,0.,1.)));float k=1.-smoothstep(r*.72,r,length(p-a-d*t));k*=smoothstep(-.05,.3,vBn.z*musF[i]);g=max(g,k);}
      col=mix(col,vec3(.80,.10,.07),g*glow);diffuseColor.rgb=col;`)};
    this.mesh=new SkinnedMesh(g,m);this.mesh.castShadow=this.mesh.receiveShadow=true;this.mesh.frustumCulled=false;this.mesh.add(this.b.Root);this.mesh.bind(new Skeleton(bones));
    for(const e of info.eyes){const w=new Mesh(new SphereGeometry(e[3]*.98,16,12),new MeshStandardMaterial({color:0xf4f1ec,roughness:.35}));w.position.set(e[0],e[1],e[2]).sub(B.head);const p=new Mesh(new SphereGeometry(e[3]*.52,12,10),new MeshStandardMaterial({color:0x2b1c14,roughness:.3}));p.position.z=e[3]*.56;w.add(p);this.b.head.add(w)}
    if(look.long){const bun=new Mesh(new SphereGeometry(.04*info.hs,24,18),new MeshStandardMaterial({color:look.hair,roughness:.85}));bun.position.set(0,.125*info.hs,-.10*info.hs);bun.castShadow=true;this.b.head.add(bun)}
    this.R={};this.len=(a,b)=>B[a].distanceTo(B[b]);
  }
  // World rotation for a bone, and where it ends up.
  set(n,r){this.R[n]=r}
  rot(n){return this.R[n]??(this.parent[n]?this.rot(this.parent[n]):new Quaternion())}
  at(n){if(n=='pelvis')return this.pelvis.clone();const p=this.parent[n];return this.bind[n].clone().sub(this.bind[p]).applyQuaternion(this.rot(p)).add(this.at(p))}
  // The point of a bone's rest-space position after posing.
  carry(n,p){return p.clone().sub(this.bind[n]).applyQuaternion(this.rot(n)).add(this.at(n))}
  begin(pos){this.R={};this.pelvis=pos}
  ik(a,b,end,target,pole,bindPole){const A=this.at(a),L1=this.len(a,b),L2=this.len(b,end),d=target.clone().sub(A);let D=Math.min(d.length(),(L1+L2)*.998);d.normalize();const along=(L1*L1-L2*L2+D*D)/(2*D),h=Math.sqrt(Math.max(0,L1*L1-along*along)),p=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();
    const M=A.clone().addScaledVector(d,along).addScaledVector(p,h),E=A.clone().addScaledVector(d,D),B=this.bind,u0=B[b].clone().sub(B[a]),l0=B[end].clone().sub(B[b]),s0=B[end].clone().sub(B[a]),h0=bindPole.clone().cross(s0).normalize(),h1=p.clone().cross(d).normalize();
    this.set(a,turn(u0,h0,M.clone().sub(A),h1));this.set(b,turn(l0,h0,E.clone().sub(M),h1));return E}
  leg(s,ankle,yaw,pitch=0,out=0,front=null){const sg=s=='l'?1:-1,B=this.bind,f0=B['ball_'+s].clone().sub(B['foot_'+s]).setY(0).normalize();const f=v(Math.sin(yaw*Math.PI/180)*sg,0,Math.cos(yaw*Math.PI/180)),k=v(Math.sin((yaw+out)*Math.PI/180)*sg,0,Math.cos((yaw+out)*Math.PI/180));
    this.ik('thigh_'+s,'calf_'+s,'foot_'+s,ankle,front??k,f0);this.set('foot_'+s,q(v(f.z,0,-f.x),pitch).multiply(turn(Y,f0,Y,f)));this.set('ball_'+s,turn(Y,f0,Y,f))}
  arm(s,wrist,pole,fingers,palm,curl=1,lift=null){const sg=s=='l'?1:-1,B=this.bind,S='upperarm_'+s,E='lowerarm_'+s,H='hand_'+s;
    // The shoulder blade helps once the arm goes above about 30 degrees.
    const chest=this.rot('spine_03'),up=wrist.clone().sub(this.at(S)).normalize().dot(v(0,1,0).applyQuaternion(chest)),e=lift??(clamp((up+.55)/1.5)*26);
    this.set('clavicle_'+s,chest.clone().multiply(q(Z,sg*e)));
    const bp=B[E].clone().sub(B[S].clone().add(B[H]).multiplyScalar(.5));this.ik(S,E,H,wrist,pole,bp);
    const f0=B['middle_01_'+s].clone().sub(B[H]),p0=B['index_01_'+s].clone().sub(B[H]).cross(B['pinky_01_'+s].clone().sub(B[H])).normalize().multiplyScalar(-sg);
    const hr=turn(f0,p0,fingers,palm);this.set(H,hr);
    // Turning the palm twists the whole forearm, not just the wrist.
    const ax=B[H].clone().sub(B[E]).normalize(),rel=this.R[E].clone().invert().multiply(hr);let tw=2*Math.atan2(rel.x*ax.x+rel.y*ax.y+rel.z*ax.z,rel.w);if(tw>Math.PI)tw-=2*Math.PI;if(tw<-Math.PI)tw+=2*Math.PI;this.set(E,this.R[E].clone().multiply(new Quaternion().setFromAxisAngle(ax,tw*.5)));
    const k0=f0.clone().normalize().cross(p0).normalize();for(const f of['index','middle','ring','pinky'])[62,88,52].forEach((a,i)=>{const nn=`${f}_0${i+1}_${s}`;this.set(nn,this.rot(this.parent[nn]).clone().multiply(q(k0,a*curl)))});
    [22,30,38].forEach((a,i)=>{const nn=`thumb_0${i+1}_${s}`;this.set(nn,this.rot(this.parent[nn]).clone().multiply(q(f0.clone().normalize(),sg*a*curl*.55)).multiply(q(k0,a*curl*.5)))});
    this.palm??={};this.palm[s]=B[H].clone().addScaledVector(f0,.92).addScaledVector(p0,.028).sub(B[H]).applyQuaternion(hr).add(this.at(H))}
  trunk(pitch,bend=[0,0,0],neck=0,head=0){this.set('pelvis',q(X,pitch));let a=pitch;['spine_01','spine_02','spine_03'].forEach((n,i)=>{a+=bend[i];this.set(n,q(X,a))});this.set('neck_01',q(X,a+neck));this.set('head',q(X,a+neck+head))}
  end(){for(const n of this.names){const p=this.parent[n];this.b[n].quaternion.copy(p?this.rot(p).clone().invert().multiply(this.rot(n)):this.rot(n))}const r=this.b.pelvis;r.position.copy(this.pelvis)}
  muscles(list,glow){const M=MUS(this.bind);let i=0;for(const n of list)for(const m of M[n]){this.u.mus.value[i].copy(m[0]);this.u.musB.value[i].copy(m[1]);this.u.musR.value[i]=m[2];this.u.musF.value[i]=m[3];i++}for(;i<8;i++)this.u.musR.value[i]=0;this.u.glow.value=glow}
}
const MUS=B=>{const t=B.thigh_l,k=B.calf_l,s=B.upperarm_l,e=B.lowerarm_l,L=(a,b,x,dx,dy,dz)=>a.clone().lerp(b,x).add(v(dx,dy,dz));return{
  quads:[[L(t,k,.12,.0,0,.07),L(t,k,.88,0,0,.055),.085,1]],glutes:[[v(.085,t.y+.05,-.11),v(.10,t.y-.06,-.10),.105,-1]],hamstrings:[[L(t,k,.22,0,0,-.07),L(t,k,.92,0,0,-.05),.08,-1]],
  shoulders:[[L(s,e,-.05,.02,.03,.02),L(s,e,.42,.03,.0,.0),.075,.0]],triceps:[[L(s,e,.2,0,0,-.05),L(s,e,.85,0,0,-.04),.055,-1]],chest:[[v(.035,s.y-.085,.10),v(.14,s.y-.045,.06),.105,1]],lats:[[v(.13,s.y-.10,-.07),v(.08,s.y-.31,-.085),.112,-1]],biceps:[[L(s,e,.25,0,0,.045),L(s,e,.85,0,0,.04),.055,1]],lowerBack:[[v(.035,1.0,-.1),v(.04,1.2,-.11),.05,-1]]}};

const metal=()=>new MeshStandardMaterial({color:0x35443f,roughness:.5,metalness:.25});
export function dumbbell(r=.058,w=.05,g=.13){const d=new Group(),grip=new Mesh(new CylinderGeometry(.015,.015,g+.02,16),new MeshStandardMaterial({color:0xF5B82E,roughness:.5}));grip.rotation.z=Math.PI/2;d.add(grip);for(const s of[-1,1]){const h=new Mesh(new CylinderGeometry(r,r,w,8),metal());h.rotation.z=Math.PI/2;h.rotation.x=Math.PI/8;h.position.x=s*(g/2+w/2);d.add(h)}d.traverse(o=>{o.castShadow=true});return d}

/* Each move is a function from depth (0 to 1) to a pose. Times are seconds: lower, pause, lift, pause. */
export const MOVES={
  machine:{name:'Chest press machine',muscles:['chest','triceps'],tempo:[2,.3,1.3,.4],mid:.74,far:4.4,
    props:b=>{const g=new Group(),pad=new MeshStandardMaterial({color:0x26352f,roughness:.75}),steel=new MeshStandardMaterial({color:0x8fa39a,roughness:.45,metalness:.3}),pin=new MeshStandardMaterial({color:0xF5B82E,roughness:.5});
      const box=(w,h,d,x,y,z,m,rx=0,to=g)=>{const o=new Mesh(new BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.rotation.x=rx;o.castShadow=o.receiveShadow=true;to.add(o);return o};
      const k=b.k;box(.36,.07,.40,0,.435*k,.03,pad);box(.30,.70,.07,0,.86*k,-.172*k,pad,-.10);box(.07,.40,.07,0,.2,.0,steel);box(.07,.06,.95,0,.03,-.22,steel);box(.60,.06,.07,0,.03,.2,steel);box(.62,.05,.07,0,.03,-.68,steel);
      for(const x of[-.17,.17])box(.05,1.72,.05,x,.88,-.68,steel);box(.40,.05,.08,0,1.74,-.68,steel);
      // The stack: plates above the pin ride up with the handles.
      const low=new Group(),up=new Group();g.add(low,up);for(let i=0;i<9;i++)box(.27,.052,.12,0,.10+i*.060,-.68,i<4?steel:pad,0,i<4?low:up);box(.10,.018,.03,0,.318,-.605,pin,0,up);box(.02,1.1,.02,0,1.15,-.68,steel,0,up);
      const arms=[1,-1].map(s=>{const a=new Group();a.position.set(s*.40,1.62*k,-.40);box(.045,1,.045,0,-.5,0,steel,0,a);g.add(a);return a}),grips=[1,-1].map(()=>{const o=new Mesh(new CylinderGeometry(.016,.016,.15,16),pin);o.castShadow=true;g.add(o);return o});box(.86,.05,.05,0,1.62*k,-.40,steel);box(.05,.05,.30,0,1.62*k,-.54,steel);
      return[g,{arms,grips,up}]},
    pose(b,t,[g,m]){const B=b.bind,u=1-t,seat=.47*b.k,off=B.thigh_l.clone().sub(B.pelvis),lean=-6;
      b.begin(v(0,seat+.095*b.k,-.075));b.trunk(lean,[0,0,-1],1,3);
      for(const s of['l','r']){const q1=s=='l'?1:-1;b.leg(s,v(q1*.17*b.k,B.foot_l.y,.36*b.k),10,0,2)}
      const sh=b.at('spine_03').y+(B.upperarm_l.y-B.spine_03.y)-.10*b.k,S=B.upperarm_l,L=b.len('upperarm_l','lowerarm_l')+b.len('lowerarm_l','hand_l');
      ['l','r'].forEach((s,i)=>{const q1=i?-1:1,z0=b.at('upperarm_'+s).z;const w=v(q1*mix(S.x+.13*b.k,S.x+.045,u),sh+.01,z0+mix(.10*b.k,L*.955,smooth(u)*.35+u*.65));
        b.arm(s,w,v(q1*1,-.62,-.35),v(-q1*.05,.10,1),v(-q1*.12,-1,.1),.95,2);const p=b.palm[s];m.grips[i].position.copy(p);m.grips[i].quaternion.setFromUnitVectors(Y,v(1,0,-q1*.12).normalize());
        const a=m.arms[i],end=p.clone().add(v(q1*.085,0,0)),d=end.clone().sub(a.position);a.quaternion.setFromUnitVectors(v(0,-1,0),d.clone().normalize());a.scale.set(1,d.length(),1)});
      m.up.position.y=.30*u+.0}},
  pulldown:{name:'Lat pulldown',muscles:['lats','biceps'],tempo:[1.3,.35,2.1,.5],view:148,mid:.98,far:5.3,cz:.16,
    props:b=>{const g=new Group(),pad=new MeshStandardMaterial({color:0x26352f,roughness:.75}),steel=new MeshStandardMaterial({color:0x8fa39a,roughness:.45,metalness:.3}),pin=new MeshStandardMaterial({color:0xF5B82E,roughness:.5}),k=b.k;
      const box=(w,h,d,x,y,z,m,to=g)=>{const o=new Mesh(new BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;to.add(o);return o};
      const rod=(r,l,m,to=g)=>{const o=new Mesh(new CylinderGeometry(r,r,l,16),m);o.castShadow=true;to.add(o);return o};
      box(.34,.07,.36,0,.445*k,-.02,pad);box(.07,.41,.07,0,.205,0,steel);box(.07,.05,1.0,0,.025,.36,steel);box(.6,.05,.07,0,.025,-.12,steel);box(.62,.05,.07,0,.025,.84,steel);
      // Two rollers hold the thighs down, so the weight can't lift you off the seat.
      const post=box(.05,.62*k,.05,0,.33*k,.40,steel);const roll=rod(.052,.50,pad);roll.rotation.z=Math.PI/2;roll.position.set(0,.690*k,.235);box(.05,.05,.20,0,.655*k,.32,steel);
      for(const x of[-.16,.16])box(.045,2.12,.045,x,1.08,.84,steel);box(.37,.05,.07,0,2.13,.84,steel);box(.05,.05,.72,0,2.13,.50,steel);
      const wheel=rod(.05,.03,pad);wheel.rotation.z=Math.PI/2;wheel.position.set(0,2.08,.17);
      const low=new Group(),up=new Group();g.add(low,up);for(let i=0;i<11;i++)box(.25,.050,.11,0,.09+i*.058,.84,i<5?steel:pad,i<5?low:up);box(.10,.018,.03,0,.352,.77,pin,up);box(.018,.88,.018,0,1.15,.84,steel,up);
      const bar=new Group();g.add(bar);const mid=rod(.0145,.78,pin,bar);mid.rotation.z=Math.PI/2;for(const x of[-1,1]){const e=rod(.0145,.17,pin,bar);e.position.set(x*.463,-.036,0);e.rotation.z=Math.PI/2-x*.45}
      const cable=rod(.005,1,steel);return[g,{up,bar,cable}]},
    pose(b,t,[g,m]){const B=b.bind,k=b.k,seat=.48*k,lean=-mix(5,15,smooth(t));
      b.begin(v(0,seat+.095*k,-.045));b.trunk(lean,[0,mix(1,-2,t),mix(1,-4,t)],mix(-2,6,t),mix(-10,2,t));
      for(const s of['l','r'])b.leg(s,v((s=='l'?1:-1)*.15*k,B.foot_l.y,.33*k),8,0,2);
      const L=b.len('upperarm_l','lowerarm_l')+b.len('lowerarm_l','hand_l'),x=.315*k;
      // The shoulder blades drop first, then the elbows come down to the ribs.
      const drop=mix(27,-3,smooth(clamp(t*1.5)));const c0=b.at('spine_03'),sh=c0.y+(B.upperarm_l.y-B.spine_03.y);
      const y=mix(sh+L+.105*k,sh+.075*k,t),z=mix(.135,.185*k,Math.sin(Math.PI*t)*.25+t*.75);
      for(const s of['l','r']){const q1=s=='l'?1:-1;b.arm(s,v(q1*x,y-.075,z-.018),v(q1*mix(.8,.75,t),-1,mix(.35,-.55,t)),v(q1*.10,1,mix(.05,.22,t)),v(0,mix(-.05,-.22,t),1),1,drop)}
      const p=b.palm.l.clone().add(b.palm.r).multiplyScalar(.5);m.bar.position.copy(p);const top=v(0,2.04,.17),d=top.clone().sub(p);m.cable.position.copy(p).addScaledVector(d,.5);m.cable.scale.set(1,d.length(),1);m.cable.quaternion.setFromUnitVectors(Y,d.normalize());m.up.position.y=.50*t}},
  pushup:{name:'Push-up',muscles:['chest','triceps'],tempo:[1.9,.2,1.1,.5],mid:.36,far:5.1,cz:-.16,props:()=>[],
    pose(b,t){const B=b.bind,off=B.thigh_l.clone().sub(B.pelvis),L=b.len('upperarm_l','lowerarm_l')+b.len('lowerarm_l','hand_l'),leg=b.len('thigh_l','calf_l')+b.len('calf_l','foot_l');
      // One straight line from ankles to shoulders, turning about the toes.
      const reach=B.upperarm_l.y-B.thigh_l.y+leg*.998,ank=v(0,.115*b.k,-.86*b.k),high=mix(L*.985+.045,.205*b.k,t),a=Math.asin((high-ank.y)/reach),p=90-a*180/Math.PI,up=v(0,Math.sin(a),Math.cos(a)),front=v(0,-Math.cos(a),Math.sin(a));
      const hip=ank.clone().addScaledVector(up,leg*.998),r=v(0,off.y,off.z).applyQuaternion(q(X,p));b.begin(v(0,hip.y-r.y,hip.z-r.z));b.trunk(p,[0,0,0],-4,-8);
      for(const s of['l','r']){const g=s=='l'?1:-1;b.leg(s,v(g*.10*b.k,ank.y,ank.z),2,62,0,front);const w=v(g*.265*b.k,.045,ank.z+Math.cos(Math.asin((L*.985+.045-ank.y)/reach))*reach-.03);
        b.arm(s,w,v(g*.75,.25,-1),v(g*.08,0,1),v(0,-1,0),.06,0)}}},
  squat:{name:'Goblet squat',muscles:['quads','glutes'],tempo:[2,.35,1.3,.7],props:b=>{const d=dumbbell(.075,.06,.13);d.rotation.z=Math.PI/2;return[d]},
    pose(b,t,[db]){const B=b.bind,sh=b.len('calf_l','foot_l'),th=b.len('thigh_l','calf_l'),yaw=24,ax=.19*b.k,ay=B.foot_l.y,az=-.03;
      // Hips go back a touch before the knees, and the two finish together.
      const hipT=smooth(clamp(t*1.06)),thigh=mix(4,92,hipT)*Math.PI/180,shin=mix(3,33,t)*Math.PI/180,c=Math.cos(yaw*Math.PI/180);
      const y=ay+sh*Math.cos(shin)+th*Math.cos(thigh),z=az+c*(sh*Math.sin(shin)-th*Math.sin(thigh)),off=B.thigh_l.clone().sub(B.pelvis);
      const lean=mix(1,31,smooth(t));const r=v(0,off.y,off.z).applyQuaternion(q(X,lean));
      b.begin(v(0,y-r.y,z-r.z));b.trunk(lean,[mix(0,3,t),mix(0,-3,t),mix(0,-3,t)],mix(0,-9,t),mix(0,-11,t));
      for(const s of['l','r']){const g=s=='l'?1:-1;b.leg(s,v(g*ax,ay,az),yaw,0,4)}
      const ch=b.rot('spine_03'),top=b.carry('spine_03',v(0,B.upperarm_l.y-.03,B.spine_03.z+.232*b.k)),upv=v(0,1,.10).applyQuaternion(q(X,lean*.55)).normalize();
      db.position.copy(top).addScaledVector(upv,-.085);db.quaternion.setFromUnitVectors(X,upv);
      for(const s of['l','r']){const g=s=='l'?1:-1;const w=top.clone().add(v(g*.105,-.075,-.045).applyQuaternion(ch));b.arm(s,w,v(g*.42,-1,-.1).applyQuaternion(ch),v(-g*.42,.78,.42).applyQuaternion(ch),v(-g*.75,.05,.35).applyQuaternion(ch),.34,2)}}},
  rdl:{name:'Dumbbell Romanian deadlift',muscles:['hamstrings','glutes'],tempo:[2.2,.3,1.4,.6],props:()=>[dumbbell(),dumbbell()],
    pose(b,t,d){const B=b.bind,ay=B.foot_l.y,az=-.03,sh=b.len('calf_l','foot_l'),th=b.len('thigh_l','calf_l'),off=B.thigh_l.clone().sub(B.pelvis);
      // The hips travel back, the shins stay nearly upright, and the back keeps its shape.
      const pitch=mix(0,74,t),thigh=mix(3,27,smooth(t))*Math.PI/180,shin=mix(2,3,t)*Math.PI/180,y=ay+sh*Math.cos(shin)+th*Math.cos(thigh),z=az+sh*Math.sin(shin)-th*Math.sin(thigh)-mix(0,.045,t);
      const r=v(0,off.y,off.z).applyQuaternion(q(X,pitch));b.begin(v(0,y-r.y,z-r.z));b.trunk(pitch,[0,-1*t,-3*t],mix(0,-7,t),mix(2,-12,t));
      for(const s of['l','r']){const g=s=='l'?1:-1;b.leg(s,v(g*.115*b.k,ay,az),8,0,0);
        const S=b.at('upperarm_'+s),L=(b.len('upperarm_l','lowerarm_l')+b.len('lowerarm_l','hand_l'))*.985,zt=mix(S.z+.02,az+.155,smooth(clamp(t*1.6))),xw=g*mix(.245,.185,smooth(t))*b.k,dy=Math.sqrt(Math.max(.01,L*L-(zt-S.z)**2-(xw-S.x)**2));
        const w=v(xw,S.y-dy,zt),dir=w.clone().sub(S).normalize(),turnIn=smooth(clamp(t*1.5));
        b.arm(s,w,v(g*.5,0,-1),dir,v(-g*mix(1,.35,turnIn),0,-mix(.15,1,turnIn)),1,0);const i=d[g>0?0:1];i.position.copy(b.palm[s]);const a=v(-g*mix(1,.35,turnIn),0,-mix(.15,1,turnIn)).normalize().cross(dir).normalize();i.quaternion.setFromUnitVectors(X,a)}}},
  press:{name:'Standing shoulder press',muscles:['shoulders','triceps'],tempo:[1.8,.25,1.2,.4],far:5.7,mid:1.04,props:()=>[dumbbell(),dumbbell()],
    pose(b,t,d){const B=b.bind,ay=B.foot_l.y,az=-.03,u=1-t,off=B.thigh_l.clone().sub(B.pelvis);b.begin(v(0,B.pelvis.y-.006,az+.005));b.trunk(-1,[0,-1*u,-2.5*u],mix(-1,2,u),0);
      for(const s of['l','r']){const g=s=='l'?1:-1;b.leg(s,v(g*.15*b.k,ay,az),12,0,0);const S=B.upperarm_l,L=b.len('upperarm_l','lowerarm_l')+b.len('lowerarm_l','hand_l');
        const base=b.at('spine_03'),rise=smooth(u);const w=v(g*mix(S.x+.13,S.x+.012,smooth(clamp(u*1.05)))*1,mix(S.y+.10,S.y+L*1.045,u),base.z+mix(.105,.045,u));
        const pole=v(g*1,mix(-.9,-.15,u),mix(.55,.35,u));b.arm(s,w,pole,v(-g*.06,1,mix(-.05,-.12,u)),v(-g*mix(.35,.12,u),.0,1),1);const i=d[g>0?0:1];i.position.copy(b.palm[s]);i.quaternion.setFromUnitVectors(X,v(1,0,mix(.35,.1,u)*g).normalize())}}}};

export function depth(m,time){const [a,p,c,r]=m.tempo,T=a+p+c+r,s=time%T;if(s<r)return{t:0,work:.35,phase:'top'};let x=s-r;if(x<a)return{t:mj(x/a),work:.75,phase:'down'};x-=a;if(x<p)return{t:1,work:.95,phase:'hold'};x-=p;const k=x/c;return{t:1-mj(Math.pow(k,1.08)),work:1,phase:'up'}}

export async function start(canvas,opt){
  const look={male:{skin:0xc98d68,shirt:0xe9ece6,shorts:0x25425c,shoe:0x1d2b31,hair:0x2a1a14},female:{skin:0x8d5a3f,shirt:0xe9ece6,shorts:0x25425c,shoe:0x1d2b31,hair:0x1c1210,long:true}}[opt.sex];
  const [info,buf,faces]=await Promise.all([opt.info??fetch(opt.sex+'.json').then(r=>r.json()),opt.buf??fetch(opt.sex+'.bin').then(r=>r.arrayBuffer()),opt.faces??fetch('faces.bin').then(r=>r.arrayBuffer())]);
  const r=new WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});r.shadowMap.enabled=true;r.shadowMap.type=PCFShadowMap;
  const sc=new Scene(),cam=new PerspectiveCamera(26,1,.1,20);sc.add(new HemisphereLight(0xffffff,0x9db5aa,1.7));const sun=new DirectionalLight(0xffffff,2.0);sun.position.set(1.6,3.4,2.2);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-1.3,right:1.3,top:2.2,bottom:-.6,near:.5,far:8});sun.shadow.bias=-.0006;sun.shadow.normalBias=.02;sun.shadow.radius=5;sc.add(sun);
  const floor=new Mesh(new CircleGeometry(1.05,64),new MeshStandardMaterial({color:0xcfdcd4,roughness:1}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;sc.add(floor);
  const body=new Body(info,buf,faces,look);body.k=info.height/1.744;sc.add(body.mesh);
  const st={yaw:opt.yaw??-55,tilt:opt.tilt??8,time:0,move:null,props:[],auto:true};
  const api={state:st,setMove(k){st.props.forEach(p=>p.isObject3D&&sc.remove(p));st.move=MOVES[k];st.props=st.move.props(body);st.props.forEach(p=>p.isObject3D&&sc.add(p));st.time=0},
    size(w,h,dpr=1){r.setPixelRatio(dpr);r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()},
    draw(t,glow){st.move.pose(body,t,st.props);body.end();body.muscles(st.move.muscles,glow);const a=st.yaw*Math.PI/180,e=st.tilt*Math.PI/180,D=opt.dist??(st.move.far??4.6),c=v(0,opt.mid??(st.move.mid??.84)*body.k,(st.move.cz??0)*body.k);cam.position.set(c.x+D*Math.sin(-a)*Math.cos(e),c.y+D*Math.sin(e),c.z+D*Math.cos(a)*Math.cos(e));cam.lookAt(c);r.render(sc,cam)},
    tick(dt){st.time+=dt;const d=depth(st.move,st.time);this.draw(d.t,d.work);return d}};
  return api}
