"""Back after five months: the first workout, then the second one with different exercises."""
import sys,os; sys.path.insert(0,os.path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true,\"hideInstall\":true}')"
R=lambda e,w:{"exercise":e,"weight":w,"aim":10,"plannedSets":2,"sets":[10,10],"feel":"good"}
W={'A':[('leg-press',170),('chest-press',90),('cable-row',100)],'B':[('goblet-squat',55),('lat-pulldown',110),('db-shoulder-press',30),('leg-curl',90)]}
rows=lambda g:[' '.join(x.split('\n')) for x in g.locator('.targets li').all_inner_texts()]
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); ev=[]
    for i in range(10): ev.append({"type":"done","id":f"d{i}","at":5+i,"day":str(datetime.date(2026,7,5)+datetime.timedelta(days=2*i)),"workout":'AB'[i%2],"results":[R(*x) for x in W['AB'[i%2]]],"cardio":False})
    seed(g,{**P,'experience':'regular','style':'full','minutes':60,'week':['lift','rest','lift','rest','lift','rest','rest']},'2026-07-05',ev); g.evaluate(S)
    day(g,'2027-01-03'); shot(g,'a',False); print(g.locator('h1').inner_text(),rows(g)); g.locator('.targets li button').first.click(); g.wait_for_timeout(400); shot(g,'b',False); print(g.locator('dialog p').nth(1).inner_text())
    g.evaluate("e=>{const l=JSON.parse(localStorage['ease-in-log-v1']);l.push(e);localStorage['ease-in-log-v1']=JSON.stringify(l)}",{"type":"done","id":"n","at":99,"day":"2027-01-03","workout":"C","results":[R('incline-press',30)],"cardio":False})
    day(g,'2027-01-05'); shot(g,'c',False); print(g.locator('h1').inner_text(),rows(g)); print(errs); montage(list('abc'),'/tmp/m51.png',844)
