"""SYNTHETIC TEST ONLY: generate valid checkpoints with archived native producer,
then actual production browser export / isolated shipped restore. No retail ROM,
guest instruction execution, user save, or transfer gate.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import hashlib,os,sys
from playwright.sync_api import sync_playwright,expect

probe=Path(sys.argv[1]).read_bytes()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        if self.path=='/__generated-color-probe.wasm':
            self.send_response(200);self.send_header('Content-Type','application/wasm');self.send_header('Content-Length',str(len(probe)));self.end_headers();self.wfile.write(probe)
        else:super().do_GET()
root=Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
    if os.environ.get('WEBKIT_RUN'):
        browser=p.webkit.launch(executable_path=os.environ['WEBKIT_RUN']);platform='Linux WPE WebKit'
    else:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_RUN','/usr/bin/chromium'),args=['--no-sandbox']);platform='cloud Chromium'
    ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,accept_downloads=True,service_workers='block')
    ctx.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
    page=ctx.new_page();page.goto(origin+'/')
    seed='''async()=>{const mod=await WebAssembly.compile(await(await fetch('/__generated-color-probe.wasm')).arrayBuffer()),s=[];
      const digest=async a=>new Uint8Array(await crypto.subtle.digest('SHA-256',a)),hex=a=>Array.from(a,n=>n.toString(16).padStart(2,'0')).join('');
      const db=await new Promise((y,n)=>{const q=indexedDB.open('pocketpet-browser-v1',2);q.onsuccess=()=>y(q.result);q.onerror=n});
      for(const [model,edition] of [['id',11],['idl',12],['ps',13],['pluscolor',15]]){
       const b=new Uint8Array(edition===15?0x400000:0x800000);new DataView(b.buffer).setUint32(edition===15?0:0x400000,edition===15?0xc00200:0x02000200,true);
       const d=await digest(b),h=hex(d),a=(await WebAssembly.instantiate(mod,{})).exports;a._initialize();
       const m=new Uint8Array(a.memory.buffer);m.set(b,a.color_rom());m.set(d,a.color_digest());if(!a.color_open(edition,b.length))throw Error('generated fixture open');
       a.fixture_rtc();const n=a.color_save();if(n!==98128)throw Error('generated fixture size');
       const state=new Uint8Array(a.memory.buffer).slice(a.color_blob(),a.color_blob()+n),id=model+'-color-generated';
       await new Promise((y,n)=>{const t=db.transaction(['roms','saves'],'readwrite');t.objectStore('roms').put({id,model,hash:h,rom:b.buffer,name:model+' generated',added:1,bytes:b.length});t.objectStore('saves').put({id,model,romHash:h,state:state.buffer,updated:1});t.oncomplete=y;t.onabort=n});
       s.push({model,id,checksum:hex(await digest(state))});
      }db.close();return s;}'''
    rows=page.evaluate(seed)
    for idx,row in enumerate(rows):
        if idx:page.locator('#backHome').click()
        model=row['model']
        page.locator(f'.device[data-model={model}]').click();page.locator('#pearl-detail-primary').click()
        page.locator(f'#romList [data-select={row["id"]}]').click()
        expect(page.locator('#activeRom')).to_contain_text('SELECTED · '+model+' generated')
        panel=page.locator('#companionWorkspace');panel.locator('summary').click()
        export=panel.get_by_role('button',name='Download game checkpoint',exact=True)
        with page.expect_download() as down:export.tap()
        file=Path(down.value.path()).read_bytes()
        assert hashlib.sha256(file).hexdigest()==row['checksum']
        assert down.value.suggested_filename.endswith('.ppsave')
        # Correct row metadata, damaged original CRC. Production must refuse.
        page.evaluate("""async id=>{let db=await new Promise((y,n)=>{const q=indexedDB.open('pocketpet-browser-v1',2);q.onsuccess=()=>y(q.result);q.onerror=n});await new Promise((y,n)=>{const t=db.transaction('saves','readwrite'),s=t.objectStore('saves'),r=s.get(id);r.onsuccess=()=>{const row=r.result,b=new Uint8Array(row.state);b[b.length-1]^=1;s.put(row);};t.oncomplete=y;t.onabort=n});db.close()}""",row['id'])
        export.tap();panel.get_by_text('Native Color checkpoint validation failed. Use the regular export for recovery.',exact=True).wait_for()
    browser.close()
    print(f'PASS {platform}: actual four workspace export controls deliver byte-identical generated CCP1 from untouched shipped restores; four corrupt CRC controls refused. No stock proof.')
