"""Someone with a plan is asked for a first name once, and a new person can give or skip it."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"toured\":true,\"hideInstall\":true}')"
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b,360,720); seed(g,P); g.evaluate(S); day(g,'2027-01-03'); f=g.locator('form.offer'); f.scroll_into_view_if_needed(); shot(g,'a',False)
    f.locator('input').fill(' Tom '); btn(g,'Save'); g.wait_for_timeout(200); print(g.locator('.hello').inner_text(),'| asked again:',g.locator('form.offer').count()); g.evaluate('scrollTo(0,0)'); shot(g,'b',False)
    day(g,'2027-01-03','settings'); g.get_by_role('button',name='About you').click(); print('in settings:',g.get_by_label('First name').input_value()); shot(g,'c',False)
    h=ctx(b,360,720); seed(h,P); h.evaluate(S); day(h,'2027-01-03'); btn(h,'Skip'); h.reload(); h.wait_for_selector('h1'); print('after skip:',h.locator('.hello').count(),h.locator('form.offer').count())
    print(errs); montage(list('abc'),'/tmp/name.png')
