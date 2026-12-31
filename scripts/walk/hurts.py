"""Someone whose shoulder hurts, before and partway through an exercise."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); D='2027-01-03'
    sheet=lambda t:(g.locator('dialog').get_by_role('button',name=t,exact=True).click(),g.wait_for_timeout(400))
    title=lambda:g.locator('.exercise-title h1').inner_text()
    seed(g,{**P,'experience':'some','style':'full','week':['lift','rest','lift','rest','lift','rest','yoga']},D); g.evaluate(S); day(g,D)
    btn(g,'Start workout'); btn(g,"I'm warm"); g.wait_for_timeout(300); print(title()); shot(g,'a')
    btn(g,'Does something hurt?'); g.wait_for_timeout(400); shot(g,'b',False); sheet('Use something else'); g.wait_for_timeout(400); shot(g,'c',False)
    g.locator('.targets button').first.click(); g.wait_for_timeout(300); print('swapped to',title())
    g.locator('.dock .button').first.click(); g.wait_for_timeout(300); btn(g,'Does something hurt?'); g.wait_for_timeout(400); shot(g,'d',False)
    sheet('Stop, and pick another for next time'); g.wait_for_timeout(400); shot(g,'e',False); g.locator('.targets button').first.click(); g.wait_for_timeout(300); print('moved on to',title()); shot(g,'f',False)
    btn(g,'Does something hurt?'); sheet('Skip it today'); g.wait_for_timeout(300); print('skipped to',title())
    print(g.evaluate("JSON.parse(localStorage['ease-in-log-v1']).filter(e=>e.type=='prefer').map(e=>[e.slot,e.exercise])"))
    print(g.evaluate("JSON.parse(localStorage['ease-in-session-v1']).items.slice(0,3).map(i=>[i.exercise,i.sets])"))
    print(errs); montage(list('abcdef'),'/tmp/m35.png',1300)
