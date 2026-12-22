"""Actual cloud Chromium Smart workspace refusal, no firmware/guest boot."""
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
    Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_RUN','/usr/bin/chromium'),args=['--no-sandbox']);ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,service_workers='block');ctx.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')");page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(origin+'/')
    io='''async mode=>{const db=await new Promise((y,n)=>{const q=indexedDB.open('pocketpet-browser-v1',2);q.onsuccess=()=>y(q.result);q.onerror=n});if(mode==='seed'){await new Promise((y,n)=>{const t=db.transaction(['roms','saves'],'readwrite');t.objectStore('roms').put({id:'smart-generated',model:'smart',hash:'generated',name:'Generated Smart',bytes:0,added:2});t.objectStore('saves').put({id:'smart-generated',model:'smart',romHash:'generated',state:Uint8Array.of(13,7,4).buffer,updated:1});t.oncomplete=y;t.onabort=n})}const rows=await new Promise((y,n)=>{const t=db.transaction('saves'),q=t.objectStore('saves').getAll();t.oncomplete=()=>y(q.result);t.onabort=n});db.close();return rows.map(r=>[r.id,r.model,[...new Uint8Array(r.state)]])}'''
    before=page.evaluate(io,'seed')
    def check():
        page.locator('.device[data-model=smart]').click();page.locator('#pearl-detail-primary').click();page.locator('#romList [data-select=smart-generated]').click();panel=page.locator('#companionWorkspace');panel.locator('summary').click()
        panel.get_by_role('button',name='Read Smart card bus diagnostic').tap();panel.get_by_text('Launch and pause the selected Smart game first.',exact=True).wait_for();assert panel.get_by_label('Smart card diagnostic receipt').is_hidden()
        for action in ['card','station']:
            panel.get_by_label('Game transfer action').select_option(action);panel.get_by_role('button',name='Transfer to Game',exact=True).tap();panel.get_by_text('nothing was sent.',exact=False).wait_for()
        assert page.evaluate(io,'read')==before;assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    check();page.reload();check();assert not errors,errors;browser.close();print('PASS Smart cloud Chromium: diagnostic refuses no stock guest; independent card and Station transfer locks; generated normal save unchanged across reload. No native card result.')
