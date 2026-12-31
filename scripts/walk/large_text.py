import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
Q={**P,'style':'full','sex':'female','age':65,'weightLb':150,'experience':'new','week':['lift','rest','lift','rest','lift','rest','yoga']}
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); g.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.fontSize='200%')")
    seed(g,Q); n=[]
    for r in ['','calendar','workouts','progress','settings']:
        day(g,'2027-01-03',r); g.wait_for_timeout(300); print(r,g.evaluate("[document.documentElement.scrollWidth,[...document.querySelectorAll('main *')].filter(e=>e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflow!='visible').map(e=>e.className).slice(0,5)]")); shot(g,'z'+r,False); n.append('z'+r)
    day(g,'2027-01-03'); btn(g,'Start workout'); shot(g,'w1',False); btn(g,"I'm warm"); shot(g,'w2',False); btn(g,'Finish set 1',False); g.wait_for_timeout(200); shot(g,'w3',False); btn(g,'Finish set 2',False); shot(g,'w4',False); print(g.evaluate("document.documentElement.scrollWidth"))
    print(errs); montage(n+['w1','w2','w3','w4'],'/tmp/m11.png')
