import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
import phone; phone.U='http://localhost:8799/'
from touch import *
import touch; U='http://localhost:8799/'; touch.U=U
FAKE="""()=>{const k=btoa(String.fromCharCode(...new Uint8Array(65).fill(4))).replace(/=+$/,'');let sub=null;const mk=()=>({toJSON:()=>({endpoint:'https://fcm.googleapis.com/fcm/send/x',keys:{p256dh:window.__k,auth:'AAAAAAAAAAAAAAAAAAAAAA'}}),unsubscribe:async()=>{sub=null}});PushManager.prototype.getSubscription=async()=>window.__sub;PushManager.prototype.subscribe=async()=>{const p=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);window.__k=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('raw',p.publicKey)))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');return window.__sub=mk()};window.__sub=null}"""
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':390,'height':844},timezone_id='America/Denver'); c.grant_permissions(['notifications'],origin='http://localhost:8799'); g=c.new_page(); g.add_init_script("window.__p='default';Object.defineProperty(Notification,'permission',{get:()=>window.__p});Notification.requestPermission=async()=>window.__p='granted'")
    g.on('pageerror',lambda e:errs.append(str(e))); g.on('dialog',lambda d:d.accept())
    seed(g,{**P,'experience':'some'},'2026-12-30',[{"type":"done","id":"d","at":3,"day":"2026-12-30","workout":"A","results":[],"cardio":False}]); g.goto(U+'#/settings/reminders'); g.reload(); g.wait_for_selector('dialog'); g.evaluate('('+FAKE+')()'); g.wait_for_timeout(500); shot(g,'a',False)
    g.locator('input[type=time]').fill('05:00'); btn(g,'Turn on reminders'); g.wait_for_timeout(1800); shot(g,'b',False)
    btn(g,'Different time on weekends'); g.wait_for_timeout(500); shot(g,'e',False); g.locator('.toggle input').nth(1).check(); g.wait_for_timeout(400); g.locator('dialog').evaluate('d=>d.scrollTo(0,9999)'); shot(g,'c',False)
    print(g.evaluate("fetch('/api/me',{method:'POST',body:'{}'}).then(r=>r.json())"))
    w=c.service_workers[0]
    w.evaluate("""()=>{self.__n=[];self.registration.showNotification=async(t,o)=>{self.__n.push([t,o])}}""")
    msg={"kind":"day","title":"Upper body 1 today","body":"About 45 minutes.","url":"#/","day":"2026-12-31","actions":[{"action":"move","title":"Move to tomorrow"}]}
    import json,datetime
    w.evaluate("(m)=>self.dispatchEvent(new PushEvent('push',{data:m}))",json.dumps(msg)); g.wait_for_timeout(300)
    today=g.evaluate("new Date().toLocaleDateString('en-CA',{timeZone:'America/Denver'})")
    w.evaluate("(d)=>{const e=new ExtendableEvent('notificationclick');e.notification={data:{url:'#/',day:d},close(){}};e.action='move';e.waitUntil=()=>{};self.dispatchEvent(e)}",today); g.wait_for_timeout(1500)
    print(w.evaluate("self.__n.map(([t,o])=>[t,o.body,o.actions.map(a=>a.title)])"))
    print('log', g.evaluate("JSON.parse(localStorage['ease-in-log-v1']).map(e=>e.type)"))
    btn(g,'Turn all off'); g.wait_for_timeout(600); shot(g,'d',False)
    print(errs); montage(list('abecd'),'/tmp/m9.png')
