"""Tests native workspace navigation and locked transfer presentation, not a stock ROM boot."""
import os
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
base=Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=base)) as h, sync_playwright() as p:
    Thread(target=h.serve_forever,daemon=True).start()
    b=p.webkit.launch(executable_path=os.environ['WEBKIT_RUN'])
    c=b.new_context(viewport={'width':390,'height':844},has_touch=True,service_workers='block')
    c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
    page=c.new_page()
    page.goto(f'http://127.0.0.1:{h.server_port}/',wait_until='domcontentloaded')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    # Rows are deliberately empty metadata fixtures. The test must not boot either.
    page.evaluate("""async () => {
      const request=indexedDB.open('pocketpet-browser-v1',2);
      const db=await new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=reject;});
      const tx=db.transaction('roms','readwrite'), store=tx.objectStore('roms');
      for(const name of ['Fixture Alpha','Fixture Beta'])store.put({id:name,model:'paradise',name,bytes:0,hash:name,added:1});
      await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=reject;}); db.close();
    }""")
    page.locator('.device[data-model=paradise]').click()
    page.locator('#pearl-detail-primary').click()
    page.locator('#romList [data-select="Fixture Beta"]').click()
    assert 'Fixture Beta' in page.locator('#activeRom').inner_text()
    panel=page.locator('#companionWorkspace');panel.locator('summary').click()
    assert panel.get_by_role('button',name='Transfer to Game',exact=True).get_attribute('data-receipt-only')=='true'
    panel.get_by_role('button',name='Open My Lab emulator',exact=True).tap()
    lab=page.locator('#labWorkspace')
    assert lab.is_visible() and page.locator('#workspace').is_hidden()
    frame=lab.locator('iframe[title="My Lab emulator"]')
    assert frame.get_attribute('src')=='./my-lab/native/?embedded=1'
    assert '#my-lab' in page.url
    page.wait_for_function("Array.from(document.querySelectorAll('iframe')).some(f=>f.contentDocument?.URL.includes('/my-lab/native/'))")
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    back=page.locator('#labBack')
    assert back.inner_text()=='← Back to Paradise'
    # A same-origin message from the parent, not the active Lab iframe, is ignored.
    page.evaluate("window.postMessage({type:'tama-lab-exit-result',ok:true},location.origin)")
    page.evaluate("new Promise(resolve=>requestAnimationFrame(resolve))")
    assert lab.is_visible()
    # Simulate an explicit negative acknowledgement from the active iframe only.
    frame.content_frame.locator('body').evaluate("()=>parent.postMessage({type:'tama-lab-exit-result',ok:false},location.origin)")
    page.get_by_text('Save not confirmed. My Lab is still open.',exact=True).wait_for()
    assert lab.is_visible()
    # Real native runtime handles the shell exit request with no stock ROM loaded.
    back.tap()
    page.locator('#workspace').wait_for()
    assert 'Fixture Beta' in page.locator('#activeRom').inner_text()
    assert page.locator('#status').inner_text().strip()=='DEVICE READY'
    assert not '#my-lab' in page.url
    page.goto(f'http://127.0.0.1:{h.server_port}/#my-lab',wait_until='domcontentloaded')
    lab.wait_for()
    lab.locator('iframe').content_frame.locator('body').wait_for()
    assert back.inner_text()=='← All devices'
    back.tap()
    page.locator('#home').wait_for()
    assert not errors,errors
    print('PASS: Companion-launched native My Lab returned to the same selected Paradise slot without boot; shelf route returned home; wrong-sender acknowledgement ignored and failed save kept Lab open. Linux WPE, metadata only.')
    b.close()
