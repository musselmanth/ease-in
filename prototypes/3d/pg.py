from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e)); g.on('console',lambda m:print(m.text[:200]) if m.type=='error' else None)
    g.goto('http://localhost:8141/preview.html'); g.wait_for_function('window.ready===true'); g.wait_for_timeout(2500); g.screenshot(path='a.png')
    g.get_by_role('button',name='Dumbbell Romanian deadlift').click(); g.get_by_role('button',name='Side').click(); g.wait_for_timeout(2600); g.screenshot(path='b.png')
    g.get_by_role('button',name='Woman').click(); g.wait_for_timeout(2000); g.get_by_role('button',name='Goblet squat').click(); g.get_by_role('button',name='Front').click(); g.wait_for_timeout(2800); g.screenshot(path='c.png')
    r=g.locator('#c').bounding_box(); g.mouse.move(r['x']+200,r['y']+150); g.mouse.down(); g.mouse.move(r['x']+90,r['y']+150,steps=6); g.mouse.up(); g.wait_for_timeout(600); g.screenshot(path='d.png'); print(g.evaluate('document.documentElement.scrollWidth'))
W=Image.new('RGB',(1590,844))
for i,x in enumerate('abcd'): W.paste(Image.open(x+'.png').convert('RGB'),(i*400,0))
W.save('page.png')
