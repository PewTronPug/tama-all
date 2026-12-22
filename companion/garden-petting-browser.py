"""Paradise Garden Petting rhythm browser flow."""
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
            click('Petting rhythm')
        clue=panel.locator('[data-rhythm-beat]')
        def play(misses):
            for stage,count in enumerate([3,4,5]):
                beats=[]
                begin=panel.get_by_role('button',name='Repeat rhythm',exact=True)
                assert begin.is_disabled()
                for _ in range(count):
                    click('Next beat')
                    beats.append(clue.inner_text().split(': ')[1])
                assert set(beats)=={'Pat','Rest'}
                if stage==0:
                    click('Replay from first beat')
                    assert begin.is_disabled()
                    for expected in beats:
                        click('Next beat')
                        assert clue.inner_text().endswith(expected)
                click('Repeat rhythm')
                assert clue.count()==0
                for pos,word in enumerate(beats):
                    choice=word if pos!=0 or stage>=misses else ('Pat' if word=='Rest' else 'Rest')
                    button=panel.get_by_role('button',name=choice,exact=True)
                    if pos%2:
                        button.focus();page.keyboard.press('Enter')
                    else:
                        button.tap()
        start()
        play(2)
        panel.get_by_text('Round over. No materials earned.',exact=False).wait_for()
        assert snapshot()==baseline

        start()
        play(1)
        panel.get_by_text('2 matched · 3/3 phrases',exact=False).wait_for()
        panel.get_by_role('button',name='Claim 6 local materials').focus()
        page.keyboard.press('Enter')
        page.keyboard.press('Enter')
        panel.get_by_text('Earned 6 local materials.').wait_for()
        earned=snapshot()
        assert earned['data']['coins']==6 and len(earned['data']['log'])==1
        assert not earned['data']['log'][0]['acceptedByGuest']
        assert not earned['data']['log'][0]['persistedAfterReload']
        page.reload(wait_until='domcontentloaded')
        page.locator('.device[data-model=paradise]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        assert snapshot()==earned
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        browser.close()
print('390px Linux WPE WebKit: 3/4/5 beat replay uses touch and keyboard; loss made no write, winning reward paid once and reloaded.')
