import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
def tour(g,tag):
    n=[]; g.wait_for_selector('.tour-card')
    for i in range(12):
        if not g.locator('.tour-card').count(): break
        g.wait_for_timeout(550); r=g.evaluate("(()=>{const c=document.querySelector('.tour-card').getBoundingClientRect(),h=document.querySelector('.tour-hole')?.getBoundingClientRect();return {t:document.querySelector('.tour-card h2').innerText,off:c.top<0||c.bottom>innerHeight||c.left<0||c.right>innerWidth,cover:h?Math.min(Math.max(0,Math.min(c.bottom,h.bottom)-Math.max(c.top,h.top)),Math.max(0,Math.min(c.right,h.right)-Math.max(c.left,h.left))):-1}})()"); print(tag,r)
        shot(g,f'{tag}{i}',False); n.append(f'{tag}{i}'); g.locator('.tour-card .button').click(); g.wait_for_timeout(80)
    return n
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); seed(g,{**P,'style':'full','week':['lift','rest','lift','rest','lift','rest','yoga']}); day(g,'2027-01-03'); shot(g,'offer'); btn(g,'Show me'); a=tour(g,'t'); print('ends on',g.evaluate('location.hash'),'inert left:',g.locator('[inert]').count())
    s=ctx(b,320,600); seed(s,P); day(s,'2027-01-05','settings'); btn(s,'Take the tour',False); c=tour(s,'r')
    w=ctx(b,844,390); seed(w,P); day(w,'2027-01-05','settings'); btn(w,'Take the tour',False); d=tour(w,'w'); montage(d,'/tmp/m19.png')
    print(errs); montage(a,'/tmp/m17.png'); montage(c,'/tmp/m18.png')
