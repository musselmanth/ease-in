"""Stretching: a preview first, then the clock, then the other side, then the next preview."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); seed(g,{**P,'week':['stretch','lift','rest','lift','rest','lift','rest']}); g.evaluate(S); day(g,'2027-01-03')
    at=lambda s:(g.clock.set_fixed_time(datetime.datetime.fromisoformat('2027-01-03T19:00:00+00:00')+datetime.timedelta(seconds=s)),g.wait_for_timeout(700))
    def say(): print(g.locator('h1').inner_text(),'|',g.locator('.countdown').all_inner_texts(),'|',[x.inner_text() for x in g.locator('.dock button').all()])
    btn(g,'Start stretching'); g.wait_for_timeout(900); say(); shot(g,'a',False); at(60); say(); btn(g,'Start'); g.wait_for_timeout(300); say(); shot(g,'b',False)
    at(105); say(); shot(g,'c',False); btn(g,'Start'); at(137); say(); shot(g,'d',False); at(150); say(); at(4000); say(); shot(g,'e',False); btn(g,'Skip this one'); g.wait_for_timeout(500); say()
    print(errs); montage(list('abcde'),'/tmp/m30.png')
