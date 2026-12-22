"""Paradise Garden Egg Tree browser flow."""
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
        def start():
            click('Jobs / Garden Games')
            click('Egg Tree')
        def play(win):
            for i in range(6):
                court=panel.locator('[data-tree-court]')
                pad=int(court.get_attribute('data-pad'))
                landing=int(court.get_attribute('data-landing'))
                goal=landing if win else (1 if landing==0 else 0)
                for _ in range(4):
                    if pad==goal: break
                    step=1 if pad<goal else -1
                    if i%2:
                        page.keyboard.press('ArrowRight' if step==1 else 'ArrowLeft')
                    else:
                        panel.get_by_role('button',name='Right →' if step==1 else 'Left ←',exact=True).tap()
                    pad=int(court.get_attribute('data-pad'))
                assert pad==goal, (i,pad,goal, page.evaluate('document.activeElement?.textContent'))
                if i%2: page.keyboard.press('ArrowDown')
                else: panel.get_by_role('button',name='Bounce ↓',exact=True).tap()
        start()
        play(False)
        panel.get_by_text('Round over. No materials earned.',exact=False).wait_for()
        assert snapshot()==baseline
        start()
        play(True)
        panel.get_by_text('6 safe · 6/6 jumps',exact=False).wait_for()
        panel.get_by_role('button',name='Claim 7 local materials').focus()
        page.keyboard.press('Enter')
        page.keyboard.press('Enter')
        panel.get_by_text('Earned 7 local materials.').wait_for()
        earned=snapshot()
        assert earned['data']['coins']==7 and len(earned['data']['log'])==1
        assert not earned['data']['log'][0]['acceptedByGuest']
        assert not earned['data']['log'][0]['persistedAfterReload']
        page.reload(wait_until='domcontentloaded')
        page.locator('.device[data-model=paradise]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        assert snapshot()==earned
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        browser.close()
print('390px Linux WPE WebKit: arrows and touch landed 6 jumps; loss unchanged; one local reward reloaded.')
