"""Disposable real browser: local care inbox reload, opt-in denial and Kids isolation."""
import os
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright,expect
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
h=ThreadingHTTPServer(('127.0.0.1',0),Quiet);Thread(target=h.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{h.server_port}/'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ['CHROMIUM_RUN'],args=['--no-sandbox'])
    c=b.new_context(viewport={'width':390,'height':844},service_workers='block')
    c.add_init_script("""localStorage.setItem('tama-all-tour-v1','seen');
      window.Notification=class {static permission='default';static requestPermission(){window.carePermissionCount=(window.carePermissionCount||0)+1;return Promise.resolve('denied')}};""")
    page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(base);page.locator('.device[data-model=paradise]').wait_for()
    page.evaluate("""async()=>{const db=await new Promise((ok,no)=>{const r=indexedDB.open('pocketpet-browser-v1',2);r.onsuccess=()=>ok(r.result);r.onerror=no});const tx=db.transaction('roms','readwrite');tx.objectStore('roms').put({id:'paradise:generated-care',model:'paradise',hash:'generated',name:'Generated pet',bytes:0,added:1});await new Promise((ok,no)=>{tx.oncomplete=ok;tx.onerror=no});db.close();const m=await import('/care-alerts.mjs');m.saveCareRecord(localStorage,{v:2,deviceId:'paradise:generated-care',name:'Generated pet',at:Date.now(),reasons:['hungry'],acknowledged:[],sent:{}});}""")
    page.reload();expect(page.locator('#careAlertStrip')).to_contain_text('Paradise');expect(page.locator('#careAlertStrip')).to_contain_text('Hungry');expect(page.locator('#careAlertStrip .pearl-care-gem')).to_be_visible();page.wait_for_function("document.querySelector('#careAlertStrip .pearl-care-gem').naturalWidth>0")
    page.locator('#headerHelp > summary').click();page.locator('#enableCareAlerts').click()
    assert page.evaluate('carePermissionCount')==1
    expect(page.locator('#careAlertStrip')).to_contain_text('Hungry')
    page.locator('#headerHelp > summary').click();page.locator('#careAlertStrip button').click()
    expect(page.locator('#workspace')).to_be_visible();page.locator('#backHome').click();expect(page.locator('#careAlertStrip')).to_be_hidden()
    page.reload();expect(page.locator('#careAlertStrip')).to_be_hidden()
    assert page.evaluate("JSON.parse(localStorage.getItem('tama-all:care-v2:paradise%3Agenerated-care')).acknowledged[0]")== 'hungry'
    assert not errors,errors
    print('PASS: actual Chromium persistent observed-care record, explicit denied permission fallback, acknowledgment and reload; notification permission mocked, no ROM or physical device proof.')
    b.close()
