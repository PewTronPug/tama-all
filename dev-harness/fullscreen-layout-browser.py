"""Actual browser visible stage/clipping/aspect checks, without booting firmware."""
import os
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
h=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
Thread(target=h.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{h.server_port}/'
phone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
sizes=[(320,568),(390,844),(430,932),(568,320),(844,390),(932,430)]
models=['paradise','on','ps','id','idl','fouru','fouruplus','pluscolor','p1','p2','tamago','friends','smart','pix','pixparty']
with sync_playwright() as p:
    for name,engine in [('Chromium',p.chromium),('WebKit',p.webkit)]:
        opts={'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if name=='Chromium' else {}
        b=engine.launch(**opts);c=b.new_context(viewport={'width':390,'height':844},user_agent=phone,has_touch=True,service_workers='block')
        c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
        count=0
        for model in models:
            page=c.new_page()
            target=base+('tests/pix/' if model in ('pix','pixparty') else '')+'?model='+model
            page.goto(target);page.locator('#workspace').wait_for()
            if model=='smart':
                # Generated DOM layout boundary, not stock Smart boot.
                page.evaluate("""()=>{document.querySelector('#workspace').classList.add('smart-session');document.querySelector('#smartHome').hidden=false;const c=document.querySelector('#screen');c.width=160;c.height=128;}""")
            page.evaluate("document.querySelector('#app').style.width='130vw';document.querySelector('#app').style.transform='translateZ(0)'")
            page.locator('#fullscreen').click()
            assert page.evaluate("document.querySelector('#workspace').parentElement.nodeName==='DIALOG'&&getComputedStyle(document.querySelector('#app')).display==='none'")
            for w,h in sizes:
                page.set_viewport_size({'width':w,'height':h})
                page.wait_for_function("""()=>{const q=document.querySelector('.player-card').getBoundingClientRect();return Math.abs(q.width-innerWidth)<2&&Math.abs(q.height-innerHeight)<2}""",timeout=10000)
                page.wait_for_timeout(250)
                result=page.evaluate("""()=>{const box=e=>e.getBoundingClientRect(),s=box(document.querySelector('.player-card')),lcd=document.querySelector('#screen'),l=box(lcd);const inside=r=>r.x>=s.x-1&&r.y>=s.y-1&&r.right<=s.right+1&&r.bottom<=s.bottom+1; const visible=[...document.querySelectorAll('#exclusiveExit,.controls button,#paradiseWheel button,#smartHome')].filter(e=>e.getClientRects().length);return {fit:inside(l)&&l.width>0&&l.height>0,ratio:Math.abs(l.width/l.height-lcd.width/lcd.height)<.025,all:visible.every(e=>inside(box(e))&&box(e).width>=43&&box(e).height>=43),count:visible.length,overflow:document.documentElement.scrollWidth>innerWidth+1}}""")
                assert result['fit'] and result['ratio'] and result['all'] and not result['overflow'],(name,model,w,h,result)
                assert result['count']==(7 if model=='paradise' else 2 if model=='smart' else 4),(name,model,result)
                count+=1
            page.locator('#exclusiveExit').click();assert not page.evaluate("document.documentElement.classList.contains('tama-exclusive')")
            assert page.evaluate("document.querySelector('#app').contains(document.querySelector('#workspace'))")
            page.close()
            print(name,model,'portrait + landscape PASS',flush=True)
        print(name,count,'layout cases PASS; generated workspace, no real iPhone',flush=True)
        b.close()
