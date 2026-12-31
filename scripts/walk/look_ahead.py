"""Follows someone wondering whether their plan ever changes: Today, a coming day, the plan page, and a pick."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
Q={**P,'experience':'new','style':'full','week':['lift','rest','lift','rest','lift','rest','yoga']}
R=lambda e,w,a=10,f='good':{"exercise":e,"weight":w,"aim":a,"plannedSets":2,"sets":[12,12],"feel":f}
with sync_playwright() as p:
    b=p.chromium.launch(); g=b.new_context(viewport={'width':360,'height':720},has_touch=True,is_mobile=True,timezone_id='America/Denver',color_scheme='dark' if 'dark' in sys.argv else 'light').new_page(); g.on('pageerror',lambda e:errs.append(str(e)))
    seed(g,Q,'2026-12-31'); g.evaluate("localStorage.setItem('ease-in-settings-v1','{\"toured\":true,\"hideInstall\":true}')"); day(g,'2026-12-31'); shot(g,'a')
    ev=[{"type":"done","id":"d1","at":2,"day":"2026-12-31","workout":"A","results":[R('leg-press',90),R('chest-press',50),R('cable-row',60),R('db-rdl',20)],"cardio":True},{"type":"done","id":"d2","at":3,"day":"2027-01-03","workout":"B","results":[R('goblet-squat',25),R('lat-pulldown',70)],"cardio":True}]
    seed(g,Q,'2026-12-31',ev); day(g,'2027-01-07'); shot(g,'b')
    day(g,'2027-01-07','calendar'); btn(g,'Next month'); g.locator('.grid .turn').first.click(); shot(g,'c')
    g.get_by_role('link',name='Change an exercise').click(); shot(g,'d')
    g.locator('.targets button').last.click(); g.get_by_text('Change this exercise').click(); shot(g,'e',False); g.locator('details .targets button').first.click(); shot(g,'f',False)
    day(g,'2027-01-07','settings'); g.get_by_role('button',name='Your plan').click(); shot(g,'g')
    print(g.locator('h1').inner_text(),errs); montage(list('abcdefg'),'/tmp/ahead.png',1500)
