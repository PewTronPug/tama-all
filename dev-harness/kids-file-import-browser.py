"""Generated Kids routes refuse direct file events; no firmware or personal data."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=ROOT)) as server, sync_playwright() as p:
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN', '/usr/bin/chromium'),
                                args=['--no-sandbox'])
    for model, route in [('ps', '/'), ('pixparty', '/tests/pix/')]:
        context = browser.new_context(service_workers='block', viewport={'width': 390, 'height': 844})
        page = context.new_page()
        seed = origin + '/generated-kids.html'
        page.route(seed, lambda r: r.fulfill(status=200, content_type='text/html', body='<title>Generated Kids</title>'))
        page.goto(seed)
        nonce, profile, identity = 'a' * 36, 'b' * 24, model + ':generated'
        page.evaluate("""async ([nonce,profile,id,model]) => {
          const m=await import('/kids/kid-store.mjs'),db=await m.openPocket(m.kidDbName(profile));
          const t=db.transaction(['roms','meta','saves'],'readwrite');
          const done=new Promise((y,n)=>{t.oncomplete=y;t.onabort=()=>n(t.error)});
          t.objectStore('roms').put({id,model,hash:'generated',name:'Generated QA',bytes:1,rom:Uint8Array.of(1).buffer});
          t.objectStore('meta').put({id:'kids:shelf',cards:[{id,model}]});
          t.objectStore('saves').put({id,model,romHash:'generated',state:Uint8Array.of(9).buffer});
          await done;db.close();
          localStorage.setItem('tama-all:kids-lock:v1',JSON.stringify({active:true,profile}));
          sessionStorage.setItem('tama-all:kids-play:v1',JSON.stringify({nonce,profile,id,model}));
        }""", [nonce, profile, identity, model])
        page.goto(origin + route + '?kids-play=' + nonce)
        expect(page.locator('#kidsHome')).to_be_visible()
        expect(page.locator('#backupPanel')).to_be_hidden()
        expect(page.locator('#activeRom')).to_have_text('SELECTED · Generated QA · 0.00 MB')
        page.evaluate("""() => {
          window.fileReadsD2=0;
          const input=document.querySelector('#saveFile'),dt=new DataTransfer();
          dt.items.add(new File(['X'],'generated.ppsave'));input.files=dt.files;
          Object.defineProperty(input.files[0],'arrayBuffer',{
            value:()=>{window.fileReadsD2++;return Promise.resolve(Uint8Array.of(77).buffer)}
          });
          input.dispatchEvent(new Event('change'));
        }""")
        page.wait_for_function("!document.querySelector('#saveFile').value")
        assert page.evaluate('fileReadsD2') == 0
        data = page.evaluate("""async ([profile,id]) => {
          const m=await import('/kids/kid-store.mjs'),db=await m.openPocket(m.kidDbName(profile));
          const r=db.transaction('saves').objectStore('saves').get(id);
          const row=await new Promise((y,n)=>{r.onsuccess=()=>y(r.result);r.onerror=()=>n(r.error)});
          db.close();return new Uint8Array(row.state)[0];
        }""", [profile, identity])
        assert data == 9, data
        print(f'PASS Kids {model}: Home visible, backup hidden, file event reads zero bytes, checkpoint unchanged.')
        context.close()
    browser.close()
