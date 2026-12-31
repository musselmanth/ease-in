from playwright.sync_api import sync_playwright
import datetime,json,sys
U='http://localhost:8799/'
errs=[]
def ctx(b,w=390,h=844,dark=False):
    c=b.new_context(viewport={'width':w,'height':h},timezone_id='America/Denver',color_scheme='dark' if dark else 'light'); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.on('console',lambda m: errs.append(m.text) if m.type=='error' and '404' not in m.text else None); g.on('dialog',lambda d:d.accept()); return g
def day(g,s,route=''): g.clock.set_fixed_time(datetime.datetime.fromisoformat(s+'T19:00:00+00:00')); g.goto('about:blank'); g.goto(U+'#/'+route); g.wait_for_selector('h1')
def btn(g,t,ex=True): g.get_by_role('button',name=t,exact=ex).first.click()
def seg(g,t): g.get_by_label(t,exact=True).first.check(force=True)
def shot(g,n,full=True): g.wait_for_timeout(250); g.screenshot(path=f'/tmp/u_{n}.png',full_page=full)
def montage(names,out,h=1300):
    from PIL import Image
    a=[Image.open(f'/tmp/u_{n}.png').convert('RGB') for n in names];a=[i.crop((0,0,i.width,min(i.height,h))) for i in a]
    w=Image.new('RGB',(sum(i.width+10 for i in a),max(i.height for i in a)),'#888');x=0
    for i in a:w.paste(i,(x,0));x+=i.width+10
    w.save(out)
