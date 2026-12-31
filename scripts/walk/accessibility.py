import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
# Needs axe-core: npm i axe-core, then pass the path to axe.min.js
AXE=open(sys.argv[1] if len(sys.argv)>1 else '/tmp/axe/node_modules/axe-core/axe.min.js').read()
R=[{"exercise":"chest-press","weight":75,"aim":10,"plannedSets":3,"sets":[10,10,10],"feel":"good"}]
found={}
def check(g,name):
    g.wait_for_timeout(500); g.evaluate(AXE)
    for v in g.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>[v.id,v.help,v.nodes.map(n=>n.target.join(' ')+' | '+(n.any[0]?.message||'').slice(0,110))]))"):
        found.setdefault((v[0],v[1]),[]).append((name,len(v[2]),v[2][0]))
with sync_playwright() as p:
    b=p.chromium.launch()
    for dark in (False,True):
        t='dark ' if dark else ''
        c=b.new_context(viewport={'width':390,'height':844},timezone_id='America/Denver',color_scheme='dark' if dark else 'light',bypass_csp=True,reduced_motion='reduce'); g=c.new_page(); g.on('dialog',lambda d:d.accept())
        day(g,'2027-01-03'); check(g,t+'welcome'); btn(g,'Build my plan'); check(g,t+'setup1'); g.get_by_label('Age').fill('30'); g.get_by_label('Weight in').first.fill('150')
        for i in (2,3,4): btn(g,'Continue'); check(g,t+f'setup{i}')
        seed(g,P,extra=[{"type":"done","id":"d","at":3,"day":"2027-01-03","workout":"upper1","results":R,"cardio":False,"minutes":42}])
        for r in ['','calendar','workouts','progress','settings','routine','exercises','build','summary']: day(g,'2027-01-04',r); check(g,t+(r or 'today'))
        day(g,'2027-01-04'); btn(g,'Change plans'); check(g,t+'change'); btn(g,'Close'); btn(g,'Start workout'); check(g,t+'warm'); btn(g,"I'm warm"); check(g,t+'set'); btn(g,'Finish set 1',False); check(g,t+'rest'); btn(g,'Finish set 2',False)
        if g.locator('.feel').count()==0: btn(g,'Finish set 3',False)
        check(g,t+'feel'); btn(g,'Leave'); check(g,t+'leave')
        for s in ['saved','reminders']: day(g,'2027-01-04','settings/'+s); check(g,t+s)
for (i,h),w in found.items(): print(f'{i}: {h}\n   on {sorted(set(x[0] for x in w))}\n   e.g. {w[0][2]}')
print(len(found),'kinds of problem')
