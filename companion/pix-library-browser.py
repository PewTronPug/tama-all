"""Saved Pix previews through the regular device route; no guest boot."""
import os
from pathlib import Path
from functools import partial
from threading import Thread
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=Path(__file__).resolve().parent.parent)) as origin, sync_playwright() as p:
    Thread(target=origin.serve_forever,daemon=True).start()
    browser=p.webkit.launch(executable_path=os.getenv('WEBKIT_RUN'))
    ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,accept_downloads=True,service_workers='block')
    pg=ctx.new_page()
    pg.set_default_timeout(14000)
    pg.add_init_script("try{localStorage.setItem('tama-all-tour-v1','seen')}catch{}")
    errors=[]
    pg.on('pageerror', lambda error: errors.append(str(error)))
    url=f'http://127.0.0.1:{origin.server_port}/tests/pix/?model='
    def open_model(model):
        pg.goto(url+model,wait_until='domcontentloaded')
        box=pg.locator('#companionWorkspace')
        box.locator('summary').click()
        return box
    def state(model):
        return pg.evaluate("""id=>new Promise((ok,no)=>{
          const r=indexedDB.open('tama-all-companion-v1',1);r.onerror=()=>no(r.error);
          r.onsuccess=()=>{const d=r.result,t=d.transaction('companion');
            const q=t.objectStore('companion').get(JSON.stringify([id,'draft']));
            t.oncomplete=()=>{ok(q.result);d.close();};t.onerror=()=>no(t.error);};
        })""",model)
    def button(box,text):
        return box.get_by_role('button',name=text,exact=True)
    def save(box, item, target=None):
        box.get_by_label('Preview item').select_option(item)
        if target: box.get_by_label('Preview receiver').select_option(target)
        button(box,'Generate local QR').click()
        txt=box.get_by_label('Local QR payload').input_value()
        assert txt.startswith('TAMAALL-PIX-PREVIEW:')
        return txt
    def paste(box,txt):
        box.get_by_label('Paste Companion code').fill(txt)
        button(box,'Open and save local preview').click()

    box=open_model('pixparty')
    print('Opened Party',flush=True)
    party=save(box,'party-bunting');paste(box,party)
    box.get_by_text('Party Bunting saved in Companion only.',exact=False).wait_for()
    invite=save(box,'garden-invite','pix')
    prior_party=state('pixparty')
    box=open_model('pix')
    paste(box,party)
    box.get_by_text('Preview receiver does not match this model.').wait_for()
    assert state('pix') is None
    meal=save(box,'garden-rice');paste(box,meal)
    box.get_by_text('Garden Rice saved in Companion only.',exact=False).wait_for()
    paste(box,invite)
    box.get_by_text('Garden Playdate saved in Companion only.',exact=False).wait_for()
    prior=state('pix')
    print('Saved the two original Pix previews',flush=True)

    for _ in range(2):
        box=open_model('pix')
        button(box,'Local Code Library').click()
        box.get_by_label('Code category').select_option('meal')
        area=box.get_by_label('Selected saved payload')
        assert area.input_value()==meal and box.get_by_text(invite,exact=True).count()==0
        button(box,'Select saved code text').click()
        assert area.evaluate('(x)=>x.selectionStart===0&&x.selectionEnd===x.value.length')
        button(box,'Show saved QR').click()
        png=box.get_by_role('link',name='Download saved QR PNG')
        assert png.get_attribute('href').startswith('data:image/png;base64,')
        print("PNG URL ready",flush=True)
        with pg.expect_download() as grab: png.click()
        assert grab.value.path().read_bytes().startswith(b'\x89PNG\r\n\x1a\n')
        box.get_by_label('Code category').select_option('playdate')
        assert not png.is_visible()
        assert area.input_value()==invite
        box.get_by_text('Pix Party → Pix · playdate · local only',exact=True).wait_for()
        assert state('pix')==prior and state('pixparty')==prior_party
        assert pg.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    box=open_model('pixparty')
    print('Opened Party',flush=True)
    button(box,'Local Code Library').click()
    assert box.get_by_label('Selected saved payload').input_value()==party
    assert not errors,errors
    browser.close()
print('PASS: 390px Linux WebKit; model rejection, category filter, selected text, downloaded PNG, cross-model invite label, immutable records across reload.')
