"""Two-tab generated Pix file-import CAS; worker stub proves no native validity.

Optional PIX_IMPORT_OLD_REV=1d8e3df demonstrates the former overwrite.
"""
import os
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OLD = os.getenv("PIX_IMPORT_OLD_REV")
SEED = """async ([which,peer])=>{
 const q=indexedDB.open('pocketpet-browser-v1',2),d=await new Promise((y,n)=>{q.onsuccess=()=>y(q.result);q.onerror=n});
 const t=d.transaction(['roms','saves'],'readwrite'),done=new Promise((y,n)=>{t.oncomplete=y;t.onabort=n});
 const id=which+':generated',hash='generated-'+which;
 if(!peer)t.objectStore('roms').put({id,model:which,hash,name:'Generated '+which,bytes:1,rom:Uint8Array.of(1).buffer});
 t.objectStore('saves').put({id,model:which,romHash:hash,state:Uint8Array.of(peer?9:1).buffer,
   pixStorageRevision:peer?'newer':'reviewed',pixClockThrough:peer?100:50,meta:{points:7}});
 await done;d.close();
}"""
READ = """async which=>{
 const q=indexedDB.open('pocketpet-browser-v1',2),d=await new Promise((y,n)=>{q.onsuccess=()=>y(q.result);q.onerror=n});
 const t=d.transaction(['saves','meta']),get=(store,id)=>new Promise((y,n)=>{const r=t.objectStore(store).get(id);r.onsuccess=()=>y(r.result);r.onerror=n;});
 const id=which+':generated',[row,bak]=await Promise.all([get('saves',id),get('meta',which+'-original:'+id)]);
 d.close();
 return [new Uint8Array(row.state)[0],row.pixStorageRevision,row.pixClockThrough??null,bak?new Uint8Array(bak.state)[0]:null];
}"""
STUB = """self.onmessage=({data})=>{
 if(data.kind==='init')self.postMessage({kind:'reply',id:data.id,out:{width:128,height:128}});
 if(data.kind==='restore')self.postMessage({kind:'reply',id:data.id,out:true});
};"""


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=ROOT)) as server, sync_playwright() as p:
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN', '/usr/bin/chromium'), args=['--no-sandbox'])
    for which in ('pix', 'pixparty'):
        c = b.new_context(service_workers='block', viewport={'width': 390, 'height': 844})
        c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
        c.route(f'{origin}/tests/pix/pix-worker-engine.mjs*',
                lambda r: r.fulfill(status=200, content_type='text/javascript', body=STUB))
        if OLD:
            source = subprocess.check_output(['git', 'show', f'{OLD}:tests/pix/app.js'], cwd=ROOT)
            c.route(f'{origin}/tests/pix/app.js*',
                    lambda r: r.fulfill(status=200, content_type='text/javascript', body=source))
        a, peer = c.new_page(), c.new_page()
        for page in (a, peer):
            page.goto(f'{origin}/tests/pix/?model={which}')
        a.evaluate(SEED, [which, False])
        a.goto(f'{origin}/tests/pix/?device={which}%3Agenerated')
        expect(a.locator('#activeRom')).to_contain_text(f'Generated {which}')
        a.evaluate("""() => {
          const input=document.querySelector('#saveFile'),dt=new DataTransfer();
          dt.items.add(new File(['X'],'generated.ppsave'));input.files=dt.files;
          Object.defineProperty(input.files[0],'arrayBuffer',{
            value:()=>new Promise(resolve=>window.releaseD2Import=()=>resolve(Uint8Array.of(77).buffer))
          });
          input.dispatchEvent(new Event('change'));
        }""")
        a.wait_for_function('typeof releaseD2Import==="function"')
        peer.evaluate(SEED, [which, True])
        a.evaluate('releaseD2Import()')
        if OLD:
            expect(a.get_by_text('Save imported. Launch Pix to play it.', exact=True)).to_be_visible()
            result = peer.evaluate(READ, which)
            assert result[0] == 77 and result[2:] == [None, 9], result
            print(f'REPRODUCED historical {which}: stale import replaced newer checkpoint.', flush=True)
        else:
            expect(a.get_by_text('Save import failed: Checkpoint changed. Import again to replace the latest checkpoint.',
                                 exact=True)).to_be_visible()
            assert peer.evaluate(READ, which) == [9, 'newer', 100, None]
            print(f'PASS {which}: stale import did not write or create a rollback; newer checkpoint unchanged.', flush=True)
            # Fresh explicit imports use the system File flow and the generated
            # worker stub. Download the displaced checkpoint from the real UI.
            label = 'Pix Party' if which == 'pixparty' else 'Pix'
            for incoming, displaced in ((77, 9), (88, 77)):
                a.locator('#saveFile').set_input_files({
                    'name': 'generated.ppsave', 'mimeType': 'application/octet-stream', 'buffer': bytes([incoming]),
                })
                expect(a.get_by_text(f'Save imported. Launch {label} to play it.', exact=True)).to_be_visible()
                with a.expect_download() as downloaded:
                    a.locator('#exportPixBeforeImport').click()
                assert downloaded.value.suggested_filename == f'Generated {which}.before-import.ppsave'
                assert downloaded.value.path().read_bytes() == bytes([displaced])
            print(f'PASS {which}: both exact displaced checkpoints available sequentially through the real UI.', flush=True)
        c.close()
    b.close()
