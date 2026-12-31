import sys,re; sys.path.insert(0,__import__('os').path.dirname(__file__))
import phone; phone.U='http://localhost:8799/'
from touch import *
import touch; 
U='http://localhost:8799/'; touch.U=U
def dev(b,name):
    c=b.new_context(viewport={'width':390,'height':844},timezone_id='America/Denver'); g=c.new_page()
    g.on('pageerror',lambda e:errs.append((name,str(e)))); g.on('console',lambda m: errs.append((name,m.text)) if m.type=='error' else None); g.on('dialog',lambda d:d.accept())
    cdp=c.new_cdp_session(g); cdp.send('WebAuthn.enable'); a=cdp.send('WebAuthn.addVirtualAuthenticator',{'options':{'protocol':'ctap2','transport':'internal','hasResidentKey':True,'hasUserVerification':True,'isUserVerified':True}})['authenticatorId']
    return g,cdp,a
log="JSON.parse(localStorage['ease-in-log-v1']||'[]').length"
acc="localStorage['ease-in-account-v1']"
def lift(g):
    btn(g,'Add activity'); btn(g,'Add it'); g.wait_for_timeout(2600)
with sync_playwright() as p:
    b=p.chromium.launch()
    A,ca,aa=dev(b,'A'); seed(A,P,'2026-12-30'); A.goto(U+'#/settings/saved'); A.reload(); A.wait_for_selector('dialog h2'); shot(A,'a',False)
    btn(A,'Save my plan'); A.wait_for_timeout(1500); shot(A,'b',False); print('A',A.evaluate(acc))
    cred=ca.send('WebAuthn.getCredentials',{'authenticatorId':aa})['credentials']; print('creds',len(cred),cred[0]['rpId'],cred[0].get('isResidentCredential'))
    B,cb,ab=dev(b,'B'); cb.send('WebAuthn.addCredential',{'authenticatorId':ab,'credential':cred[0]})
    B.goto(U); B.wait_for_selector('h1'); shot(B,'c',False); btn(B,'I already have a plan'); B.wait_for_timeout(400); shot(B,'d',False); btn(B,'Sign in'); B.wait_for_timeout(1800); shot(B,'e',False); print('B',B.evaluate(log),B.locator('h1').inner_text())
    lift(B); print('B after',B.evaluate(log),B.evaluate(acc))
    A.goto(U+'#/'); A.reload(); A.wait_for_timeout(1500); print('A sees',A.evaluate(log)); lift(A); B.reload(); B.wait_for_timeout(1500); print('B sees',B.evaluate(log))
    A.goto(U+'#/settings/saved'); A.wait_for_timeout(900); shot(A,'f',False); btn(A,'Add another device'); A.wait_for_timeout(900); shot(A,'g',False)
    A.evaluate("navigator.share=undefined; window.__c=''; Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.__c=t;return Promise.resolve()}}})"); btn(A,'Send myself a link instead'); link=A.evaluate('window.__c'); print(re.sub(r'\w{12,}','…',link))
    C,cc,ac=dev(b,'C'); seed(C,{**P,'style':'full','week':['lift','rest','rest','rest','rest','rest','rest']},'2026-12-30',[{"type":"active","day":"2026-12-30","activity":"run","minutes":20,"effort":2,"id":"cx","at":5}])
    C.goto(link); C.reload(); C.wait_for_selector('.join h1'); shot(C,'h',False); btn(C,'Add it here'); C.wait_for_timeout(1800); shot(C,'i',False); print('C',C.evaluate(log), C.evaluate("JSON.parse(localStorage['ease-in-log-v1']).filter(e=>e.type=='profile').length"))
    C.goto(link); C.reload(); btn(C,'Add it here'); C.wait_for_timeout(700); print('reuse:',C.locator('.problem').inner_text())
    A.goto(U+'#/settings/saved'); A.reload(); A.wait_for_timeout(1200); btn(A,'Delete saved copy'); A.wait_for_timeout(800); B.reload(); B.wait_for_timeout(1500); print('B signed out',B.evaluate(acc),B.evaluate(log)); shot(B,'j',False)
    print(errs); montage(list('abcdefghij'),'/tmp/m8.png')
