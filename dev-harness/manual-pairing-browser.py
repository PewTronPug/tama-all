"""Two disposable Chromium tabs; generated placeholder pairing rows only."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
# Delegate every operation to production. Only hold completion of one panel
# read to guarantee the stale displayed-form window without any private data.
DELAY = """
import {createLocalRowOps as real} from './local-db-row-ops.mjs?generated-qa-real';
export function createLocalRowOps(database){
 const ops=real(database);
 return {...ops,get:async(store,id)=>{
   const result=await ops.get(store,id);
   if(store==='keys'&&id===window.holdGeneratedPairing){
     window.holdGeneratedPairing=null;
     await new Promise(resolve=>window.releaseGeneratedPairingRead=resolve);
   }
   return result;
 }};
}
"""
SEED = """async mode => {
 const q=indexedDB.open('pocketpet-browser-v1',2);
 const d=await new Promise((y,n)=>{q.onsuccess=()=>y(q.result);q.onerror=n});
 const t=d.transaction(['roms','keys'],'readwrite'),done=new Promise((y,n)=>{t.oncomplete=y;t.onabort=n});
 const put=(id,placeholder,updated)=>t.objectStore('keys').put({
   id:'generated-'+id,romHash:'generated-'+id,romName:'Generated '+id,hex:placeholder,updated
 });
 if(mode==='seed'){
   for(const id of ['A','B'])t.objectStore('roms').put({
     id,model:'paradise',hash:'generated-'+id,name:'Generated '+id,bytes:1,rom:Uint8Array.of(1).buffer
   });
   put('B','11111111',1);
 }else put('A','22222222',2);
 await done;d.close();
}"""
READ = """async () => {
 const q=indexedDB.open('pocketpet-browser-v1',2);
 const d=await new Promise((y,n)=>{q.onsuccess=()=>y(q.result);q.onerror=n});
 const r=d.transaction('keys').objectStore('keys').getAll();
 const rows=await new Promise((y,n)=>{r.onsuccess=()=>y(r.result);r.onerror=n});
 d.close();
 return rows.map(row=>[row.id,row.updated]);
}"""


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=ROOT)) as server, sync_playwright() as p:
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN', '/usr/bin/chromium'), args=['--no-sandbox'])
    context = browser.new_context(service_workers='block', viewport={'width': 390, 'height': 844})
    context.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
    page, peer = context.new_page(), context.new_page()
    page.route(origin + '/local-db-row-ops.mjs',
               lambda r: r.fulfill(status=200, content_type='text/javascript', body=DELAY))
    for tab in (page, peer):
        tab.goto(origin + '/?model=paradise')
    page.evaluate(SEED, 'seed')
    page.goto(origin + '/?device=A')
    expect(page.locator('#activeRom')).to_contain_text('Generated A')

    def stage_placeholder():
        expect(page.locator('#saveKey')).to_be_enabled()
        page.evaluate("""() => {
          const dt=new DataTransfer();dt.items.add(new File(['00000000'],'generated.key'));
          const input=document.querySelector('#keyFile');input.files=dt.files;
          Object.defineProperty(input.files[0],'text',{
            value:()=>new Promise(resolve=>window.releaseGeneratedPairingFile=()=>resolve('00000000'))
          });
          window.releaseGeneratedPairingFile=null;input.dispatchEvent(new Event('change'));
        }""")
        page.wait_for_function('typeof releaseGeneratedPairingFile==="function"')

    stage_placeholder()
    page.locator('[data-select="B"]').click()
    expect(page.locator('#activeRom')).to_contain_text('Generated B')
    page.evaluate('releaseGeneratedPairingFile()')
    expect(page.get_by_text('The selected game changed; nothing was written.', exact=True)).to_be_visible()
    assert peer.evaluate(READ) == [['generated-B', 1]]
    expect(page.locator('#keyInput')).not_to_have_value('')
    page.evaluate("window.holdGeneratedPairing='generated-A'")
    page.locator('[data-select="A"]').click()
    page.wait_for_function('typeof releaseGeneratedPairingRead==="function"')
    expect(page.locator('#keyInput')).to_have_value('')
    expect(page.locator('#saveKey')).to_be_disabled()
    expect(page.locator('#keyFile')).to_be_disabled()
    expect(page.locator('#exportKey')).to_be_hidden()
    page.evaluate("document.querySelector('#saveKey').onclick()")
    assert peer.evaluate(READ) == [['generated-B', 1]]
    page.evaluate('releaseGeneratedPairingRead()')
    stage_placeholder()
    peer.evaluate(SEED, 'peer')
    page.evaluate('releaseGeneratedPairingFile()')
    expect(page.get_by_text('The pairing record changed; review it and try again.', exact=True)).to_be_visible()
    assert peer.evaluate(READ) == [['generated-A', 2], ['generated-B', 1]]
    print('PASS generated Paradise pairing: stale file/selection and peer overwrite refused; pending read clears and disables the old UI.')
    browser.close()
