import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from phone import *
log=[{"type":"profile","day":"2026-12-31","profile":{"sex":"male","age":35,"weightLb":200,"experience":"new","week":["lift","rest","lift","rest","lift","rest","yoga"]},"id":"a","at":1},
{"type":"done","day":"2026-12-31","workout":"A","cardio":True,"results":[{"exercise":"leg-press","weight":90,"aim":10,"plannedSets":2,"sets":[10,10],"feel":"good"}],"id":"b","at":2},{"type":"activity","day":"2027-01-02","done":True,"id":"c","at":3}]
ses={"day":"2027-01-03","workout":"B","step":1,"items":[{"options":["goblet-squat","leg-press"],"exercise":"goblet-squat","weight":25,"aim":10,"plannedSets":2,"reps":10,"sets":[10]}]}
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-proxy-server']); g=ctx(b); g.goto(U); g.evaluate("([l,s])=>{localStorage.setItem('ease-in-log-v1',JSON.stringify(l));localStorage.setItem('ease-in-session-v1',JSON.stringify(s))}",[log,ses]); day(g,'2027-01-03')
    print(g.inner_text('h1')); g.get_by_role('link',name='Continue workout').click(); btn(g,'Use something else') if g.get_by_role('button',name='Use something else').count() else None
    btn(g,'Finish set 2',False); g.locator('.feel button').nth(1).click(); btn(g,'Finish workout'); g.wait_for_selector('.summary'); print(g.inner_text('h1'))
    for r in ('','calendar','progress','settings','routine'): g.goto(U+'#/'+r); g.wait_for_timeout(150)
    print(errs)
