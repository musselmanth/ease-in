import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
def L(g): return [x.inner_text().replace('\n',' | ') for x in g.locator('.targets li').all()]
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); seed(g,{**P,'style':'full','experience':'some','week':['lift','rest','lift','rest','lift','rest','yoga']}); g.evaluate(S); day(g,'2027-01-03'); print(*L(g),sep='\n')
    day(g,'2027-01-03','settings'); btn(g,'Equipment',False); g.wait_for_timeout(300); shot(g,'a',False)
    g.get_by_label('Cables').first.locator('input').first.click(); g.wait_for_timeout(200)
    g.locator('.kit').nth(3).locator('input').nth(2).click(); g.wait_for_timeout(200); shot(g,'b',False); g.locator('.kit').nth(3).scroll_into_view_if_needed(); shot(g,'c',False)
    day(g,'2027-01-03'); print(*L(g),sep='\n'); shot(g,'d',False)
    btn(g,'Start workout'); btn(g,"I'm warm"); g.wait_for_timeout(200); btn(g,'Skip exercise'); g.wait_for_timeout(200); btn(g,'Skip exercise'); g.wait_for_timeout(200); print(g.locator('h1').inner_text()); btn(g,'Use something else'); g.wait_for_timeout(300); shot(g,'e',False)
    g.locator('dialog .targets button').last.click(); g.wait_for_timeout(300); print(g.locator('h1').inner_text(), g.evaluate("JSON.parse(localStorage['ease-in-log-v1']).slice(-1)"))
    print(errs); montage(list('abcde'),'/tmp/m28.png')
