"""Restoring a cut-off copy, a damaged one, and one that's older than what's here."""
import sys,json; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
R=lambda e,w:{"exercise":e,"weight":w,"aim":10,"plannedSets":2,"sets":[10,10],"feel":"good"}
d=lambda i,day,w,**k:{"type":"done","id":i,"at":int(i)+5,"day":day,"workout":w,"results":[R('leg-press',90),R('chest-press',50)],"cardio":True,"cardioMinutes":10,**k}
W=['lift','rest','lift','rest','lift','rest','yoga']; D='2027-01-14'
prof={"type":"profile","id":"p","at":1,"day":"2027-01-03","profile":{**P,'experience':'some','style':'full','week':W}}
good=[prof,d('1','2027-01-03','A'),d('2','2027-01-05','B')]
bad=good+[d('3','2027-01-07','C',results=None),d('4','2027-01-08','A',results=[{"exercise":"nope","weight":1,"aim":1,"plannedSets":1,"sets":[1],"feel":"good"},{"exercise":"leg-press"}]),{"type":"active","id":"5","at":9,"day":"2027-01-09"},{"type":"done"},None,"x",{"type":"template","id":"6","at":10,"day":D,"template":"t","name":"T"},{"type":"prefer","id":"7","at":11,"day":D,"slot":"A-legs","exercise":"nope"}]
wrap=lambda log:json.dumps({"app":"ease-in","version":1,"log":log})
with sync_playwright() as p:
    b=p.chromium.launch()
    for name,text in [('cut off',wrap(good)[:-40]),('other file','{"a":1}'),('damaged',wrap(bad)),('older',wrap(good))]:
        g=b.new_context(viewport={'width':390,'height':844},timezone_id='America/Denver').new_page(); g.on('pageerror',lambda e:errs.append(name+' '+str(e))); asked=[]; g.on('dialog',lambda x:(asked.append(x.message),x.accept()))
        seed(g,prof['profile'],'2027-01-03',[d(str(i+20),x,'A') for i,x in enumerate(['2027-01-03','2027-01-07','2027-01-10'])]); g.evaluate(S); day(g,D,'settings'); btn(g,'Download a copy',False); g.wait_for_timeout(300)
        g.locator('input[type=file]').set_input_files({'name':'c.json','mimeType':'application/json','buffer':text.encode()}); g.wait_for_timeout(700)
        print(name,'| asked:',asked,'| says:',g.locator('[role=alert]').all_inner_texts(),g.locator('.toast').all_inner_texts(),'| kept:',g.evaluate("JSON.parse(localStorage['ease-in-log-v1']).length"))
        for h in ('','calendar','progress','workouts','settings'): day(g,D,h); t=g.locator('main').inner_text(); print('   ',h or 'today','BROKEN' if 'went wrong' in t or not t else 'ok',end='')
        print()
    print(errs)
