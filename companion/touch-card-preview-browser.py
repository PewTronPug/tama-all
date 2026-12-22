"""4U family simulated card previews through normal workspace."""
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
        page.locator('.device[data-model=fouru]').click()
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






        empty=snapshot()
        click('Catalog / Creator')
        panel.get_by_label('Virtual Touch Card').select_option('retro')
        panel.get_by_text('1996 Vintage preview',exact=True).wait_for()
        assert snapshot()==empty
        click('Catalog / Creator')
        panel.get_by_label('Virtual Touch Card').select_option('retro')
        click('Save Touch Card preview')
        panel.get_by_text('Touch Card preview saved locally. No guest unlock.').wait_for()
        click('Pack Manager')
        panel.get_by_text('1996 Vintage preview · 3 preview entries').wait_for()
        a=snapshot()
        assert len(a['data']['designs'])==1 and a['data']['designs'][0]['value']['model']=='fouru'
        assert a['data']['log'][0]['acceptedByGuest'] is False
        page.locator('#backHome').click()
        page.locator('.device[data-model=fouruplus]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        assert not panel.locator('option[value=retro]').count()
        click('Pack Manager')
        panel.get_by_label('Local NFC pack').set_input_files({'name':'wrong.json','mimeType':'application/json','buffer':json.dumps(a['data']['designs'][0]['value']).encode()})
        click('Inspect local pack')
        panel.get_by_text('Pack does not match this 4U Companion edition.').wait_for()
        click('Catalog / Creator')
        panel.get_by_label('Virtual Touch Card').select_option('spring-plus')
        panel.get_by_text('Terrace Garden+ · plus-destination').wait_for()
        click('Save Touch Card preview')
        panel.get_by_text('Touch Card preview saved locally. No guest unlock.').wait_for()
        b=snapshot()
        assert len(b['data']['designs'])==1 and b['data']['designs'][0]['value']['model']=='fouruplus'
        assert b['data']['log'][0]['acceptedByGuest'] is False
        page.reload(wait_until='domcontentloaded')
        page.locator('.device[data-model=fouruplus]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        assert snapshot()==b
        browser.close()
print('390px Linux WPE WebKit: 4U card preview wrote nothing, both editions saved their own catalogs, 4U+ rejected importing the 4U preview, and reload kept the 4U+ record.')
