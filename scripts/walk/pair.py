import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); seed(g,{**P,'minutes':30}); day(g,'2027-01-03'); btn(g,'Change plans'); g.wait_for_timeout(300); shot(g,'a',False); btn(g,'Go back and forth',False); btn(g,"I'm warm"); trail=[]
    for i in range(60):
        if g.get_by_text('Finish workout').count(): break
        n=g.locator('.exercise-title h1').inner_text(); f=g.get_by_role('button',name='Finish set',exact=False)
        if f.count(): trail.append(n.split()[0]+f.inner_text()[11]); f.click()
        else: g.locator('.feel button').nth(1).click(); trail.append('feel')
        g.wait_for_timeout(60)
        if i==0: shot(g,'b',False)
        if i==1: shot(g,'c',False)
    print(' '.join(trail)); btn(g,'Finish workout') if g.get_by_role('button',name='Finish workout').count() else None; g.wait_for_selector('.finish')
    day(g,'2027-01-03','calendar'); btn(g,'Fix a mistake'); g.wait_for_timeout(300); shot(g,'d',False); g.locator('.fix .stepper button[aria-label^=More]').first.click(); btn(g,'Save changes'); g.wait_for_timeout(300); shot(g,'e',False)
    print(errs); montage(list('abcde'),'/tmp/m10.png')
