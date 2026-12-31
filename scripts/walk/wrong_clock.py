"""Workouts logged while the phone's date was wrong, then the date is fixed."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
R=lambda e,w:{"exercise":e,"weight":w,"aim":10,"plannedSets":2,"sets":[10,10],"feel":"good"}
with sync_playwright() as p:
    b=p.chromium.launch(); D='2027-01-14'
    d=lambda i,day,w,at:{"type":"done","id":i,"at":at,"day":day,"workout":w,"results":[R('leg-press',90),R('chest-press',50)],"cardio":True,"cardioMinutes":10}
    old=[d('1','2027-01-03','A',5),d('2','2027-01-07','B',6),d('3','2027-01-10','A',7)]
    for k,extra in [('a',[d('x','2027-01-15','B',8)]),('b',[d('x','2028-06-01','B',8)]),('c',[d('x','2020-01-01','B',8)])]:
        g=ctx(b); seed(g,{**P,'experience':'some','style':'full','week':['lift','rest','lift','rest','lift','rest','yoga']},'2027-01-03',old+extra); g.evaluate(S)
        day(g,D); shot(g,k); print(extra[0]['day'],'|',g.locator('main').inner_text().replace('\n',' ')[:330])
        for h in ('calendar','progress','settings'): day(g,D,h); print('  ',h,g.locator('main').inner_text().replace('\n',' ')[-150 if h=='calendar' else 0:][:150])
    print(errs); montage(list('abc'),'/tmp/m42.png',1100)
