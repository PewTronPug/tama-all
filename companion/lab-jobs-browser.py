"""Paradise job rewards through the normal workspace, plus exact backup undo."""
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
        def new_dig():
            panel.get_by_role('button', name='Dig for Fossils').evaluate(
                "(b)=>{const original=Math.random;try{Math.random=()=>421/4294967296;b.click()}finally{Math.random=original}}")
        baseline = snapshot()
        click('Jobs / Garden Games')
        new_dig()
        for idx in [0, 1, 2, 4, 5, 6, 7]:
            panel.locator(f'[data-tile="{idx}"]').tap()
        panel.get_by_text('Round over. No materials earned.', exact=False).wait_for()
        assert snapshot() == baseline

        click('Jobs / Garden Games')
        new_dig()
        for idx in [3, 9, 10]:
            panel.locator(f'[data-tile="{idx}"]').tap()
        click('Claim 6 local materials')
        panel.get_by_text('Local materials: 6', exact=True).wait_for()
        earned = snapshot()
        assert earned['data']['coins'] == baseline['data']['coins'] + 6
        assert earned['data']['designs'] == baseline['data']['designs']
        r, *tail = earned['data']['log']
        assert tail == baseline['data']['log']
        assert r['recordKind'] == 'mini-game' and r['mode'] == 'simulated'
        assert r['acceptedByGuest'] is False and r['persistedAfterReload'] is False

        panel.get_by_label('Companion backup file').set_input_files(
            {'name': 'before.json', 'mimeType': 'application/json',
             'buffer': json.dumps(baseline).encode()})
        prompts = []
        page.once('dialog', lambda d: (prompts.append(d.message), d.accept()))
        click('Review and restore')
        panel.get_by_text('Companion restored. Pet save unchanged.').wait_for()
        assert len(prompts) == 1 and 'The pet save is untouched' in prompts[0]
        click('Undo this restore')
        panel.get_by_text('Companion restored to its previous state. Pet save unchanged.').wait_for()
        assert snapshot() == earned
        browser.close()
print('390px Linux WPE WebKit: fossil loss kept exact backup; win +6 with one local receipt; restore prompt and exact undo passed.')
