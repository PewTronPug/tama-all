"""Plus Color Pet House through normal workspace."""
import json
import os
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

root = Path(__file__).resolve().parent.parent
with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=root)) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.webkit.launch(executable_path=os.getenv('WEBKIT_RUN'))
        ctx = browser.new_context(accept_downloads=True, service_workers='block',
                                  viewport={'width': 390, 'height': 844}, has_touch=True)
        ctx.add_init_script("try{localStorage.setItem('tama-all-tour-v1','seen')}catch{}")
        page = ctx.new_page()
        page.set_default_timeout(15000)
        page.goto(f'http://127.0.0.1:{server.server_port}/', wait_until='domcontentloaded')
        page.locator('.device[data-model=pluscolor]').click()
        page.locator('#pearl-detail-primary').click()
        panel = page.locator('#companionWorkspace')
        panel.locator('summary').click()
        def click(name):
            panel.get_by_role('button', name=name, exact=True).click()
        def snapshot():
            click('Backup')
            with page.expect_download() as downloaded:
                click('Download Companion backup')
            return json.loads(downloaded.value.path().read_text())



        before=snapshot()
        click('Pet House')
        assert panel.get_by_label('Room decoration').locator('option').count()==1
        panel.get_by_label('Pet House theme').select_option('sunset')
        panel.get_by_role('img',name='Sunset · No decoration').wait_for()
        assert snapshot()==before
        for n in (4,8):
            click('Gotchi Bank')
            click('Earn 4 local points')
            panel.get_by_text(f'Local balance: {n}',exact=True).wait_for()
        click('Catalog / Creator')
        panel.get_by_role('button',name='Buy Sky Curtain',exact=False).click()
        panel.get_by_role('button',name='Collected Sky Curtain').wait_for()
        click('Pet House')
        panel.get_by_label('Pet House theme').select_option('moon')
        panel.get_by_label('Room decoration').select_option('deka-curtain')
        panel.get_by_role('img',name='Moon · Sky Curtain').wait_for()
        click('Save local Pet House')
        panel.get_by_text('Pet House saved in Companion only.').wait_for()
        saved=snapshot()
        assert saved['data']['coins']==1 and saved['data']['slot'] is None
        assert saved['data']['designs']==[{'type':'deka-pet-house','id':'pet-house','theme':'moon','room':'deka-curtain'},{'type':'deka-purchase','id':'deka-curtain'}]
        assert all(r['acceptedByGuest'] is False for r in saved['data']['log'])
        page.reload(wait_until='domcontentloaded')
        page.locator('.device[data-model=pluscolor]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        assert snapshot()==saved
        panel.get_by_label('Companion backup file').set_input_files({'name':'before.json','mimeType':'application/json','buffer':json.dumps(before).encode()})
        page.once('dialog',lambda d:d.accept())
        click('Review and restore')
        panel.get_by_text('Companion restored. Pet save unchanged.').wait_for()
        click('Undo this restore')
        panel.get_by_text('Companion restored to its previous state. Pet save unchanged.').wait_for()
        assert snapshot()==saved
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        browser.close()
print('390px Linux WPE WebKit: free preview wrote nothing; purchase unlocked room decoration; layout survived cold page reload and backup undo.')
