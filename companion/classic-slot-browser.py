"""Read-only Archive through the normal game workspace and IndexedDB; generated rows only."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

root=Path(__file__).resolve().parent.parent
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as http, sync_playwright() as p:
    Thread(target=http.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{http.server_port}'
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_RUN','/usr/bin/chromium'),args=['--no-sandbox'])
    c=b.new_context(viewport={'width':390,'height':844},has_touch=True,timezone_id='UTC',locale='en-US',service_workers='block')
    c.route('**/*',lambda route:route.continue_() if route.request.url.startswith(origin+'/') else route.abort())
    c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
    page=c.new_page(); errors=[]; page.on('pageerror',lambda error:errors.append(str(error)))
    page.set_default_timeout(10000)
    page.goto(origin+'/',wait_until='domcontentloaded')
    page.locator('.device[data-model=p1]').wait_for()
    initial=page.evaluate("""async()=>{
      const db=await new Promise((resolve,reject)=>{
        const r=indexedDB.open('pocketpet-browser-v1',2);r.onsuccess=()=>resolve(r.result);r.onerror=reject;
      });
      const tx=db.transaction(['roms','saves'],'readwrite');
      for(const [model,ordinal] of [['p1',1],['p2',2]]){
        const slot='archive-'+model,hash=model+'-sample';
        tx.objectStore('roms').put({id:slot,model,hash,name:'Archive '+model,bytes:0,added:ordinal});
        tx.objectStore('saves').put({id:slot,model,romHash:hash,updated:Date.UTC(2025,0,ordinal,12),state:new Uint8Array([ordinal,90]).buffer});
      }
      await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=reject});
      db.close();
      return [1,2].map(i=>new Date(Date.UTC(2025,0,i,12)).toLocaleString());
    }""")
    def examine(model,expected,write_notes=False):
        page.locator(f'.device[data-model={model}]').click()
        page.locator('#pearl-detail-primary').click()
        page.locator(f'#romList [data-select=archive-{model}]').click()
        panel=page.locator('#companionWorkspace')
        panel.locator('summary').click()
        assert panel.get_by_role('button',name='Transfer to Game',exact=True).count()==0
        gen='Gen 1' if model=='p1' else 'Gen 2'
        lineup=panel.get_by_role('list',name=gen+' growth reference')
        expect(lineup.get_by_text('Mametchi' if model=='p1' else 'Mimitchi',exact=False)).to_have_count(1)
        assert lineup.get_by_text('Mimitchi' if model=='p1' else 'Mametchi',exact=False).count()==0
        assert panel.get_by_role('link',name='Official '+gen+' growth chart',exact=True).count()==1
        assert panel.get_by_text('Not established for '+gen+' firmware.',exact=False).count()==1
        if write_notes:
            panel.get_by_label('Milestone notes').fill('Only '+model+' manual note')
            panel.get_by_role('button',name='Save notes',exact=True).tap()
            panel.get_by_text('Notes saved. Game unchanged.',exact=True).wait_for()
        else:
            assert panel.get_by_label('Milestone notes').input_value()=='Only '+model+' manual note'
        panel.get_by_role('button',name='Check game checkpoint').tap()
        panel.get_by_text('Last game checkpoint: '+expected+'. Nothing was changed.',exact=True).wait_for()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        page.locator('#backHome').click()
    examine('p1',initial[0],True); examine('p2',initial[1],True)
    page.close();page=c.new_page();page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(origin+'/',wait_until='domcontentloaded')
    examine('p2',initial[1]);examine('p1',initial[0])
    result=page.evaluate("""async()=>{
      const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('pocketpet-browser-v1',2);r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
      const tx=db.transaction('saves','readonly');
      const rows=await new Promise((resolve,reject)=>{const r=tx.objectStore('saves').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
      db.close();
      return rows.map(r=>[r.id,r.model,r.romHash,r.updated,[...new Uint8Array(r.state)]]);
    }""")
    assert result==[['archive-p1','p1','p1-sample',1735732800000,[1,90]],['archive-p2','p2','p2-sample',1735819200000,[2,90]]],result
    assert not errors,errors
    print('PASS: P1 and P2 archives read their own durable slot timestamps across fresh tabs; exact saved rows unchanged; distinct official growth references and unestablished numeric thresholds, two notes independently persisted, no transfer button or guest boot. Chromium, 390×844, generated records.')
    b.close()
