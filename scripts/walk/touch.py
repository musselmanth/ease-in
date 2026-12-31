import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from phone import *
P={"sex":"male","age":35,"weightLb":200,"experience":"regular","style":"split","week":["lift","lift","rest","lift","lift","rest","yoga"]}
def seed(g,prof,d='2027-01-03',extra=[]):
    g.goto(U); ev=[{"type":"profile","day":d,"profile":prof,"id":"a","at":1}]+extra
    g.evaluate("l=>localStorage.setItem('ease-in-log-v1',JSON.stringify(l))",ev)
if __name__=='__main__':
  with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,timezone_id='America/Denver'); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e)))
    seed(g,P); day(g,'2027-01-03'); shot(g,'a',False)
    g.get_by_role('button',name='Change',exact=False).filter(has_text='Full gym').click(); g.wait_for_timeout(300); g.locator('dialog').get_by_text('No equipment').click(); seg(g,'A few days'); shot(g,'b',False)
    btn(g,'Change my workout'); shot(g,'c',False)
    btn(g,'Start workout'); btn(g,"I'm warm"); g.locator('.stepper .amount').first.click(); shot(g,'d',False)
    day(g,'2027-01-03','calendar'); shot(g,'e',False)
    cdp=c.new_cdp_session(g)
    def swipe(x0,x1,y,sel=None):
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x0,'y':y}]})
        for i in range(1,9): cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x0+(x1-x0)*i/8,'y':y}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    swipe(320,80,300); g.wait_for_timeout(300); print(g.locator('h1').inner_text()); shot(g,'f',False)
    swipe(80,320,300); g.wait_for_timeout(300); print(g.locator('h1').inner_text())
    day(g,'2027-01-03','settings'); btn(g,'Plan style',False); g.wait_for_timeout(300); shot(g,'g',False); g.locator('dialog').get_by_text('Push, pull, legs').click(); g.wait_for_timeout(200); 
    swipe(195,195,0) if False else None
    btn(g,'Save'); day(g,'2027-01-03'); shot(g,'h',False); day(g,'2027-01-03','routine'); shot(g,'i',False)
    print(errs); montage(list('abcdefghi'),'/tmp/m3.png')
