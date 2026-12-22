"""Meets/On local park postcards through the normal workspace."""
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
        page.locator('.device[data-model=on]').click()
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







        studio=page.locator('#meetsStudio')
        mirror=studio.locator('[data-companion-station]')
        assert mirror.count()==1 and mirror.get_by_role('button',name='Save local postcard',include_hidden=True).count()==0
        click('Preview visit')
        panel.get_by_text('Blossom Walk · spring postcard',exact=True).wait_for()
        click('Save local postcard')
        panel.get_by_text('Saved postcard: Blossom Walk').wait_for()
        click('Preview visit')
        assert panel.get_by_role('button',name='Save local postcard').is_disabled()
        saved=snapshot()
        assert saved['data']['designs']==[{'type':'park-postcard','id':'blossom-walk'}]
        assert all(not r['acceptedByGuest'] for r in saved['data']['log'])
        page.reload(wait_until='domcontentloaded')
        page.locator('.device[data-model=on]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        panel.get_by_text('Saved postcard: Blossom Walk').wait_for()
        assert snapshot()==saved
        assert mirror.count()==1
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        browser.close()
print('390px Linux WPE WebKit: App Park postcard saved once and survived reload; mirrored Meets Studio Station remained preview-only.')
