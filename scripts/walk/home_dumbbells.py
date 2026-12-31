"""Four months at home with dumbbells, for someone whose heaviest pair is 25 lb."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); ev=[]
    R=lambda e,w:{"exercise":e,"weight":w,"aim":12,"plannedSets":3,"sets":[12,12,12],"feel":"easy"}
    X={'A':['goblet-squat','db-bench','db-row','db-rdl','lateral-raise'],'B':['step-up','db-shoulder-press','db-curl'],'C':['db-split-squat','floor-press','hammer-curl']}
    for i in range(48):
        d=datetime.date(2026,9,6)+datetime.timedelta(days=[0,2,4][i%3]+7*(i//3)); k='ABC'[i%3]
        ev.append({"type":"done","id":f"d{i}","at":5+i,"day":str(d),"workout":k,"results":[R(x,min(25,10+i//3)) for x in X[k]],"cardio":True,"cardioMinutes":10})
    seed(g,{**P,'experience':'some','style':'full','place':'dumbbells','week':['lift','rest','lift','rest','lift','rest','rest']},'2026-09-06',ev); g.evaluate(S)
    day(g,'2026-12-27','settings/place'); g.get_by_label('Your heaviest dumbbell').fill('25'); shot(g,'e',False); btn(g,'Save'); g.wait_for_timeout(300)
    for i,D in enumerate(['2026-12-27','2026-12-29','2026-12-31']): day(g,D); shot(g,'abc'[i])
    day(g,'2026-12-27'); btn(g,'Start workout'); btn(g,"I'm warm"); g.wait_for_timeout(400); shot(g,'d')
    print(g.locator('main').inner_text()[:500].replace('\n',' | ')); print(errs); montage(list('ecd'),'/tmp/m40.png',1300)
