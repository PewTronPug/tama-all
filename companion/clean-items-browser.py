"""Paradise Clean Items browser flow."""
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
        page.locator('.device[data-model=paradise]').click()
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

        baseline=snapshot()
        tile=lambda labels: panel.get_by_role('button',name=labels,exact=False).and_(panel.locator('button:not([disabled])')).first
        def start():
            click('Jobs / Garden Games')
            click('Clean Items')
        start()
        tile('· Clear').tap()
        tile('· Decal').tap()
        panel.get_by_text('Round over. No materials earned.',exact=False).wait_for()
        assert snapshot()==baseline

        import re
        start()
        tile('· Decal').tap()
        for name in ['Outside kite','Garden planter','Lab lantern']:
            panel.get_by_text(name,exact=False).first.wait_for()
            for i in range(3):
                dirty=tile(re.compile('· (Dust|Mud)$'))
                if i%2:
                    dirty.focus()
                    page.keyboard.press('Enter')
                else:
                    dirty.tap()
        panel.get_by_text('All three items are clean.',exact=False).wait_for()
        panel.get_by_role('button',name='Claim 8 local materials').focus()
        page.keyboard.press('Enter')
        page.keyboard.press('Enter')
        panel.get_by_text('Earned 8 local materials.').wait_for()
        earned=snapshot()
        assert earned['data']['coins']==8 and len(earned['data']['log'])==1
        assert earned['data']['log'][0]['acceptedByGuest'] is False
        assert earned['data']['log'][0]['persistedAfterReload'] is False
        page.reload(wait_until='domcontentloaded')
        page.locator('.device[data-model=paradise]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        assert snapshot()==earned
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        browser.close()
print('390px Linux WPE WebKit: two wrong tiles wrote nothing; nine cleaned spots on three items earned eight materials once, surviving reload.')
