import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
# offline, 320 px and dark, accessibility names
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':320,'height':640},color_scheme='dark',timezone_id='America/Denver'); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e)))
    seed(g,P,'2026-12-31'); g.goto(U); g.evaluate("navigator.serviceWorker.ready.then(()=>1)"); g.wait_for_timeout(1500); g.reload(); g.wait_for_timeout(500); c.set_offline(True)
    names=[]
    for i,r in enumerate(['','calendar','workouts','progress','settings','routine','exercises','build']):
        g.goto(U+'#/'+r); g.reload(); g.wait_for_selector('h1',timeout=8000); g.wait_for_timeout(300)
        w=g.evaluate("[document.documentElement.scrollWidth, [...document.querySelectorAll('button,a,input,select')].filter(e=>!(e.innerText||e.ariaLabel||e.closest('label')||e.labels?.length)).length, [...document.querySelectorAll('button,a.button,.menu button')].filter(e=>{const r=e.getBoundingClientRect();return r.height&&r.height<36&&!e.closest('.strip')}).map(e=>e.className+':'+e.innerText.slice(0,20))]"); print(r or 'today',w)
        g.screenshot(path=f'/tmp/u_{r or "today"}.png'); names.append(r or 'today')
    btn2=g.goto(U+'#/'); g.wait_for_selector('h1'); btn(g,'Start workout') if g.get_by_role('button',name='Start workout').count() else btn(g,'Do this workout today'); btn(g,"I'm warm"); g.wait_for_timeout(800); shot(g,'ex',False); btn(g,'Finish set 1',False); g.wait_for_timeout(300); shot(g,'rest',False); print(g.evaluate('document.documentElement.scrollWidth'), g.locator('.figure svg').count())
    print(errs); montage(names+['ex','rest'],'/tmp/m6.png')
