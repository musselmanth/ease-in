"""A nudge that arrives during a workout: quiet in view, helpful when hidden, normal afterwards."""
import sys,json; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':390,'height':844},timezone_id='America/Denver'); g=c.new_page(); D='2027-01-03'
    g.on('pageerror',lambda e:errs.append(str(e))); g.goto('http://localhost:8799/'); g.wait_for_timeout(2500)
    seed(g,{**P,'experience':'some'},D); g.evaluate(S); day(g,D); w=c.service_workers[0]
    w.evaluate("()=>{self.__n=[];self.registration.showNotification=async(t,o)=>{self.__n.push([t,o.actions.length])}}")
    def push(vis,label):
        w.evaluate("([m,v])=>{self.__n.length=0;self.clients.matchAll=async()=>[{visibilityState:v}];self.dispatchEvent(new PushEvent('push',{data:m}))}",[json.dumps({"kind":"later","title":"Still time for workout A","body":"","url":"#/","day":D,"actions":[{"action":"move","title":"Move to tomorrow"}]}),vis]); g.wait_for_timeout(400); print(label,w.evaluate('self.__n'))
    push('visible','before starting:'); btn(g,'Start workout'); g.wait_for_timeout(400); push('visible','lifting, in view:'); push('hidden','lifting, phone locked:')
    btn(g,'Leave'); btn(g,'Throw it away'); g.wait_for_timeout(400); push('hidden','after leaving:'); print(errs)
