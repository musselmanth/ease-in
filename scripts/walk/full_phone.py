"""A phone with no storage left, partway through a workout."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); D='2027-01-03'
    seed(g,{**P,'experience':'some','style':'full','week':['lift','rest','lift','rest','lift','rest','yoga']},D); g.evaluate(S); day(g,D)
    btn(g,'Start workout'); btn(g,"I'm warm"); g.wait_for_timeout(300); g.locator('.dock .button').first.click(); g.wait_for_timeout(200)
    g.evaluate("()=>{const real=Storage.prototype.setItem;window.real=real;Storage.prototype.setItem=function(){throw new DOMException('full','QuotaExceededError')}}")
    g.locator('.dock .button').first.click(); g.wait_for_timeout(500); shot(g,'a',False); print('mid-workout warning:',[x for x in g.locator('[role=alert]').all_inner_texts()])
    for _ in range(80):
        if g.locator('.feel').count(): g.locator('.feel > button').nth(1).click()
        else:
            q=g.locator('.dock .button').first; q.click()
            if g.evaluate('location.hash')=='#/summary': break
        g.wait_for_timeout(40)
    g.wait_for_timeout(1500); shot(g,'b',False); print('summary warning:',g.locator('[role=alert]').all_inner_texts()); g.evaluate("location.hash='#/'"); g.wait_for_timeout(500); shot(g,'c',False); print('today warning:',g.locator('[role=alert]').all_inner_texts()); 
    N="JSON.parse(localStorage['ease-in-log-v1']).map(e=>e.type)"
    print('stored while full:',g.evaluate(N)); btn(g,'Add activity'); g.wait_for_timeout(400); shot(g,'d',False); g.locator('dialog .dock .button, dialog .button').last.click(); g.wait_for_timeout(500); print('on screen:',g.evaluate("document.querySelector('main h1').innerText"),g.locator('.toast').count())
    g.evaluate("()=>{Storage.prototype.setItem=window.real}"); btn(g,'Add activity'); g.wait_for_timeout(400); g.locator('dialog .button').last.click(); g.wait_for_timeout(500)
    print('stored after making room:',g.evaluate(N),'warning:',g.locator('[role=alert]').count()); print(errs); montage(list('abcd'),'/tmp/m41.png',850)
