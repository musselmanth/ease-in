from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=b.new_page(viewport={'width':360,'height':420}); g.on('pageerror',lambda e:print('ERR',e)); g.on('console',lambda m:print(m.text[:300]) if m.type=='error' else None)
    im=[]
    for s,mid in(('male',1.62),('female',1.5)):
        g.goto('http://localhost:8141/shot.html'); g.wait_for_function('!!window.make'); g.evaluate('([s,m])=>make(s,{dist:1.1,mid:m})',[s,mid]); g.evaluate("api.setMove('rdl')")
        for y in(0,-45,-100): g.evaluate('y=>{api.state.yaw=y;api.draw(0,0)}',y); g.screenshot(path='s.png'); im.append(Image.open('s.png').convert('RGB'))
    g.goto('http://localhost:8141/shot.html'); g.wait_for_function('!!window.make'); g.evaluate("make('male',{dist:1.6,mid:.25})"); g.evaluate("api.setMove('squat')")
    for y,t in((-45,0),(0,0),(-120,1)): g.evaluate('([y,t])=>{api.state.yaw=y;api.draw(t,1)}',[y,t]); g.screenshot(path='s.png'); im.append(Image.open('s.png').convert('RGB'))
W=Image.new('RGB',(1080,1260))
for i,x in enumerate(im): W.paste(x,((i%3)*360,(i//3)*420))
W.save('close.png')
