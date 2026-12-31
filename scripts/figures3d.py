"""Contact sheets of the 3D figures, to check each one at the start, middle and end.
Usage: python3 scripts/figures3d.py OUT.png [turn,turn] [ids...]   (all figures if no ids)"""
import base64,functools,http.server,io,os,subprocess,sys,tempfile,threading
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
out=sys.argv[1]; turns=[int(t) for t in (sys.argv[2] if len(sys.argv)>2 else '0').split(',')]; ids=sys.argv[3:]
box=tempfile.mkdtemp(); os.symlink(os.path.realpath(ROOT+'/public/body'),box+'/body')
subprocess.run([os.environ.get('ESBUILD','npx')]+([] if 'ESBUILD' in os.environ else ['esbuild'])+['scripts/figures3d.ts','--bundle','--format=esm','--jsx=automatic','--jsx-import-source=preact',f'--outfile={box}/a.js','--log-level=error'],cwd=ROOT,check=True)
open(box+'/index.html','w').write('<body style="background:#dbe6e0"><script type=module src=a.js></script>')
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=box)); threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=b.new_page()
    g.on('pageerror',lambda e:print('ERROR',e)); g.on('console',lambda m:print(m.text[:300]) if m.type=='error' else None)
    g.goto(f'http://127.0.0.1:{srv.server_port}/'); g.wait_for_function('window.load'); g.evaluate('load()'); ids=ids or g.evaluate('ids')
    span=lambda id:[-1,-.75,-.5,-.25,0,.25,.5,.75,1] if g.evaluate('id=>both(id)',id) else [0,.25,.5,.75,1]
    if os.environ.get('HANDS'):
        # Each hand from the palm side and from the back, at the start and the end.
        W=int(os.environ.get('WIDE','300')); looks=[(q,s,f) for q in (0,1) for s in 'rl' for f in (0,1)]
        sheet=Image.new('RGB',(len(looks)*W,len(ids)*W)); d=ImageDraw.Draw(sheet)
        for i,id in enumerate(ids):
            for j,(q,s,f) in enumerate(looks):
                u=g.evaluate('([a,b,c,d,e])=>hand(a,b,c,d,e)',[id,q,s,f,W]); im=Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGBA').resize((W,W)); bg=Image.new('RGB',(W,W),'#dbe6e0'); bg.paste(im,(0,0),im); sheet.paste(bg,(j*W,i*W))
                d.text((j*W+6,i*W+4),f'{id} {q} {s}',fill='#000')
        sheet.save(out); print(sheet.size); sys.exit()
    if os.environ.get('JUMPS'):
        # An arm sweeping a quarter turn moves about 1 degree a step. Much more than that looks like a snap.
        for id in ids:
            bad={k:v for k,v in g.evaluate('jumps',id).items() if v[0]>float(os.environ['JUMPS'])}
            if bad: print(f'{id:24}',bad)
        sys.exit()
    if os.environ.get('OVERLAPS'):
        for id in ids:
            worst={}
            for q in span(id):
                for k,cm in g.evaluate('([a,b])=>overlaps(a,b)',[id,q]).items():
                    if cm>worst.get(k,(0,))[0]: worst[k]=(cm,q)
            bad={k:v for k,v in sorted(worst.items(),key=lambda x:-x[1][0]) if v[0]>float(os.environ['OVERLAPS'])}
            if bad: print(f'{id:24}',bad)
        sys.exit()
    if os.environ.get('JOINTS'):
        # Roughly how far people's joints go: bend, then twist, in degrees.
        most=dict(thigh=(140,45),calf=(152,20),foot=(74,40),upperarm=(180,97),lowerarm=(150,100),hand=(90,75))
        for id in ids:
            bad={}
            for q in [i/10 for i in range(-10 if min(span(id))<0 else 0,11)]:
                for k,(bend,twist) in g.evaluate('([a,b])=>joints(a,b)',[id,q]).items():
                    B,T=most[k[:-2]]
                    if bend>B or abs(twist)>T: bad.setdefault(k,[]).append((q,bend,twist))
            lows=[g.evaluate('([a,b])=>lowest(a,b)',[id,q]) for q in (0,.5,1)]
            if min(map(min,lows))<-1.5 or os.environ.get('LOW'): print(f'{id:24}lowest body, arms, feet, legs',*lows)
            for k,v in bad.items(): print(f'{id:24}{k:12}',v[0],v[len(v)//2],v[-1])
        sys.exit()
    cols=[(t,q) for t in turns for q in (0,.5,1)]; W=int(os.environ.get('WIDE','300')); H=W*223//300; per=max(1,(4 if len(cols)==3 else 2)); per=int(os.environ.get('PER',2 if len(cols)>3 else 3))
    rows=-(-len(ids)//per); sheet=Image.new('RGB',(per*(len(cols)*W+8),rows*(H+4)),'#889'); d=ImageDraw.Draw(sheet)
    for i,id in enumerate(ids):
        for j,(t,q) in enumerate(cols):
            u=g.evaluate('([a,b,c,d])=>shot(a,b,c,d)',[id,q,t,W]); im=Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))); bg=Image.new('RGB',(W,H),'#dbe6e0'); im=im.convert('RGBA').resize((W,H)); bg.paste(im,(0,0),im)
            x=(i%per)*(len(cols)*W+8)+j*W; y=(i//per)*(H+4); sheet.paste(bg,(x,y))
        d.text(((i%per)*(len(cols)*W+8)+6,(i//per)*(H+4)+4),id,fill='#000')
    sheet.save(out); print(sheet.size)
