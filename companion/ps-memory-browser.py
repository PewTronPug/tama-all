"""Pocket Designer memory through the normal workspace."""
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
        page.locator('.device[data-model=ps]').click()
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
        click('Shop / Mini-games')
        click('Tama Friends memory · local')
        first=panel.locator('.companion-memory-pattern').get_attribute('aria-label').split(', ')[0]
        click('Hide pattern and start')
        wrong=next(n for n in ('Heart','Star','Circle','Diamond') if n!=first)
        panel.get_by_role('button',name=wrong,exact=False).last.tap()
        panel.get_by_text('Pattern missed. No points awarded.').wait_for()
        assert snapshot()==baseline
        click('Shop / Mini-games')
        click('Tama Friends memory · local')
        for count in (3,4,5):
            pattern=panel.locator('.companion-memory-pattern').get_attribute('aria-label').split(', ')
            assert len(pattern)==count
            page.keyboard.press('Enter')
            assert not panel.locator('.companion-memory-pattern').count()
            for name in pattern:
                panel.get_by_role('button',name=name,exact=False).last.tap()
        page.keyboard.press('Enter')
        page.keyboard.press('Enter')
        panel.get_by_text('Won 16 Companion points.').wait_for()
        earned=snapshot()
        assert earned['data']['coins']==16
        assert len(earned['data']['log'])==1 and earned['data']['log'][0]['acceptedByGuest'] is False
        page.reload(wait_until='domcontentloaded')
        page.locator('.device[data-model=ps]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        assert snapshot()==earned
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        browser.close()
print('390px Linux WPE WebKit: lost round did not change the backup; 3/4/5 memory patterns, touch and keyboard, one +16 award and exact reload passed.')
