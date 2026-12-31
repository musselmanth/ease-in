"""Taps coming days on Today and looks at the workouts there."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
Q={**P,'experience':'new','style':'full','week':['lift','rest','lift','rest','lift','rest','yoga']}
with sync_playwright() as p:
    b=p.chromium.launch(); g=b.new_context(viewport={'width':360,'height':720},has_touch=True,is_mobile=True,timezone_id='America/Denver').new_page(); g.on('pageerror',lambda e:errs.append(str(e)))
    seed(g,Q,'2026-12-31'); day(g,'2026-12-31'); g.locator('.strip a').nth(3).click(); g.wait_for_timeout(500); shot(g,'a',False); print(g.locator('.day-detail').inner_text())
    g.locator('.day-detail .targets button').first.click(); g.wait_for_timeout(500); shot(g,'b',False); btn(g,'Close')
    print('list in view:',g.locator('.day-detail .targets button').nth(3).bounding_box()['y']<640)
    g.get_by_role('link',name="Change what's in").click(); g.wait_for_timeout(400); shot(g,'c',False); g.locator('.targets button').nth(1).click(); g.get_by_text('Change this exercise').click(); g.locator('details .targets button').first.click(); g.wait_for_timeout(300)
    g.get_by_role('link',name='Back to the calendar').click(); g.wait_for_timeout(600); shot(g,'d',False); print(g.locator('.day-detail .targets').inner_text().split('\n')[:6])
    btn(g,'Next month'); g.locator('.grid .lift').nth(5).click(); g.wait_for_timeout(300); shot(g,'e',False); far=g.locator('.day-detail .targets li').count(); g.locator('.day-head a').click(); g.wait_for_timeout(300); print('same workout:',far==g.locator('.targets li').count(),g.url)
    g.get_by_role('link',name='Back to the calendar').click(); g.wait_for_timeout(400); g.locator('.day-head .text').click(); shot(g,'f',False)
    print(errs); montage(list('abcdef'),'/tmp/ahead.png')
