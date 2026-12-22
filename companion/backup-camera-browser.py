"""Companion restore from the real Pix route; non-stock guard and camera-consent regression."""
import os
import json
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):
        pass

base=Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=base)) as h,sync_playwright() as p:
    Thread(target=h.serve_forever,daemon=True).start()
    b=p.webkit.launch(executable_path=os.environ['WEBKIT_RUN'])
    c=b.new_context(viewport={'width':390,'height':844},has_touch=True,accept_downloads=True,service_workers='block')
    c.add_init_script("""localStorage.setItem('tama-all-tour-v1','seen');
      window.cameraRequests=0;
      Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
        window.cameraRequests++;
        throw new DOMException('no test camera','NotAllowedError');
      }});
    """)
    pg=c.new_page()
    pg.set_default_timeout(16000)
    errors=[]
    pg.on('pageerror',lambda e:errors.append(str(e)))
    root=f'http://127.0.0.1:{h.server_port}/tests/pix/?model='
    dbop="""async (seed) => {
      const req=indexedDB.open('pocketpet-browser-v1',2);
      const db=await new Promise((res,rej)=>{req.onsuccess=()=>res(req.result);req.onerror=rej;});
      const tables=['saves','keys','meta'], tx=db.transaction(tables,seed?'readwrite':'readonly');
      const out={};
      const finished=new Promise((res,rej)=>{tx.oncomplete=res;tx.onerror=rej;});
      for(const id of tables){
        const store=tx.objectStore(id);
        if(seed)store.put({id:'isolated-fixture',marker:id,bytes:[1,3,7],anchor:1234});
        const q=store.getAll();
        q.onsuccess=()=>{out[id]=q.result;};
      }
      await finished;db.close();return out;
    }"""
    def game_db(seed=False):
        return pg.evaluate(dbop,seed)
    def launch(model):
        pg.goto(root+model,wait_until='domcontentloaded')
        assert pg.evaluate('window.cameraRequests')==0
        panel=pg.locator('#companionWorkspace')
        panel.locator('summary').tap()
        return panel
    def btn(name):
        return panel.get_by_role('button',name=name,exact=True)
    def preview(item,name):
        panel.get_by_label('Preview item').select_option(item)
        btn('Generate local QR').tap()
        panel.get_by_label('Paste Companion code').fill(panel.get_by_label('Local QR payload').input_value())
        btn('Open and save local preview').tap()
        panel.get_by_text(name+' saved in Companion only.',exact=False).wait_for()
    def export():
        btn('Backup').tap()
        with pg.expect_download() as grab:
            btn('Download Companion backup').tap()
        return grab.value.path().read_bytes()
    def choose(data):
        panel.get_by_label('Companion backup file').set_input_files({'name':'companion.json','mimeType':'application/json','buffer':data})
    def inactive():
        assert pg.evaluate('window.cameraRequests')==0
        assert pg.locator('#pixUseCamera').is_disabled()
        assert pg.locator('#pixCameraVideo').is_hidden()
        assert btn('Transfer to Game').get_attribute('data-receipt-only')=='true'
        assert game_db()==canaries

    panel=launch('pix')
    canaries=game_db(True)
    preview('garden-rice','Garden Rice')
    pix_backup=export()
    assert b'TAMAALL-PIX-PREVIEW:' in pix_backup and b'isolated-fixture' not in pix_backup
    inactive()

    invalid_dialogs=[]
    def unexpected(d):
        invalid_dialogs.append(d.message)
        d.dismiss()
    pg.on('dialog',unexpected)
    parsed=json.loads(pix_backup)
    cases=[
       (b'{broken', 'This file is not a valid Companion JSON backup.'),
       (json.dumps({**parsed,'version':8}).encode(), 'Backup does not match this Companion device and save slot.'),
       (json.dumps({**parsed,'data':{**parsed['data'],'coins':-1}}).encode(), 'Invalid Companion data'),
       (pix_backup, 'This Companion backup already matches. Nothing changed.')
    ]
    for data,message in cases:
        choose(data)
        btn('Review and restore').tap()
        panel.get_by_text(message,exact=True).wait_for()
        assert export()==pix_backup
        inactive()
    pg.remove_listener('dialog',unexpected)
    assert invalid_dialogs==[],invalid_dialogs

    panel=launch('pixparty')
    preview('party-bunting','Party Bunting')
    party_before=export()
    choose(pix_backup)
    btn('Review and restore').tap()
    panel.get_by_text('Backup does not match this Companion device and save slot.',exact=True).wait_for()
    assert export()==party_before
    inactive()

    panel=launch('pix')
    preview('garden-invite','Garden Playdate')
    pix_before=export()
    assert pix_before!=pix_backup
    choose(pix_backup)
    pg.once('dialog',lambda d:d.accept() if 'The pet save is untouched' in d.message else d.dismiss())
    btn('Review and restore').tap()
    panel.get_by_text('Companion restored. Pet save unchanged.',exact=True).wait_for()
    assert export()==pix_backup
    inactive()

    panel=launch('pix')
    btn('Undo this restore').tap()
    panel.get_by_text('Companion restored to its previous state. Pet save unchanged.',exact=True).wait_for()
    assert export()==pix_before
    inactive()
    assert not errors,errors
    print('PASS: Malformed, foreign and no-op backups did not prompt or change data; Pix → Party backup rejected; Pix restore and post-reload Undo preserved exact local exports. Game save, keyring and metadata canaries unchanged; zero camera requests. Linux WebKit 390px, no stock guest.',flush=True)
    b.close()
