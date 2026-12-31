"""A 70-year-old's rest day: the nudge, then the whole balance practice, with every new drawing at three points."""
import sys,os; sys.path.insert(0,os.path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true,\"hideInstall\":true}')"
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); seed(g,{**P,'age':70,'experience':'new','style':'full','week':['lift','rest','lift','rest','lift','rest','rest']},'2027-01-03',[{"type":"done","id":"d","at":3,"day":"2027-01-03","workout":"A","results":[],"cardio":False}]); g.evaluate(S)
    T='2027-01-04'; day(g,T); shot(g,'a',False); btn(g,'Start balance practice'); g.wait_for_timeout(900)
    n=0
    for i in range(4):
        print(g.locator('h1').inner_text(),'|',g.locator('.figure').inner_text().replace('\n',' / '))
        if i==0: shot(g,'b',False)
        for k,wait in enumerate((0,1400,1700)): g.wait_for_timeout(wait); g.locator('.figure .scene').screenshot(path=f'/tmp/u_fig{i}{k}.png')
        if i<3: btn(g,'Skip this one'); g.wait_for_timeout(500)
    btn(g,'Start'); g.wait_for_timeout(200)
    g.clock.set_fixed_time(datetime.datetime.fromisoformat(T+'T19:03:00+00:00')); g.wait_for_timeout(600); shot(g,'c',False); btn(g,'Save it'); g.wait_for_timeout(400); print(g.evaluate("JSON.parse(localStorage['ease-in-log-v1']).at(-1)")); g.clock.set_fixed_time(datetime.datetime.fromisoformat(T+'T19:03:30+00:00')); g.reload(); g.wait_for_timeout(500); print('nudge after:',g.get_by_role('button',name='Start balance practice').count()); shot(g,'d',False)
    print(errs); montage(list('abcd'),'/tmp/m48.png',844)
    from PIL import Image
    im=[[Image.open(f'/tmp/u_fig{i}{k}.png').convert('RGB') for k in range(3)] for i in range(4)]; w,h=im[0][0].size
    W=Image.new('RGB',(w*3+20,h*4+30),'#888'); [[W.paste(im[i][k].resize((w,h)),(k*(w+10),i*(h+10))) for k in range(3)] for i in range(4)]; W.save('/tmp/m49.png')
