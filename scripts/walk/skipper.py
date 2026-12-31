"""Three weeks of someone who skips more than they go."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
R=lambda e,w:{"exercise":e,"weight":w,"aim":10,"plannedSets":2,"sets":[10,10],"feel":"good"}
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b)
    d=lambda i,day,w:{"type":"done","id":i,"at":5,"day":day,"workout":w,"results":[R('leg-press',90),R('chest-press',50)],"cardio":False}
    ev=[d('1','2027-01-03','A'),d('2','2027-01-07','B'),{"type":"skip","id":"s1","at":6,"day":"2027-01-10","skipped":True},{"type":"skip","id":"s2","at":7,"day":"2027-01-11","skipped":True}]
    seed(g,{**P,'experience':'new','style':'full','week':['lift','rest','lift','rest','lift','rest','yoga']},'2027-01-03',ev); g.evaluate(S)
    for i,D in enumerate(['2027-01-12','2027-01-14','2027-01-17','2027-01-21']):
        day(g,D); shot(g,'abcd'[i]); print(D,g.locator('main').inner_text()[60:420].replace('\n',' | '))
    btn(g,'Change plans'); g.wait_for_timeout(400); shot(g,'e',False); btn(g,'Close'); day(g,'2027-01-21','calendar'); shot(g,'f'); day(g,'2027-01-21','progress'); shot(g,'g')
    ev=[d(str(i),x,'AB'[i%2]) for i,x in enumerate(['2027-01-03','2027-01-07','2027-01-10','2027-01-14','2027-01-22','2027-01-28'])]
    seed(g,{**P,'experience':'new','style':'full','week':['lift','rest','lift','rest','lift','rest','yoga']},'2027-01-03',ev); g.evaluate(S); day(g,'2027-01-31'); shot(g,'h',False); g.get_by_text('Change your days').click(); g.wait_for_timeout(500); shot(g,'i',False)
    print(errs); montage(list('adhi'),'/tmp/m37.png',1300)
