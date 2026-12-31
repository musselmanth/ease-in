import sys
from playwright.sync_api import sync_playwright
from PIL import Image
sexes=sys.argv[1].split(','); moves=sys.argv[2].split(','); yaws=[int(x) for x in sys.argv[3].split(',')]; ts=[float(x) for x in sys.argv[4].split(',')]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=b.new_page(viewport={'width':360,'height':420}); g.on('console',lambda m:print(m.text) if m.type in('error','warning') else None); g.on('pageerror',lambda e:print('ERR',e))
    im=[]
    for s in sexes:
        g.goto('http://localhost:8141/shot.html'); g.wait_for_function('!!window.make'); g.evaluate('s=>make(s)',s)
        for m in moves:
            g.evaluate('m=>api.setMove(m)',m)
            for y in yaws:
                for t in ts:
                    g.evaluate('([y,t])=>{api.state.yaw=y;api.draw(t,.95)}',[y,t]); g.screenshot(path='/tmp/proto/s.png'); im.append(Image.open('/tmp/proto/s.png').convert('RGB'))
cols=int(sys.argv[5]) if len(sys.argv)>5 else 6
W=Image.new('RGB',(cols*360,-(-len(im)//cols)*420))
for i,x in enumerate(im): W.paste(x,((i%cols)*360,(i//cols)*420))
W.save('/tmp/proto/sheet.png')
