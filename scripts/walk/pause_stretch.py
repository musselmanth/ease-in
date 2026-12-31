"""Pausing a stretch routine, coming back to it later, and the buzz at the end of each stretch."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true,\"askedName\":true}')"
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b,360,720); g.add_init_script("window.__b=[];Object.defineProperty(navigator,'vibrate',{value:x=>{__b.push(x);return true}})")
    seed(g,{**P,'week':['stretch','lift','rest','lift','rest','lift','rest']}); g.evaluate(S); day(g,'2027-01-03')
    T0=datetime.datetime.fromisoformat('2027-01-03T19:00:00+00:00')
    at=lambda s:(g.clock.set_fixed_time(T0+datetime.timedelta(seconds=s)),g.wait_for_timeout(700))
    def say(n=''): print(n,g.locator('h1').inner_text(),'|',g.locator('.countdown').all_inner_texts(),'|',[x.inner_text() for x in g.locator('.dock button').all()],'| buzzes',g.evaluate('__b.splice(0)'))
    btn(g,'Start stretching'); g.wait_for_timeout(900); say('first'); btn(g,'Skip this one'); g.wait_for_timeout(400); say('skipped')
    btn(g,'Start'); at(12); say('holding'); btn(g,'Leave'); g.wait_for_timeout(300); shot(g,'a',False); btn(g,'Pause and come back later'); g.wait_for_selector('.resume-bar'); shot(g,'b',False)
    at(900); g.reload(); g.wait_for_selector('.resume-bar'); print(g.locator('.resume-bar').inner_text()); g.locator('.actions a',has_text='Continue').first.click(); g.wait_for_timeout(700); say('back'); shot(g,'c',False)
    btn(g,'Start'); at(1000); say('hold over'); btn(g,'Start') if g.get_by_role('button',name='Start',exact=True).count() else None; at(1200); say('later')
    g.evaluate("location.hash='#/workouts'"); g.wait_for_timeout(500); g.get_by_text('Balance').first.click(); g.wait_for_timeout(300); print(g.evaluate('location.hash'),g.locator('[role=status]').all_inner_texts())
    day(g,'2027-01-03','settings'); g.get_by_role('button',name='Timer sound').click(); btn(g,'Try it'); shot(g,'d',False); print(g.evaluate('__b.splice(0)'))
    print(errs); montage(list('abcd'),'/tmp/ps.png')
