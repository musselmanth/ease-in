import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from touch import *
R=[{"exercise":"chest-press","weight":75,"aim":10,"plannedSets":3,"sets":[10,10,10],"feel":"good"}]
with sync_playwright() as p:
    b=p.chromium.launch(); g=ctx(b); seed(g,P,extra=[{"type":"done","id":"d","at":3,"day":"2027-01-03","workout":"upper1","results":R,"cardio":False,"minutes":42}]); day(g,'2027-01-03','summary'); g.wait_for_timeout(1300); shot(g,'s',False)
    with g.expect_download() as d: btn(g,'Share a picture')
    d.value.save_as('/tmp/u_card.png'); print(errs)
    from PIL import Image; Image.open('/tmp/u_card.png').resize((600,600)).save('/tmp/u_card.png'); montage(['s','card'],'/tmp/m12.png')
