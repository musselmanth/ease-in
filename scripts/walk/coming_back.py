import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
R=[{"exercise":e,"weight":w,"aim":10,"plannedSets":3,"sets":[10,10,10],"feel":"hard"} for e,w in [("chest-press",75),("cable-row",90),("leg-press",150)]]
ev=[{"type":"done","id":f"d{i}","at":3+i,"day":d,"workout":w,"results":R,"cardio":True,"cardioMinutes":10,"minutes":42} for i,(d,w) in enumerate([("2027-01-03","upper1"),("2027-01-04","lower1"),("2027-01-06","upper2"),("2027-01-07","lower2"),("2027-01-10","upper1")])]
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); seed(g,P,extra=ev); day(g,'2027-02-14'); shot(g,'a',False); day(g,'2027-02-14','calendar'); shot(g,'b',False); btn(g,'Previous month'); g.wait_for_timeout(300); shot(g,'c',False); day(g,'2027-02-14','progress'); shot(g,'d',False); day(g,'2027-01-11'); shot(g,'e',False)
    print(errs); montage(list('abcde'),'/tmp/m15.png')
