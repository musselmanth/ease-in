import sys; sys.path.insert(0, __import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
R=lambda e,w:{"exercise":e,"weight":w,"aim":10,"plannedSets":3,"sets":[10,10,10],"feel":"good"}
T=lambda g:print('  ',g.locator('main').inner_text().replace('\n',' | ')[60:620])
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); prof={**P,'experience':'some','style':'full','week':['lift','rest','lift','rest','lift','rest','yoga']}
    days=[datetime.date(2026,11,1)+datetime.timedelta(days=d) for d in range(0,63) if d%7 in(0,2,4)]
    ev=[{"type":"done","id":f"d{i}","at":5+i,"day":str(d),"workout":"ABC"[i%3],"results":[R('leg-press',100+5*(i//3)),R('chest-press',60+5*(i//3)),R('cable-row',70+5*(i//3))],"cardio":False} for i,d in enumerate(days)]
    D='2027-01-03'; ev.append({"type":"done","id":"am","at":900,"day":D,"workout":"A","results":[R('leg-press',150)],"cardio":True,"cardioMinutes":10})
    seed(g,prof,'2026-11-01',ev); g.evaluate(S); day(g,D); print('after the morning workout'); T(g); shot(g,'a')
    day(g,D,'workouts'); btn(g,'Arms Biceps',False); g.wait_for_timeout(300); btn(g,'Start'); btn(g,"I'm warm"); g.wait_for_timeout(200)
    for _ in range(40):
        if g.locator('.feel').count(): g.locator('.feel > button').nth(1).click()
        elif g.locator('.dock .button').count():
            t=g.locator('.dock .button').first.inner_text(); g.locator('.dock .button').first.click()
            if 'Finish workout' in t or 'Save' in t: break
        g.wait_for_timeout(60)
    g.wait_for_timeout(700); print(g.evaluate('location.hash')); shot(g,'b'); day(g,D); T(g); shot(g,'c'); day(g,D,'calendar'); shot(g,'d')
    print(g.evaluate("JSON.parse(localStorage['ease-in-log-v1']).slice(-2).map(e=>[e.type,e.day,e.workout,e.extra])"))
    # changes goal: style, focus, length and days
    day(g,'2027-01-04','settings'); btn(g,'Plan style',False); g.wait_for_timeout(300); shot(g,'e',False); g.locator('dialog').get_by_text('Upper and lower').first.click(force=True); btn(g,'Save'); g.wait_for_timeout(300)
    btn(g,'Extra focus',False); g.wait_for_timeout(300); g.locator('dialog').get_by_text('Legs',exact=False).first.click(force=True); btn(g,'Save'); g.wait_for_timeout(300); shot(g,'f'); day(g,'2027-01-05'); print('after changing goal'); T(g); shot(g,'g')
    day(g,'2027-01-05','progress'); print(g.locator('main').inner_text()[:200].replace('\n',' | '))
    print(errs); montage(list('abcdefg'),'/tmp/m33.png',1400)
