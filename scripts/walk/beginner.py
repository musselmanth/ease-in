import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
# Beginner from the first tap, count taps; dark mode
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b,dark=True); day(g,'2027-01-03'); g.wait_for_timeout(600); shot(g,'a',False); taps=1; btn(g,'Build my plan'); g.wait_for_selector('form')
    g.get_by_label('Age').fill('28'); g.get_by_label('Weight in').first.fill('160'); shot(g,'b',False)
    for t in ['Continue','Continue','Continue']: btn(g,t); taps+=1
    shot(g,'c',False); btn(g,'Make my plan'); g.wait_for_selector('.tour-card'); btn(g,'Skip'); taps+=1; g.wait_for_timeout(3600); shot(g,'d',False)
    btn(g,'Start workout'); shot(g,'e',False); btn(g,"I'm warm"); g.wait_for_timeout(700); shot(g,'f'); taps+=2
    btn(g,'Use something else'); g.wait_for_timeout(300); shot(g,'g',False); btn(g,'Close'); btn(g,'Leave'); g.wait_for_timeout(300); shot(g,'h',False)
    print('taps to first set',taps,errs); montage(list('abcdefgh'),'/tmp/m13.png',1900)
