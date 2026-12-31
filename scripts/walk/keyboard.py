"""A whole first exercise with only the keyboard, printing where focus lands after each step."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
S="localStorage.setItem('ease-in-settings-v1','{\"sound\":false,\"toured\":true,\"askedNotify\":true,\"askedSave\":true}')"
F="(()=>{const e=document.activeElement;return e.tagName+' '+(e.getAttribute('aria-label')||e.innerText||e.value||'').slice(0,50).replace(/\\n/g,' ')})()"
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); D='2027-01-03'
    def press(t,ex=True,scope=None):
        e=(scope or g).get_by_role('button',name=t,exact=ex).first; e.focus(); g.keyboard.press('Enter'); g.wait_for_timeout(450); print(f'{t:40} ->',g.evaluate(F), '| said:',g.evaluate("[...document.querySelectorAll('[role=status],[role=alert]')].map(e=>e.innerText.trim()).filter(Boolean).join(' / ').slice(0,140)"))
    g.goto(U); g.wait_for_timeout(500); print('welcome ->',g.locator('button').all_inner_texts())
    g.goto(U+'#/setup'); g.wait_for_timeout(600)
    g.get_by_label('Age').fill('28'); g.get_by_label('Weight in').first.fill('160')
    press('Continue'); press('Continue'); press('Back')
    seed(g,{**P,'experience':'some','style':'full','week':['lift','rest','lift','rest','lift','rest','yoga']},D); g.evaluate(S); day(g,D)
    press('Start workout'); press("I'm warm"); press('Finish set 1',False); press('Undo last set'); press('Finish set 1',False)
    press('Does something hurt?'); g.keyboard.press('Escape'); g.wait_for_timeout(300); print('escape ->',g.evaluate(F))
    press('Finish set 2',False)
    if g.locator('.feel').count()==0: press('Finish set 3',False)
    g.locator('.feel > button').nth(1).focus(); g.keyboard.press('Enter'); g.wait_for_timeout(500); print('feel ->',g.evaluate(F))
    press('Use something else'); g.locator('.targets button').first.focus(); g.keyboard.press('Enter'); g.wait_for_timeout(400); print('picked ->',g.evaluate(F))
    press('Skip exercise'); press('Leave'); press('Close'); day(g,D,'')
    for h in ('calendar','workouts','progress','settings',''):
        g.locator(f'nav a[href="#/{h}"]').first.focus(); g.keyboard.press('Enter'); g.wait_for_timeout(500); print(h or 'today','->',g.evaluate(F),'| title:',g.title())
    print(errs)
