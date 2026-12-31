"""Speed with five years of workouts, on a phone six times slower than this computer."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
R=lambda e,w:{"exercise":e,"weight":w,"aim":10,"plannedSets":3,"sets":[10,10,10],"feel":"good"}
X=['leg-press','chest-press','cable-row','db-rdl','lateral-raise','cable-curl','plank']
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); D0=datetime.date(2022,1,2)
    ev=[]
    for i in range(0,1820):
        d=D0+datetime.timedelta(days=i)
        if i%7 in (0,2,4): ev.append({"type":"done","id":f"d{i}","at":5+i,"day":str(d),"workout":"ABC"[(i//2)%3],"results":[R(x,50+5*(i//60)) for x in X],"cardio":True,"cardioMinutes":10})
        elif i%7==6: ev.append({"type":"active","id":f"a{i}","at":5+i,"day":str(d),"activity":"yoga","minutes":60,"effort":0})
    seed(g,{**P,'experience':'some','style':'full','week':['lift','rest','lift','rest','lift','rest','yoga']},'2022-01-02',ev); g.evaluate("localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')")
    print('events',len(ev),'kB',g.evaluate("localStorage['ease-in-log-v1'].length")//1000)
    n=g.context.new_cdp_session(g); n.send('Emulation.setCPUThrottlingRate',{'rate':6})
    g.add_init_script("window.LT=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>LT.push(e.duration|0))).observe({type:'longtask',buffered:true})")
    for h in ['','calendar','workouts','progress','settings']:
        day(g,'2026-12-27',h); g.reload(); g.wait_for_timeout(2500); print(h or 'today','long tasks',g.evaluate('LT'))
    g.evaluate('LT.length=0'); day(g,'2026-12-27',''); g.reload(); g.wait_for_timeout(2500); g.evaluate('LT.length=0'); btn(g,'Start workout'); g.wait_for_timeout(600); print('start',g.evaluate('LT')); btn(g,"I'm warm"); g.wait_for_timeout(600); g.evaluate('LT.length=0')
    g.locator('.dock .button').first.click(); g.wait_for_timeout(700); print('finish set',g.evaluate('LT')); print(errs)
