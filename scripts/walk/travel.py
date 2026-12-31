"""A second phone changes to kilograms during a workout, and a reminder arrives after a flight."""
import sys,os,json; sys.path.insert(0,os.path.dirname(__file__))
from touch import *
U='http://localhost:8799/'
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
SES="JSON.parse(localStorage['ease-in-session-v1']||'null')?.items.map(i=>i.weight)"
def dev(b,zone='America/Denver'):
    c=b.new_context(viewport={'width':390,'height':844},timezone_id=zone); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.on('dialog',lambda d:d.accept()); return c,g
api="([p,b])=>fetch('/api/'+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json())"
with sync_playwright() as p:
    b=p.chromium.launch(); ca,A=dev(b); D=A.evaluate("new Date().toLocaleDateString('en-CA',{timeZone:'America/Denver'})")
    seed(A,{**P,'experience':'some','style':'full','week':['lift']*7},D); A.evaluate(S)
    log=A.evaluate("JSON.parse(localStorage['ease-in-log-v1'])")
    r=A.evaluate(api,['account',{'events':log,'zone':'America/Denver','device':'A'}])
    A.evaluate("a=>localStorage.setItem('ease-in-account-v1',JSON.stringify(a))",{'generation':r['generation'],'cursor':r['cursor'],'pending':[],'kept':True,'savedAt':1})
    link=A.evaluate(api,['link',{}])['link']
    cb,B=dev(b); B.goto(link); B.reload(); btn(B,'Add it here'); B.wait_for_timeout(1500); B.evaluate(S)
    A.goto(U+'#/'); A.reload(); A.wait_for_timeout(800); btn(A,'Start workout'); A.wait_for_timeout(300); btn(A,"I'm warm"); A.wait_for_timeout(300); print('A before',A.evaluate(SES)); shot(A,'a',False)
    B.goto(U+'#/'); B.reload(); B.wait_for_timeout(1200)
    prof=B.evaluate("JSON.parse(localStorage['ease-in-log-v1']).filter(e=>e.type=='profile').at(-1)")
    prof['profile']['units']='kg'; prof.update(id='kgswitch-'+D+str(id(b)),at=prof['at']+10**10)
    acc=B.evaluate("JSON.parse(localStorage['ease-in-account-v1'])"); B.evaluate(api,['sync',{'generation':acc['generation'],'cursor':acc['cursor'],'events':[prof],'zone':'America/Denver'}])
    A.evaluate("dispatchEvent(new Event('online'))"); A.wait_for_timeout(1500); print('A after',A.evaluate(SES)); shot(A,'b',False)
    A.reload(); A.wait_for_timeout(700); print('A reload',A.evaluate(SES))
    # The service worker in another time zone answers a reminder that was worked out for Denver.
    cc,C=dev(b,'America/Los_Angeles'); C.goto(U); C.wait_for_timeout(1500); w=cc.service_workers[0]
    w.evaluate("()=>{self.__n=[];self.__f=[];self.registration.showNotification=async t=>{self.__n.push(t)};self.fetch=async(u,o)=>{self.__f.push([u,o.body]);return new Response('{}')}}")
    for z in ('America/Denver','America/Los_Angeles'): w.evaluate("m=>self.dispatchEvent(new PushEvent('push',{data:m}))",json.dumps({'kind':'day','title':'Hi '+z,'body':'x','zone':z}))
    C.wait_for_timeout(400); print(w.evaluate('[self.__n,self.__f]')); print(errs); montage(['a','b'],'/tmp/m45.png')
