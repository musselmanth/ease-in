"""A new version arriving mid-workout: it waits, then loads once the workout is over."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':390,'height':844},timezone_id='America/Denver'); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.on('dialog',lambda d:d.accept())
    g.goto('http://localhost:8799/'); g.wait_for_timeout(2500); seed(g,{**P,'experience':'some','style':'full','week':['lift']*1+['rest']*6},'2026-01-04'); g.evaluate(S); g.reload(); g.wait_for_timeout(1500)
    mark=lambda:g.evaluate("window.__mark=1"); same=lambda:g.evaluate("window.__mark===1"); new="navigator.serviceWorker.dispatchEvent(new Event('controllerchange'))"
    print('controlled:',g.evaluate("!!navigator.serviceWorker.controller"))
    g.evaluate("location.hash='#/workouts'"); g.wait_for_timeout(700); btn(g,'Arms Biceps',False); g.wait_for_timeout(300); btn(g,'Start'); btn(g,"I'm warm"); mark(); g.evaluate(new); g.wait_for_timeout(6000); print('mid-workout, still the same page:',same())
    g.locator('.dock .button').first.click(); btn(g,'Leave'); g.wait_for_timeout(300); btn(g,'Throw it away'); g.wait_for_timeout(7000); print('after the workout, reloaded:',not same())
    mark(); g.evaluate(new); g.wait_for_timeout(2000); print('when idle, reloaded at once:',not same()); print(errs)
