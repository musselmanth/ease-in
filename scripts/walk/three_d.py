"""3D figures: loading, dragging, the turn button, a sheet over a workout, dark mode, and phones without 3D."""
import sys,os; sys.path.insert(0,os.path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true,\"hideInstall\":true}')"
GL=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
Q={**P,'experience':'some','style':'full','week':['lift','rest','lift','rest','lift','rest','yoga']}
st=lambda g:g.evaluate("[...document.querySelectorAll('.figure')].map(f=>[!!f.querySelector('.stage canvas')&&!f.querySelector('.stage').hidden,!!f.querySelector('.scene>svg')])")
with sync_playwright() as p:
    b=p.chromium.launch(args=GL)
    for dark in (False,True):
        g=ctx(b,dark=dark); k='d' if dark else ''
        if not dark: g.goto(U); g.wait_for_timeout(4000); print('welcome',st(g)); shot(g,'w',False)
        seed(g,Q,'2027-01-03'); g.evaluate(S); day(g,'2027-01-03'); btn(g,'Start workout'); g.wait_for_timeout(300); btn(g,"I'm warm"); g.wait_for_timeout(5000); print('workout',st(g)); shot(g,'a'+k,False)
        if dark: continue
        box=g.locator('.figure .stage').bounding_box(); x,y=box['x']+100,box['y']+100; g.mouse.move(x,y); g.mouse.down(); g.mouse.move(x+120,y,steps=6); g.mouse.up(); g.wait_for_timeout(500); shot(g,'b',False); print('still on',g.locator('h1,h2').first.inner_text())
        g.get_by_role('button',name='See it from another side').click(); g.wait_for_timeout(1500); shot(g,'c',False)
        btn(g,'How to do it',False) if g.get_by_role('button',name='How to do it').count() else print([x.inner_text() for x in g.locator('main button').all()])
        g.wait_for_timeout(1500); print('after how-to',st(g)); shot(g,'e',False)
        day(g,'2027-01-03','exercises'); btn(g,'Push-up',False); g.wait_for_timeout(3000); print('sheet',st(g)); shot(g,'f',False)
    b.close(); b=p.chromium.launch(args=['--disable-gpu','--disable-3d-apis']); g=ctx(b); seed(g,Q,'2027-01-03'); g.evaluate(S); day(g,'2027-01-03','exercises'); btn(g,'Leg press',False); g.wait_for_timeout(2500); print('no 3D',st(g)); shot(g,'g',False)
    print(errs); montage(['w','a','b','c','ad','e','f','g'],'/tmp/m60.png',844)
