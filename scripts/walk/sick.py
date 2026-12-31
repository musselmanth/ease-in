"""Someone gets the flu: starts a break, needs longer, comes back, and takes it easy."""
import sys,os; sys.path.insert(0,os.path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true,\"hideInstall\":true}')"
R=lambda e,w:{"exercise":e,"weight":w,"aim":10,"plannedSets":2,"sets":[10,10],"feel":"good"}
last="JSON.parse(localStorage['ease-in-log-v1']).at(-1)"
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b)
    seed(g,{**P,'experience':'some','style':'full','week':['lift','rest','lift','rest','lift','rest','yoga']},'2026-12-27',[{"type":"done","id":"d1","at":5,"day":"2027-01-03","workout":"A","results":[R('leg-press',110),R('chest-press',70)],"cardio":True,"cardioMinutes":10}]); g.evaluate(S)
    day(g,'2027-01-05'); btn(g,'Change plans'); g.wait_for_timeout(300); btn(g,'Take a break',False); g.wait_for_timeout(300); shot(g,'a',False); seg(g,'A few days'); g.wait_for_timeout(150); btn(g,'Start break'); g.wait_for_timeout(400); print(g.evaluate(last)['until']); shot(g,'b',False)
    day(g,'2027-01-07'); btn(g,'I need longer'); g.wait_for_timeout(300); shot(g,'c',False); btn(g,'Change my break'); g.wait_for_timeout(300); print(g.evaluate(last)['day'],g.evaluate(last)['until'],g.locator('h1').inner_text())
    day(g,'2027-01-08','calendar'); g.wait_for_timeout(300); shot(g,'d',False)
    day(g,'2027-01-08'); btn(g,"I'm back"); g.wait_for_timeout(300); print(g.evaluate(last)['until'],'|',g.locator('h1').inner_text())
    for d in ('2027-01-08','2027-01-09','2027-01-10'):
        day(g,d); print(d,g.locator('h1').inner_text(),'|',g.locator('.coach').all_inner_texts())
        if g.get_by_role('button',name='Start workout').count(): break
    shot(g,'e',False); btn(g,'Go lighter today'); g.wait_for_timeout(300); print(g.evaluate("JSON.parse(localStorage['ease-in-session-v1']).light"))
    print(errs); montage(list('abcde'),'/tmp/m47.png',844)
