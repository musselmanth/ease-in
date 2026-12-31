"""A whole exercise with the phone held sideways."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b,844,390); seed(g,P); g.evaluate(S); day(g,'2027-01-03')
    btn(g,'Start workout'); g.wait_for_timeout(300); shot(g,'a',False)
    btn(g,"I'm warm"); g.wait_for_timeout(300); shot(g,'b',False)
    def dock(): return g.evaluate("(()=>{const r=document.querySelector('.dock').getBoundingClientRect();return [r.top,r.bottom,innerHeight,document.documentElement.scrollWidth]})()")
    print(dock()); g.locator('.dock .button').first.click(); g.wait_for_timeout(500); shot(g,'c',False)
    for _ in range(8):
        if g.locator('.feel').count(): break
        g.locator('.dock .actions .button').first.click(); g.wait_for_timeout(200)
    shot(g,'d',False); g.evaluate('scrollTo(0,500)'); shot(g,'e',False); print(dock()); g.locator('.feel > button').nth(1).click(); g.wait_for_timeout(300); shot(g,'f',False)
    print(errs)
from PIL import Image
w=Image.new('RGB',(1704,1194),'#888')
for k,n in enumerate('abcdef'): w.paste(Image.open(f'/tmp/u_{n}.png').convert('RGB'),((k%2)*854,(k//2)*398))
w.save('/tmp/m27.png')
