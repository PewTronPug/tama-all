"""Generated two-tab Paradise import regression; no firmware or personal data.

Set PARADISE_IMPORT_OLD_REV=1d8e3df to reproduce the old overwrite.
Otherwise test current app cancellation and generated storage acceptance.
"""
import os
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OLD_REV = os.getenv("PARADISE_IMPORT_OLD_REV")
SEED = """async mode => {
 const open=indexedDB.open('pocketpet-browser-v1',2);
 const db=await new Promise((y,n)=>{open.onsuccess=()=>y(open.result);open.onerror=()=>n(open.error)});
 try{
   const t=db.transaction(['roms','saves'],'readwrite');
   const done=new Promise((y,n)=>{t.oncomplete=y;t.onabort=()=>n(t.error)});
   const save=(id,v,rev)=>t.objectStore('saves').put({
     id,model:'paradise',romHash:'generated-'+id,state:Uint8Array.of(v).buffer,storageRevision:rev,capturedAt:123
   });
   if(mode==='seed'){
     for(const [id,v] of [['A',1],['B',2]]){
       t.objectStore('roms').put({id,model:'paradise',hash:'generated-'+id,
         name:'Generated '+id,bytes:1,rom:Uint8Array.of(1).buffer});
       save(id,v,'r1');
     }
   }else save('A',9,'r2');
   await done;
 }finally{db.close()}
}"""
READ = """async () => {
 const open=indexedDB.open('pocketpet-browser-v1',2);
 const db=await new Promise((y,n)=>{open.onsuccess=()=>y(open.result);open.onerror=()=>n(open.error)});
 try {
   const q=db.transaction('saves').objectStore('saves').getAll();
   const rows=await new Promise((y,n)=>{q.onsuccess=()=>y(q.result);q.onerror=()=>n(q.error)});
   return rows.map(x=>[x.id,x.storageRevision??null,new Uint8Array(x.state??new ArrayBuffer(0))[0]??null]);
 }finally{db.close()}
}"""


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=ROOT)) as server, sync_playwright() as playwright:
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN', '/usr/bin/chromium'),
                                         args=['--no-sandbox'])
    context = browser.new_context(service_workers='block', viewport={'width': 390, 'height': 844})
    context.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
    if OLD_REV:
        source = subprocess.check_output(['git', 'show', f'{OLD_REV}:app.js'], cwd=ROOT)
        context.route(f'{origin}/app.js*', lambda r: r.fulfill(status=200, content_type='text/javascript', body=source))
    a, peer = context.new_page(), context.new_page()
    for page in (a, peer):
        page.goto(origin + '/?model=paradise')
    if not OLD_REV:
        receipt = a.evaluate("""async () => {
          const {runParadiseImportCases}=await import('/dev-harness/paradise-import-cases.mjs');
          return runParadiseImportCases(indexedDB);
        }""")
        assert len(receipt['cases']) == 6 and not receipt['verifiedInGame'] and not receipt['unlocks'], receipt
        print('PASS generated browser storage:', '; '.join(receipt['cases']))
    a.evaluate(SEED, 'seed')
    a.goto(origin + '/?device=A')
    expect(a.locator('#activeRom')).to_contain_text('Generated A')
    a.evaluate("""() => {
      const input=document.querySelector('#saveFile'),dt=new DataTransfer();
      dt.items.add(new File(['X'],'generated.ppsave'));
      input.files=dt.files;
      Object.defineProperty(input.files[0],'arrayBuffer',{
        value:()=>new Promise(resolve=>window.releaseD2Import=()=>resolve(Uint8Array.of(77).buffer))
      });
      input.dispatchEvent(new Event('change'));
    }""")
    a.wait_for_function('typeof releaseD2Import==="function"')
    peer.evaluate(SEED, 'newer')
    a.locator('[data-select="B"]').click()
    expect(a.locator('#activeRom')).to_contain_text('Generated B')
    a.evaluate('releaseD2Import()')
    if OLD_REV:
        expect(a.get_by_text('Save imported', exact=True)).to_be_visible()
        assert peer.evaluate(READ) == [['A', None, 77], ['B', 'r1', 2]]
        print(f'REPRODUCED {OLD_REV}: delayed import overrode A’s newer r2 after selecting B (generated only).')
    else:
        expect(a.get_by_text('Save import failed: Device changed. Import again.', exact=True)).to_be_visible()
        assert peer.evaluate(READ) == [['A', 'r2', 9], ['B', 'r1', 2]]
        print('PASS two-tab Paradise UI cancellation: both generated rows remain exact; no backup or write.')
    browser.close()
