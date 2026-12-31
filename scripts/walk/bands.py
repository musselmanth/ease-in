"""Bands at home, turned on in Settings, and the pull-up machine that takes weight away."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"toured\":true,\"askedName\":true,\"hideInstall\":true}')"
D='2027-01-03'
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b,360,720)
    home={**P,'name':'Sam','style':'full','place':'none','experience':'new','week':['lift','rest','lift','rest','lift','rest','rest']}
    seed(g,home,D); g.evaluate(S); day(g,D,'settings'); g.get_by_role('button',name='Where you work out').click(); g.wait_for_timeout(300)
    box=g.get_by_text('I have resistance bands'); box.scroll_into_view_if_needed(); box.click(); shot(g,'a',False)
    btn(g,'Save'); g.wait_for_timeout(200); print(g.get_by_role('button',name='Where you work out').inner_text()); day(g,D); shot(g,'b')
    btn(g,'Start workout'); g.wait_for_timeout(300); btn(g,"I'm warm"); g.wait_for_timeout(1500)
    shot(g,'c')
    h=ctx(b,360,720); seed(h,{**P,'name':'Sam'},D,[{"type":"prefer","day":D,"slot":s,"exercise":x,"id":s,"at":2} for s,x in (('U1-pulldown','assisted-pull-up'),)]); h.evaluate(S)
    day(h,D); shot(h,'d'); btn(h,'Start workout'); h.wait_for_timeout(300); btn(h,"I'm warm"); h.wait_for_timeout(500)
    h.evaluate("()=>{const s=JSON.parse(localStorage['ease-in-session-v1']);const i=s.items.findIndex(i=>i.exercise=='assisted-pull-up');s.step=i+1;localStorage['ease-in-session-v1']=JSON.stringify(s)}"); h.reload(); h.wait_for_timeout(2500); shot(h,'e')
    day(h,D,'exercises'); h.get_by_text("Farmer").first.click(); h.wait_for_timeout(1500); shot(h,'f')
    for g in (g,h): print(g.evaluate('[document.documentElement.scrollWidth,innerWidth]'))
    print(errs); montage(list('abcdef'),'/tmp/bands.png')
