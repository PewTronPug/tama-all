"""Pix/Pix Party native workspace gate test, with no guest firmware or phone camera."""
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
    ctx.add_init_script("""localStorage.setItem('tama-all-tour-v1','seen');
      window.cameraRequests=0;
      navigator.mediaDevices.getUserMedia=()=>{window.cameraRequests++;return Promise.reject(new Error('unexpected camera request'));};
    """)
    page=ctx.new_page();errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
    page.set_default_timeout(12000)
    def open_model(model):
        page.goto(f'{origin}/tests/pix/?model={model}',wait_until='domcontentloaded')
        page.locator('#workspace').wait_for()
    async_store="""async(mode)=>{
      const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('pocketpet-browser-v1',2);r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
      if(mode==='seed'){
        const tx=db.transaction(['roms','saves'],'readwrite');
        for(const [model,n] of [['pix',14],['pixparty',15]]){
          const id='test-'+model,hash=model+'-fixture';
          tx.objectStore('roms').put({id,model,name:'Diagnostic '+model,hash,bytes:0,added:n});
          tx.objectStore('saves').put({id,model,romHash:hash,updated:n,state:new Uint8Array([n,1,5]).buffer});
        }
        await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=reject;});
      }
      const out=await new Promise((resolve,reject)=>{const r=db.transaction('saves').objectStore('saves').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
      db.close();return out.map(x=>[x.id,x.model,x.romHash,x.updated,[...new Uint8Array(x.state)]]);
    }"""
    open_model('pix')
    before=page.evaluate(async_store,'seed')
    for model,item in [('pix','garden-rice'),('pixparty','party-bunting')]:
        open_model(model)
        page.locator(f'#romList [data-select=test-{model}]').click()
        panel=page.locator('#companionWorkspace');panel.locator('summary').tap()
        camera=panel.get_by_role('button',name='Open game camera controls',exact=True)
        if model=='pix':
            camera.tap()
            panel.get_by_text('Launch or resume your original Pix game to open its camera controls.',exact=False).wait_for()
        else: assert camera.count()==0
        probe=panel.get_by_role('button',name='Capture read-only camera diagnostic',exact=True)
        probe.tap()
        panel.get_by_text('Run the selected Pix or Pix Party guest before taking a diagnostic.',exact=True).wait_for()
        assert panel.get_by_label('Native optical transport diagnostic').is_hidden()
        panel.get_by_label('Preview item').select_option(item)
        panel.get_by_role('button',name='Generate local QR',exact=True).tap()
        assert panel.get_by_label('Local QR payload').input_value().startswith('TAMAALL-PIX-PREVIEW:')
        transfer=panel.get_by_role('button',name='Transfer to Game',exact=True)
        assert transfer.get_attribute('data-receipt-only')=='true'
        transfer.tap()
        panel.get_by_text('nothing was sent.',exact=False).wait_for()
        assert page.locator('#pixUseCamera').is_disabled()
        assert page.evaluate('window.cameraRequests')==0
        assert page.evaluate(async_store,'read')==before
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    open_model('pix')
    assert page.evaluate(async_store,'read')==before
    assert not errors,errors
    print('PASS: Real Pix and Pix Party workspaces blocked QR transfer; original-camera control refused without running guest; Party had no original-camera control. Both optical diagnostic calls refused without a running guest. Zero phone-camera calls and both checkpoint envelopes byte-identical after reload. Generated metadata only; no stock scan.')
    b.close()
