import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
R=lambda e,w:{"exercise":e,"weight":w,"aim":10,"plannedSets":2,"sets":[10,10],"feel":"good"}
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); seed(g,{**P,'style':'full','experience':'some','week':['lift','rest','lift','rest','lift','rest','yoga']},'2026-12-27',[{"type":"done","id":"d1","at":5,"day":"2026-12-29","workout":"A","results":[R('leg-press',1100),R('chest-press',70),R('cable-row',75)],"cardio":True,"cardioMinutes":10},{"type":"active","id":"x1","at":6,"day":"2026-12-28","activity":"run","minutes":300,"effort":2}]); g.evaluate(S)
    day(g,'2026-12-31'); print(g.locator('main').inner_text()[:500]); shot(g,'a',False)
    day(g,'2026-12-31','calendar'); g.locator('.grid button').filter(has_text='29').first.click(); g.wait_for_timeout(200); shot(g,'b'); print([x.inner_text() for x in g.locator('main button').all()][-6:])
    btn(g,'Fix a mistake',False); g.wait_for_timeout(300); shot(g,'c',False); g.locator('dialog input[type=date]').fill('2026-12-28'); g.wait_for_timeout(200); btn(g,'Save changes'); g.wait_for_timeout(400); print(g.locator('.grid').inner_text().split()[-8:]); g.locator('.grid button').filter(has_text='28').first.click(); g.wait_for_timeout(200); shot(g,'d'); print(g.locator('main').inner_text()[-300:])
    g.locator('.grid button').filter(has_text='29').first.click(); btn(g,'Add an activity'); g.wait_for_timeout(300); shot(g,'e',False)
    LOG="JSON.parse(localStorage['ease-in-log-v1'])"
    day(g,'2026-12-31','calendar'); g.locator('.grid button').filter(has_text='28').first.click(); g.wait_for_timeout(200); had=g.locator('.day-detail').inner_text()
    g.locator('.day-detail li').filter(has_text='300 min').get_by_role('button',name='Delete').click(); g.wait_for_timeout(300); print('run gone:','300 min' not in g.locator('.day-detail').inner_text(),'| toast:',g.locator('.toast').inner_text().split()); shot(g,'f',False)
    btn(g,'Undo'); g.wait_for_timeout(300); print('back the same:',g.locator('.day-detail').inner_text()==had,'|',g.locator('.toast').inner_text())
    btn(g,'Fix a mistake',False); g.wait_for_timeout(300); g.get_by_role('button',name='Add a set of Leg press').click(); g.locator('.fix').first.get_by_role('radio',name='Hard').check(); g.wait_for_timeout(200); shot(g,'g',False); btn(g,'Save changes'); g.wait_for_timeout(300); r=g.evaluate(LOG+'.at(-1).results.map(r=>[r.sets.length,r.feel])'); print('saved',r)
    print(errs); montage(list('abcdefg'),'/tmp/m29.png',1700)
