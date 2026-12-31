"""Someone who builds, does, changes and deletes their own workout."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); D='2027-01-04'
    seed(g,{**P,'experience':'regular','style':'full','week':['lift','rest','lift','rest','lift','rest','yoga']}); g.evaluate(S)
    day(g,D,'workouts'); shot(g,'a'); day(g,D,'build'); shot(g,'b')
    btn(g,'Save workout'); g.wait_for_timeout(300); print('empty save:',g.locator('[role=alert]').all_inner_texts())
    btn(g,'Add an exercise'); g.wait_for_timeout(300); shot(g,'c',False)
    for t in ('Barbell bench','Lat pulldown','Cable curl','Plank'): btn(g,t,False)
    shot(g,'d',False); btn(g,'Close'); g.get_by_label('Name').fill('Saturday with Sam'); g.wait_for_timeout(200); shot(g,'e'); btn(g,'Save workout'); g.wait_for_timeout(500); shot(g,'f')
    btn(g,'Saturday with Sam',False); g.wait_for_timeout(400); shot(g,'g',False)
    g.locator('dialog a').click(); g.wait_for_timeout(500); shot(g,'h'); btn(g,'Delete'); g.wait_for_timeout(500); print('left:',g.locator('main').get_by_text('Saturday with Sam').count()); day(g,D,'exercises'); shot(g,'i',False)
    print(g.locator('dialog button, main button').all_inner_texts()[:30]); print(errs); montage(list('cdfghi'),'/tmp/m36.png',1400)
