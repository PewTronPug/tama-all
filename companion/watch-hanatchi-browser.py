"""Paradise Watch Hanatchi browser flow."""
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

        from collections import Counter
        baseline=snapshot()
        faces=panel.locator('[data-action^="watch-tile-"]')
        def start():
            click('Jobs / Garden Games')
            click('Watch Hanatchi')
        def play(misses):
            for row in range(4):
                faces.first.wait_for()
                labels=faces.evaluate_all("nodes=>nodes.map(n=>n.getAttribute('aria-label').split(' · ')[1])")
                assert len(labels)==5 and sorted(Counter(labels).values())==[1,4]
                odd=next(i for i,x in enumerate(labels) if labels.count(x)==1)
                target=(odd+1)%5 if row<misses else odd
                if row%2==0:
                    faces.first.focus()
                    for _ in range(target):
                        page.keyboard.press('a')
                    assert faces.nth(target).get_attribute('aria-pressed')=='true'
                    page.keyboard.press('b')
                else:
                    faces.nth(target).tap()
                    assert faces.nth(target).get_attribute('aria-pressed')=='true'
                    click('B · Confirm')
        start()
        play(2)
        panel.get_by_text('Round over. No materials earned.',exact=False).wait_for()
        assert snapshot()==baseline
        start()
        play(1)
        panel.get_by_text('3 correct · 4/4 rows',exact=False).wait_for()
        panel.get_by_role('button',name='Claim 7 local materials').focus()
        page.keyboard.press('Enter')
        page.keyboard.press('Enter')
        panel.get_by_text('Earned 7 local materials.').wait_for()
        earned=snapshot()
        assert earned['data']['coins']==7 and len(earned['data']['log'])==1
        assert earned['data']['log'][0]['acceptedByGuest'] is False
        assert earned['data']['log'][0]['persistedAfterReload'] is False
        page.reload(wait_until='domcontentloaded')
        page.locator('.device[data-model=paradise]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        assert snapshot()==earned
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        browser.close()
print('390px Linux WPE WebKit: keyboard A/B and touch identified odd faces; loss wrote nothing; a winning round paid seven once, surviving reload.')
