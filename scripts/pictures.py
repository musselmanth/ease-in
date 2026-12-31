"""Makes the link preview and install pictures from the running app. Run it again after a redesign."""
import sys,os; sys.path.insert(0,os.path.join(os.path.dirname(__file__),'walk'))
from touch import *
OUT=os.path.join(os.path.dirname(__file__),'..','public')
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true,\"hideInstall\":true}')"
R=lambda e,w:{"exercise":e,"weight":w,"aim":10,"plannedSets":3,"sets":[10,10,10],"feel":"good"}
CARD="""<div style="position:fixed;inset:0;background:#0f4c3d;color:#fff;font-family:ui-rounded,'Nunito',system-ui,sans-serif;display:flex;align-items:center;z-index:99"><div style="padding:0 0 0 76px;width:560px"><svg viewBox="0 0 96 96" width="104" height="104"><g fill="#fff"><rect x="4" y="66" width="17" height="26" rx="7"/><rect x="51" y="28" width="17" height="64" rx="7"/><rect x="75" y="4" width="17" height="88" rx="7"/></g><rect x="27.5" y="48" width="17" height="44" rx="7" fill="#f5b82e"/></svg><div style="font-weight:800;font-size:68px;line-height:1.05;margin:26px 0 20px;letter-spacing:-.02em">A workout plan that fits your life</div><div style="font-size:29px;line-height:1.35;opacity:.9">See what to do, how to do it, and how much to lift.</div></div><div id="pic" style="position:absolute;right:0;top:0;bottom:0;width:530px;background:#dbe6e0;display:flex;align-items:center"></div></div>"""
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=b.new_context(viewport={'width':360,'height':720},device_scale_factor=2,timezone_id='America/Denver').new_page(); D='2026-12-31'
    days=[datetime.date(2026,11,29)+datetime.timedelta(days=d) for d in range(0,31) if d%7 in(0,2,4)]
    ev=[{"type":"done","id":f"d{i}","at":5+i,"day":str(d),"workout":"ABAB"[i] if i<4 else "CAB"[i%3-1],"results":[R(x,w+5*(i//3)) for x,w in (('leg-press',110),('chest-press',60),('cable-row',70),('lat-pulldown',80))],"cardio":True,"cardioMinutes":12} for i,d in enumerate(days)]
    seed(g,{**P,'experience':'some','style':'full','week':['lift','rest','lift','rest','lift','rest','yoga']},'2026-11-29',ev); g.evaluate(S)
    save=lambda n:g.screenshot(path=f'{OUT}/shots/{n}.png')
    day(g,D); g.wait_for_timeout(600); save('today'); day(g,D,'calendar'); g.wait_for_timeout(400); save('calendar'); day(g,D,'progress'); g.wait_for_timeout(600); save('progress')
    day(g,D,'exercises'); btn(g,'Leg press',False); g.wait_for_timeout(5000); save('exercise')
    # The 3D figure, without its button, as a picture for the card.
    import base64; g.add_style_tag(content='.spin{display:none!important}.figure .scene{border-radius:0!important}'); g.wait_for_timeout(300)
    svg='<img src="data:image/png;base64,'+base64.b64encode(g.locator('dialog .figure .scene').screenshot(type='png')).decode()+'">'
    g.set_viewport_size({'width':600,'height':315}); g.evaluate("([c,s])=>{document.querySelectorAll('dialog').forEach(d=>d.remove());document.body.insertAdjacentHTML('beforeend','<div style=\"zoom:.5\">'+c+'</div>');const p=document.getElementById('pic');p.className='figure';p.style.margin='0';p.innerHTML=s;p.firstChild.style.cssText='width:100%;border-radius:0'}",[CARD,svg]); g.wait_for_timeout(300); g.screenshot(path=f'{OUT}/shots/link.png')
from PIL import Image
for f in os.listdir(OUT+'/shots'):
    i=Image.open(f'{OUT}/shots/{f}').convert('RGB').quantize(128,method=2,dither=0); i.save(f'{OUT}/shots/{f}',optimize=True); print(f,i.size,os.path.getsize(f'{OUT}/shots/{f}')//1000,'kB')
