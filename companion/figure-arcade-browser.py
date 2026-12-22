"""Tama-Go Figure Arcade through normal workspace."""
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
        page.locator('.device[data-model=tamago]').click()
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




        click('Figure Arcade')
        panel.get_by_text('Choose a virtual figure',exact=False).wait_for()
        click('Catalog / Creator')
        panel.get_by_label('Virtual figure').select_option('kuchi')
        click('Change local figure')
        panel.get_by_text('Active local figure: Kuchipatchi').wait_for()
        initial=snapshot()
        click('Figure Arcade')
        panel.get_by_text('Snack Catch',exact=True).wait_for()
        def play(win):
            choices={'Peach':0,'Roll':1,'Lemonade':2}
            for _ in range(5):
                idx=choices[panel.locator('[data-figure-card]').inner_text()]
                i=idx if win else (idx+1)%3
                panel.locator(f'[data-arcade-choice="{i}"]').tap()
        play(False)
        panel.get_by_text('Round over. No local points earned.').wait_for()
        assert snapshot()==initial
        click('Figure Arcade')
        play(True)
        claim=panel.get_by_role('button',name='Claim 5 local figure points')
        claim.focus()
        page.keyboard.press('Enter')
        page.keyboard.press('Enter')
        panel.get_by_text('Earned 5 local figure points.').wait_for()
        saved=snapshot()
        assert saved['data']['coins']==5 and saved['data']['slot']=='kuchi'
        assert len(saved['data']['log'])==2 and not saved['data']['log'][0]['acceptedByGuest']
        page.reload(wait_until='domcontentloaded')
        page.locator('.device[data-model=tamago]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        assert snapshot()==saved
        click('Catalog / Creator')
        panel.get_by_label('Virtual figure').select_option('mame')
        page.once('dialog',lambda d:d.accept())
        click('Change local figure')
        panel.get_by_text('Active local figure: Mametchi').wait_for()
        click('Figure Arcade')
        panel.get_by_text('Gear Sort',exact=True).wait_for()
        browser.close()
print('390px Linux WPE WebKit: empty rack locks Arcade; Kuchipatchi loss changed nothing, one +5 reward survived reload; switching to Mametchi switched activities.')
