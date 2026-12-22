"""Friends Jewelry Studio through normal workspace."""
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
        page.locator('.device[data-model=friends]').click()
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
        click('Jewelry Studio')
        panel.get_by_label('Jewelry template').select_option('flower-beads')
        panel.get_by_label('Band color').select_option('mint')
        panel.get_by_label('Gem color').select_option('plum')
        panel.get_by_role('img',name='Local jewelry preview: Flower Beads · mint band · plum gem').wait_for()
        assert snapshot()==baseline
        click('Jewelry Studio')
        panel.get_by_label('Jewelry template').select_option('flower-beads')
        panel.get_by_label('Band color').select_option('mint')
        panel.get_by_label('Gem color').select_option('plum')
        click('Save local jewelry')
        panel.get_by_text('Saved: Flower Beads · mint band · plum gem').wait_for()
        click('Bump Preview')
        click('Preview Friend Bump')
        panel.get_by_text('preview only; not sent.',exact=False).wait_for()
        saved=snapshot()
        assert saved['data']['designs']==[{'type':'friends-jewelry','base':'flower-beads','band':'mint','gem':'plum'}]
        assert len(saved['data']['log'])==2 and all(not r['acceptedByGuest'] for r in saved['data']['log'])
        panel.get_by_label('Companion backup file').set_input_files({'name':'before.json','mimeType':'application/json','buffer':json.dumps(baseline).encode()})
        page.once('dialog',lambda d:d.accept())
        click('Review and restore')
        panel.get_by_text('Companion restored. Pet save unchanged.').wait_for()
        click('Undo this restore')
        panel.get_by_text('Companion restored to its previous state. Pet save unchanged.').wait_for()
        assert snapshot()==saved
        page.reload(wait_until='domcontentloaded')
        page.locator('.device[data-model=friends]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        assert snapshot()==saved
        click('Bump Preview')
        panel.get_by_label('Bump preview kind').select_option('text')
        panel.get_by_label('Local message').fill('Meet outside!')
        click('Save local Bump draft')
        panel.get_by_text('Meet outside! · local draft',exact=True).wait_for()
        assert snapshot()['data']['designs'][0]=={'type':'friends-bump-draft','kind':'text','value':'Meet outside!'}
        click('Bump Preview')
        panel.get_by_label('Bump preview kind').select_option('text')
        panel.get_by_label('Local message').fill('Meet outside!')
        click('Save local Bump draft')
        panel.get_by_text('This draft is already saved.',exact=True).wait_for()
        panel.get_by_label('Bump preview kind').select_option('paper-star')
        click('Save local Bump draft')
        panel.get_by_text('Paper Star Ring · local draft',exact=True).wait_for()
        click('Undo last Companion change')
        panel.get_by_text('Meet outside! · local draft',exact=True).wait_for()
        assert panel.get_by_text('Paper Star Ring · local draft',exact=True).count()==0
        page.reload(wait_until='domcontentloaded')
        page.locator('.device[data-model=friends]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        click('Bump Preview')
        panel.get_by_text('Meet outside! · local draft',exact=True).wait_for()
        click('Transfer to Game')
        panel.get_by_text('nothing was sent.',exact=False).wait_for()
        staged=snapshot()
        assert len(staged['data']['designs'])==2 and not any(r['acceptedByGuest'] for r in staged['data']['log'])
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        browser.close()
print('390px Linux WPE WebKit: Friends color preview wrote nothing, local design and Bump draft survived reload; duplicate rejected, gift undone, stock path locked.')
