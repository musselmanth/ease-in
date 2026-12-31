"""The app open twice, and a sync whose reply never arrives."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
types="JSON.parse(localStorage['ease-in-log-v1']).map(e=>e.type+(e.extra?':'+e.extra:''))"
def finish(g):
    for _ in range(80):
        if g.locator('.feel').count(): g.locator('.feel > button').nth(1).click()
        else:
            g.locator('.dock .button').first.click()
            if g.evaluate('location.hash')=='#/summary': return
        g.wait_for_timeout(40)
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); D='2027-01-03'
    seed(g,{**P,'experience':'some','style':'full','week':['lift','rest','lift','rest','lift','rest','yoga']},D); g.evaluate(S); day(g,D)
    h=g.context.new_page(); h.on('pageerror',lambda e:errs.append(str(e))); day(h,D)
    btn(g,'Start workout'); g.wait_for_timeout(500); print('other tab:',h.locator('main h1').first.inner_text())
    btn(h,'Continue workout') if h.get_by_role('button',name='Continue workout').count() else h.get_by_text('Continue workout').click(); h.wait_for_timeout(300); btn(h,"I'm warm"); h.wait_for_timeout(300); print('first tab follows:',g.locator('h1').first.inner_text())
    finish(g); g.wait_for_timeout(600); print('finished in one, the other shows:',h.locator('h1').first.inner_text(),'| stored:',h.evaluate(types)); shot(h,'a',False)
    # Save the plan online the way Settings does, then lose the first reply to a sync.
    h.close(); r=g.evaluate("""async()=>{const events=JSON.parse(localStorage['ease-in-log-v1']);const r=await (await fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({events,zone:'America/Denver',device:'Test'})})).json();localStorage['ease-in-account-v1']=JSON.stringify({generation:r.generation,cursor:r.cursor,pending:[],savedAt:Date.now()});return r.cursor}""")
    g.reload(); g.wait_for_timeout(1500); calls=[]
    def handle(route):
        new='"active"' in route.request.post_data; calls.append(1) if new else None; r=route.fetch(); route.abort() if new and len(calls)==1 else route.fulfill(response=r)
    g.route('**/api/sync',handle); day(g,D); btn(g,'Add activity'); g.wait_for_timeout(300); g.locator('dialog .button').last.click(); g.wait_for_timeout(2600)
    acc="JSON.parse(localStorage['ease-in-account-v1']).pending.length"
    print('reply lost, still waiting to send:',g.evaluate(acc)); g.evaluate("window.dispatchEvent(new Event('online'))"); g.wait_for_timeout(1500)
    n=g.evaluate("fetch('/api/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({generation:0,cursor:0,events:[],zone:'America/Denver'})}).then(r=>r.json()).then(r=>[r.events.length,new Set(r.events.map(e=>e.id)).size])")
    print('sent again, waiting:',g.evaluate(acc),'| online copy, events and different ones:',n,'| here:',g.evaluate(types)); print(errs)
