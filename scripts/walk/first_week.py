import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from phone import *
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); day(g,'2027-01-03')
    g.get_by_role('button').first.click(); g.wait_for_selector('form')
    g.get_by_label('Age').fill('35'); g.get_by_label('Weight in').first.fill('200'); seg(g,'Male'); shot(g,'s1')
    for t in ['Continue','Continue','Continue','Make my plan']: btn(g,t)
    g.wait_for_selector('.tour-card'); btn(g,'Skip')
    g.wait_for_timeout(500); shot(g,'plan',False)
    def workout(d,extra=0,snap=None):
        day(g,d); 
        if g.get_by_role('button',name='Start workout').count()==0: print('no lift',d); return
        btn(g,'Start workout'); btn(g,"I'm warm"); n=0
        while g.get_by_text('Finish workout').count()==0:
            k=0
            while g.get_by_role('button',name='Finish set',exact=False).count():
                if extra and k==0 and n==0:
                    g.locator('.set-weight .stepper > button').last.click()
                if extra and k==0: g.locator('.sets .stepper button').last.click()
                g.get_by_role('button',name='Finish set',exact=False).click(); k+=1
                if snap and n==0 and k==1: g.wait_for_timeout(200); g.screenshot(path=f'/tmp/u_{snap}.png')
            g.locator('.feel button').nth(1).click(); n+=1
        btn(g,'Finish workout'); g.wait_for_selector('.finish')
    workout('2027-01-03'); g.wait_for_timeout(350); g.screenshot(path='/tmp/u_f1.png'); g.wait_for_timeout(1200); shot(g,'f2')
    workout('2027-01-07'); workout('2027-01-10',1,'set'); g.wait_for_timeout(1300); shot(g,'f3')
    day(g,'2027-01-12'); shot(g,'today'); btn(g,'Add activity'); shot(g,'log',False)
    day(g,'2027-01-12','progress'); shot(g,'prog')
    g.get_by_role('button',name='See all badges').click(); shot(g,'badges')
    day(g,'2027-01-12','settings'); btn(g,'About you',False); g.wait_for_timeout(300); seg(g,'Kilograms'); shot(g,'kg',False); btn(g,'Save'); g.wait_for_timeout(200); day(g,'2027-01-12'); shot(g,'kgtoday')
    print(errs)
    montage(['s1','plan','f1','f2','f3'],'/tmp/m1.png'); montage(['set','today','log','prog','badges','kg','kgtoday'],'/tmp/m2.png',1500)
