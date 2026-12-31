"""Someone who only walks and does circuits."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b)
    seed(g,{**P,'experience':'new','style':'full','week':['walk','rest','walk','rest','walk','rest','yoga']}); g.evaluate(S); 
    day(g,'2027-01-03'); shot(g,'a')
    day(g,'2027-01-04'); pass; shot(g,'b')
    day(g,'2027-01-04','progress'); shot(g,'c'); pass
    day(g,'2027-01-04','workouts'); g.get_by_text('Low impact').first.click(); g.wait_for_timeout(400); shot(g,'d',False); btn(g,'Get set up'); g.wait_for_timeout(1000); shot(g,'e',False)
    print(g.locator('.countdown').count(),g.evaluate("(()=>{const t=document.querySelector('.track');return [t.scrollWidth,t.clientWidth]})()")); btn(g,'Start'); g.wait_for_timeout(500); shot(g,'f',False)
    g.evaluate("localStorage.removeItem('ease-in-timer-v1')"); g.evaluate("(()=>{const k='ease-in-log-v1',l=JSON.parse(localStorage[k]);for(const [i,d] of ['2027-01-03','2027-01-05'].entries())l.push({type:'active',id:'w'+i,at:9+i,day:d,activity:'walk',minutes:30,effort:1});localStorage[k]=JSON.stringify(l)})()"); day(g,'2027-01-06','progress'); shot(g,'g')
    print(errs); montage(list('acdefg'),'/tmp/m31.png',1500)
