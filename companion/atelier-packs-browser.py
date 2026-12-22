"""Atelier Station local packs through normal workspace."""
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
        page.locator('.device[data-model=id]').click()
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


        before=snapshot()
        click('Station Packs')
        click('Photo Garden Studio')
        panel.get_by_text('Sweet Ribbon · photo-dress',exact=True).wait_for()
        assert snapshot()==before
        click('Station Packs')
        click('Photo Garden Studio')
        click('Save local Station preview')
        panel.get_by_text('Station preview saved. No IR transfer.').wait_for()
        saved=snapshot()
        assert saved['deviceId']=='id' and len(saved['data']['designs'])==1
        assert len(saved['data']['log'])==1 and not saved['data']['log'][0]['acceptedByGuest']
        page.locator('#backHome').click()
        page.locator('.device[data-model=idl]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        baseline=snapshot()
        assert baseline['deviceId']=='idl' and baseline['data']['designs']==[]
        click('Station Packs')
        assert not panel.get_by_role('button',name='Photo Garden Studio').count()
        def inspect(payload):
            panel.get_by_label('Atelier pack JSON').set_input_files({'name':'pack.json','mimeType':'application/json','buffer':json.dumps(payload).encode()})
            click('Inspect Atelier JSON')
        pack={'format':'tama-all-atelier-pack-v1','model':'id','title':'Preview fixture','items':[{'kind':'photo-dress','name':'Trim'}]}
        inspect(pack)
        panel.get_by_text('Pack does not match this Atelier edition.').wait_for()
        inspect({**pack,'model':'idl'})
        panel.get_by_text('This Atelier room is unavailable for this model.').wait_for()
        assert snapshot()==baseline
        click('Station Packs')
        inspect({**pack,'model':'idl','items':[{'kind':'wallpaper','name':'Safe local wallpaper'}]})
        panel.get_by_text('Safe local wallpaper · wallpaper',exact=True).wait_for()
        click('Save local Station preview')
        panel.get_by_text('Station preview saved. No IR transfer.').wait_for()
        idl=snapshot()
        page.reload(wait_until='domcontentloaded')
        page.locator('.device[data-model=idl]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        assert snapshot()==idl
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        browser.close()
print('390px Linux WPE WebKit: iD-only preview saves to iD, iD L rejects wrong edition and photo categories, preview writes nothing, good iD L pack survives reload.')
