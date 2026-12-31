import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); seed(g,{**P,"barbells":True}); day(g,'2027-01-03'); shot(g,'a',False)
    day(g,'2027-01-03','workouts'); shot(g,'b')
    btn(g,'Arms Biceps',False); g.wait_for_timeout(300); shot(g,'c',False); btn(g,'Start'); btn(g,"I'm warm"); shot(g,'d',False)
    while g.get_by_text('Finish workout').count()==0:
        while g.get_by_role('button',name='Finish set',exact=False).count(): g.get_by_role('button',name='Finish set',exact=False).click()
        g.locator('.feel button').nth(1).click()
    btn(g,'Add another exercise'); g.get_by_placeholder('Search by').fill('swing'); shot(g,'e',False); btn(g,'Kettlebell swing',False); g.wait_for_timeout(200); shot(g,'f',False)
    btn(g,'Finish set 1',False); btn(g,'Skip exercise'); btn(g,'Finish workout'); g.wait_for_timeout(1500); shot(g,'g',False)
    day(g,'2027-01-03','calendar'); shot(g,'h',False)
    day(g,'2027-01-03','workouts'); btn(g,'Seven-minute',False); btn(g,'Get set up'); g.wait_for_timeout(500); btn(g,'Start'); g.wait_for_timeout(500); btn(g,'Skip ahead'); g.wait_for_timeout(500); shot(g,'i',False)
    btn(g,'Leave'); btn(g,'Stop without saving'); 
    day(g,'2027-01-03','build'); btn(g,'Add an exercise'); btn(g,'Barbell squat',False); btn(g,'Plank',False); btn(g,'Close'); g.wait_for_timeout(200); g.get_by_label('Name').fill('Saturday'); shot(g,'j',False); btn(g,'Save workout'); g.wait_for_timeout(400); shot(g,'k')
    day(g,'2027-01-03','exercises'); shot(g,'l',False)
    day(g,'2027-01-04'); btn(g,'Start workout'); btn(g,"I'm warm"); shot(g,'m',False)
    print(errs); montage(list('abcdef'),'/tmp/m4.png',1900); montage(list('ghijklm'),'/tmp/m5.png',1500)
