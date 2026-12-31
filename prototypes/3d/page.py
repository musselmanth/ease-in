import base64,json,re
b=lambda f:base64.b64encode(open(f,'rb').read()).decode()
js=open('iife.js').read().replace('</script','<\\/script')
html='''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>3D exercise preview</title><meta name="claude:search" content="A preview of turnable 3D exercise demonstrations. A person does a chest press on a machine, a lat pulldown, a push-up, a goblet squat, a dumbbell Romanian deadlift and a standing shoulder press. Drag to turn, pick a view, slow it down, or switch between a man and a woman. Working muscles glow red."><style>
:root{--bg:#eef3ef;--text:#14312a;--muted:#5a6f68;--line:#cbd8d1;--green:#1d6b57;--card:#fff;--stage:#dce7e1;--pin:#f5b82e}
@media(prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#10201b;--text:#e9f1ec;--muted:#9db3aa;--line:#2f463e;--green:#66c5a8;--card:#1a2e27;--stage:#29443b}}

:root[data-theme=dark]{--bg:#10201b;--text:#e9f1ec;--muted:#9db3aa;--line:#2f463e;--green:#66c5a8;--card:#1a2e27;--stage:#29443b}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:1.0625rem/1.45 system-ui,sans-serif}main{max-width:34rem;margin:0 auto;padding:1rem 1rem 2.5rem}
h1{font-size:1.6rem;line-height:1.15;margin:.25rem 0 .75rem}canvas{display:block;width:100%;border-radius:1rem;background:var(--stage);touch-action:pan-y;cursor:grab}
.row{display:flex;flex-wrap:wrap;gap:.5rem;margin:.75rem 0 0}button{font:inherit;font-size:.95rem;font-weight:600;min-height:2.75rem;padding:.4rem .9rem;border:1.5px solid var(--line);border-radius:.8rem;background:var(--card);color:var(--text)}
button[aria-pressed=true]{background:var(--green);border-color:var(--green);color:var(--bg)}.cue{min-height:1.5em;margin:.75rem 0 0;font-weight:650}h2{font-size:1rem;margin:1.1rem 0 0}p.hint{color:var(--muted);margin:.4rem 0 0;font-size:.95rem}
button:focus-visible{outline:3px solid var(--pin);outline-offset:2px}</style></head><body><main><h1 id="name">Loading</h1><canvas id="c" aria-label="A person doing the exercise. Drag to turn."></canvas><p class="cue" id="cue" aria-hidden="true"></p><p class="hint">Drag the picture left or right to turn it.</p>
<div class="row" id="moves"></div><h2>See it from</h2><div class="row" id="views"></div><h2>Speed</h2><div class="row" id="speed"></div><h2>Person</h2><div class="row" id="who"></div></main>
<script>'''+js+'''</script><script type="module">
const D={faces:"'''+b('faces.bin')+'''",male:{info:'''+open('male.json').read()+''',b:"'''+b('male.bin')+'''"},female:{info:'''+open('female.json').read()+''',b:"'''+b('female.bin')+'''"}};
const buf=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer,$=i=>document.getElementById(i),{start,MOVES}=F3;
const CUES={machine:{top:'Shoulders down, back on the pad',down:'Let the handles come back slowly',hold:'Elbows a little below your shoulders',up:'Press forward, no locking out hard'},pulldown:{top:'Arms long, thighs under the pads',down:'Pull your elbows down to your ribs',hold:'Bar at your upper chest',up:'Let it rise slowly'},pushup:{top:'One straight line, head to heels',down:'Lower your chest between your hands',hold:'Belly tight, hips level',up:'Push the floor away'},squat:{top:'Stand tall, dumbbell at your chest',down:'Sit down between your knees',hold:'Heels flat, chest up',up:'Push the floor away'},rdl:{top:'Stand tall, knees soft',down:'Push your hips back',hold:'Feel the back of your legs stretch',up:'Drive your hips forward'},press:{top:'Arms straight, ribs down',down:'Lower slowly to your ears',hold:'Wrists over elbows',up:'Press up and slightly in'}};
let who='male',move='squat',speed=1,api,yaw=-55,want=null,last=0,loading=0;
async function person(s){who=s;const id=++loading;let old=$('c'),c=old;if(api){c=old.cloneNode();}
 const next=await start(c,{sex:s,info:D[s].info,buf:buf(D[s].b),faces:buf(D.faces)});if(id!==loading)return;if(c!==old){old.replaceWith(c);}bind(c);const t=api?.state.time??0;api=next;api.setMove(move);api.state.time=t;fit()}
function fit(){const c=$('c'),w=c.clientWidth||340,h=Math.round(Math.min(w*1.12,innerHeight*.56));c.style.height=h+'px';api.size(w,h,Math.min(devicePixelRatio,2))}
function bind(c){let x=null;c.addEventListener('pointerdown',e=>{x=e.clientX;want=null;c.setPointerCapture(e.pointerId)});c.addEventListener('pointermove',e=>{if(x===null)return;yaw-=(e.clientX-x)*.55;x=e.clientX;mark()});for(const n of['pointerup','pointercancel'])c.addEventListener(n,()=>x=null)}
const V={'Front':0,'Corner':-45,'Side':-90,'Back':180};
function chips(id,list,get,set){$(id).innerHTML='';for(const[label,val]of list){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{set(val);mark()};b._on=()=>get(val);$(id).append(b)}}
const near=(a,b)=>Math.abs(((a-b)%360+540)%360-180)<8;
chips('moves',Object.entries(MOVES).map(([k,m])=>[m.name,k]),k=>k===move,k=>{const was=MOVES[move].view??-55,is=MOVES[k].view??-55;move=k;api.setMove(k);if(was!==is)want=yaw+(((is-yaw)%360+540)%360-180);$('name').textContent=MOVES[k].name});
chips('views',Object.entries(V),v=>near(want??yaw,v),v=>{want=yaw+(((v-yaw)%360+540)%360-180)});
chips('speed',[['Normal',1],['Slow',.4],['Pause',0]],v=>v===speed,v=>speed=v);chips('who',[['Man','male'],['Woman','female']],v=>v===who,v=>person(v));
function mark(){document.querySelectorAll('.row button').forEach(b=>b.setAttribute('aria-pressed',b._on()))}
if(matchMedia('(prefers-reduced-motion: reduce)').matches)speed=0;
await person('male');$('name').textContent=MOVES[move].name;mark();addEventListener('resize',fit);
function loop(t){const dt=Math.min((t-last)/1000,.05);last=t;if(want!==null){yaw+=(want-yaw)*Math.min(1,dt*9);if(Math.abs(want-yaw)<.3){yaw=want;want=null}}api.state.yaw=yaw;const d=api.tick(dt*speed);const cue=CUES[move][d.phase];if($('cue').textContent!==cue)$('cue').textContent=cue;if(!document.hidden)window.frames_=(window.frames_||0)+1;requestAnimationFrame(loop)}
requestAnimationFrame(loop);window.ready=true;
</script></body></html>'''
open('preview.html','w').write(html); print(len(html)//1024,'kB')
