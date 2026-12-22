"""Actual root and Pix Party ROM removal; generated data in disposable Chromium."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
WRAP="""export * from '/local-db-row-ops.mjs?generated-original';
import {createLocalRowOps as actual} from '/local-db-row-ops.mjs?generated-original';
export function createLocalRowOps(db){
 const a=actual(db);
 return {...a,get:async(s,id)=>{
   const row=await a.get(s,id);
   if(s==='roms'&&id==='B'&&window.d2Hold===true){
     window.d2Hold=false;await new Promise(r=>window.releaseD2=r);
   }
   return row;
 }};
}"""
SEED="""async([model,peer])=>{
 const q=indexedDB.open('pocketpet-browser-v1',2),d=await new Promise(y=>q.onsuccess=()=>y(q.result));
 const t=d.transaction(['roms','saves'],'readwrite'),done=new Promise((y,n)=>{t.oncomplete=y;t.onabort=n});
 const rom=(id,m,v)=>({id,model:m,hash:'generated-'+id,name:'Generated '+id,bytes:1,rom:Uint8Array.of(v).buffer,added:1});
 if(peer)t.objectStore('roms').put(rom('B',model,77));
 else for(const [id,m] of [['A',model],['B',model],['C','friends']]){
   t.objectStore('roms').put(rom(id,m,1));
   t.objectStore('saves').put({id,model:m,romHash:'generated-'+id,state:Uint8Array.of(9).buffer});
 }
 await done;d.close();
}"""
ROWS="""async()=>{
 const q=indexedDB.open('pocketpet-browser-v1',2),d=await new Promise(y=>q.onsuccess=()=>y(q.result));
 const t=d.transaction(['roms','saves']);
 const g=s=>new Promise(y=>{const r=t.objectStore(s).getAll();r.onsuccess=()=>y(r.result)});
 const [r,x]=await Promise.all([g('roms'),g('saves')]);d.close();
 return [r.map(a=>[a.id,new Uint8Array(a.rom)[0]]),x.map(a=>[a.id,new Uint8Array(a.state)[0]])];
}"""


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=ROOT)) as server, sync_playwright() as p:
    Thread(target=server.serve_forever, daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/usr/bin/chromium'),args=['--no-sandbox'])
    for model,path in [('ps','/'),('pixparty','/tests/pix/')]:
        ctx=browser.new_context(service_workers='block')
        ctx.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
        page,peer=ctx.new_page(),ctx.new_page()
        page.route(origin+'/local-db-row-ops.mjs',
                   lambda r:r.fulfill(status=200,content_type='text/javascript',body=WRAP))
        for tab in (page,peer):
            tab.goto(origin+path+'?model='+model)
        page.evaluate(SEED,[model,False])
        page.goto(origin+path+'?device=A')
        expect(page.locator('#activeRom')).to_contain_text('Generated A')
        page.evaluate('window.d2Hold=true')
        page.locator('[data-delete="B"]').click()
        page.wait_for_function('typeof releaseD2==="function"')
        peer.evaluate(SEED,[model,True])
        page.evaluate('releaseD2()')
        expect(page.get_by_text('The stored ROM changed; nothing was removed.',exact=True)).to_be_visible()
        saves=[['A',9],['B',9],['C',9]]
        assert peer.evaluate(ROWS)==[[['A',1],['B',77],['C',1]],saves]
        page.reload()
        expect(page.locator('#activeRom')).to_contain_text('Generated A')
        page.locator('[data-delete="B"]').click()
        expect(page.locator('[data-delete="B"]')).to_have_count(0)
        assert peer.evaluate(ROWS)==[[['A',1],['C',1]],saves]
        expect(page.locator('#activeRom')).to_contain_text('Generated A')
        print(f'PASS {model}: same-metadata changed bytes refused; fresh inactive removal only B; all saves and other-model sentinel exact.')
        ctx.close()
    browser.close()
