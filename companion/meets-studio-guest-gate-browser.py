"""Exercise actual Studio UI and original handlers without a running guest.
Generated metadata, no ROM or personal save; no stock acceptance claim."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

root=Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_RUN','/usr/bin/chromium'),args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,service_workers='block')
    ctx.route('**/*',lambda route:route.continue_() if route.request.url.startswith(origin+'/') else route.abort())
    ctx.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
    page=ctx.new_page();errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
    page.set_default_timeout(12000)
    db_code="""async(mode)=>{
      const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('pocketpet-browser-v1',2);r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
      if(mode==='seed'){
        const tx=db.transaction(['roms','saves'],'readwrite');
        tx.objectStore('roms').put({id:'studio-gate',model:'on',name:'Generated gate fixture',hash:'generated-only',bytes:0,added:1});
        tx.objectStore('saves').put({id:'studio-gate',model:'on',romHash:'generated-only',updated:1,state:new Uint8Array([7,8,9]).buffer});
        await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=reject;});
      }
      const result=await Promise.all(['saves','meta'].map(store=>new Promise((resolve,reject)=>{
        const r=db.transaction(store).objectStore(store).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=reject;
      })));
      db.close();return result.map(rows=>rows.map(x=>({...x,state:x.state?[...new Uint8Array(x.state)]:null})));
    }"""
    page.goto(origin+'/',wait_until='domcontentloaded')
    page.locator('.device[data-model=on]').wait_for()
    before=page.evaluate(db_code,'seed')
    def open_studio():
        page.locator('.device[data-model=on]').click()
        page.locator('#pearl-detail-primary').click()
        page.locator('#romList [data-select=studio-gate]').click()
        panel=page.locator('#companionWorkspace')
        panel.locator('summary').tap()
        panel.get_by_role('button',name='Open Meets Studio',exact=True).tap()
        assert page.locator('#meetsLiveTab').get_attribute('aria-selected')=='true'
        assert page.locator('#meetsTrialTab').is_visible()
        page.locator('#meetsPointsAmount').fill('25')
        page.locator('#meetsPointsForm button').tap()
        page.locator('#meetsPointsStatus').get_by_text('Launch a Meets / On pet first.',exact=True).wait_for()
        page.locator('#meetsApplyWallpaper').tap()
        page.get_by_text('Launch a Meets / On pet first.',exact=True).last.wait_for()
        assert page.locator('#meetsContentStatus').text_content()=='Launch a Meets / On pet first.'
        assert page.locator('#meetsMakeItem').is_visible()
        assert page.locator('#meetsInstallPack').is_disabled()
        assert page.locator('[data-studio=preview]').evaluate('el=>el.width===128&&el.height===128')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert page.evaluate(db_code,'read')==before
    open_studio()
    page.reload(wait_until='domcontentloaded')
    open_studio()
    assert not errors,errors
    print('PASS: actual root Meets Studio points/wallpaper actions refuse clearly without running guest; existing item/pack/Star Trail controls present; 128x128 preview and 390px viewport; generated save and metadata unchanged across reload.')
    b.close()
