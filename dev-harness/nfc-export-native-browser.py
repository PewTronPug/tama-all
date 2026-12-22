"""SYNTHETIC TEST ONLY: actual 4U and 4U+ production checkpoint export controls
with two separate generated native producers. No retail firmware or guest ticks.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import hashlib,os,sys
from playwright.sync_api import sync_playwright,expect
probes={'/__generated-fouru.wasm':Path(sys.argv[1]).read_bytes(),'/__generated-fouruplus.wasm':Path(sys.argv[2]).read_bytes()}
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        if self.path in probes:
            data=probes[self.path]
            self.send_response(200);self.send_header('Content-Type','application/wasm');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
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
    seed='''async()=>{const s=[];
     const digest=async a=>new Uint8Array(await crypto.subtle.digest('SHA-256',a)),hex=a=>Array.from(a,n=>n.toString(16).padStart(2,'0')).join('');
     const db=await new Promise((y,n)=>{const q=indexedDB.open('pocketpet-browser-v1',2);q.onsuccess=()=>y(q.result);q.onerror=n});
     for(const model of ['fouru','fouruplus']){
       const b=new Uint8Array(0x800000);new DataView(b.buffer).setUint32(0x400000,0x02000200,true);
       const d=await digest(b),h=hex(d),core=(await WebAssembly.instantiate(await(await fetch('/__generated-'+model+'.wasm')).arrayBuffer(),{})).instance.exports;
       core._initialize();const four=model==='fouru',m=new Uint8Array(core.memory.buffer);
       m.set(b,four?core.fouru_rom_input():core.color_rom());m.set(d,four?core.fouru_sha_input():core.color_digest());
       if(!(four?core.fouru_open():core.color_open(14,b.length)))throw Error('generated fixture open');
       core.fixture_prepare();const n=four?core.fouru_save():core.color_save(),ptr=four?core.fouru_snap_io():core.color_blob();
       if(n!==(four?98152:98128))throw Error('generated fixture size');
       const state=new Uint8Array(core.memory.buffer).slice(ptr,ptr+n),id=model+'-nfc-generated';
       await new Promise((y,n)=>{const t=db.transaction(['roms','saves'],'readwrite');t.objectStore('roms').put({id,model,hash:h,rom:b.buffer,name:model+' generated',added:1,bytes:b.length});t.objectStore('saves').put({id,model,romHash:h,state:state.buffer,updated:1});t.oncomplete=y;t.onabort=n});
       s.push({model,id,checksum:hex(await digest(state)),other:null});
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
        assert file[:4]==(b'4UQ1' if model=='fouru' else b'CCP1')
        # Preserve current row for later cross-format case while testing CRC.
        page.evaluate("""async id=>{let db=await new Promise((y,n)=>{const q=indexedDB.open('pocketpet-browser-v1',2);q.onsuccess=()=>y(q.result);q.onerror=n});await new Promise((y,n)=>{const t=db.transaction('saves','readwrite'),s=t.objectStore('saves'),r=s.get(id);r.onsuccess=()=>{const row=r.result,b=new Uint8Array(row.state);b[b.length-1]^=1;s.put(row);};t.oncomplete=y;t.onabort=n});db.close()}""",row['id'])
        export.tap();panel.get_by_text(('Native 4U' if model=='fouru' else 'Native Color')+' checkpoint validation failed. Use the regular export for recovery.',exact=True).wait_for()
        # Same metadata, wrong family checkpoint magic is not an accepted backup.
        page.evaluate("""async id=>{const db=await new Promise((y,n)=>{const q=indexedDB.open('pocketpet-browser-v1',2);q.onsuccess=()=>y(q.result);q.onerror=n});await new Promise((y,n)=>{const t=db.transaction('saves','readwrite'),s=t.objectStore('saves'),r=s.get(id);r.onsuccess=()=>{const row=r.result,b=new Uint8Array(row.state);b.set(new TextEncoder().encode(id.startsWith('fouruplus')?'4UQ1':'CCP1'));s.put(row);};t.oncomplete=y;t.onabort=n});db.close();}""",row['id'])
        export.tap();panel.get_by_text('No full checkpoint for this game slot.',exact=False).wait_for()
        assert panel.get_by_role('button',name='Transfer to Game',exact=True).get_attribute('data-receipt-only')=='true'
    browser.close()
    print(f'PASS {platform}: actual distinct 4U/4U+ backup controls exact generated export, incorrect CRC and cross-format refused; no stock or NFC acceptance.')
