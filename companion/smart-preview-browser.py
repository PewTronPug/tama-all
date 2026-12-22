"""Smart local card preview through normal workspace."""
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
        external=[]
        page.on('request',lambda req:external.append(req.url) if req.url.startswith(('http://','https://')) and not req.url.startswith(f'http://127.0.0.1:{server.server_port}/') else None)
        page.set_default_timeout(20000)
        page.goto(f'http://127.0.0.1:{server.server_port}/', wait_until='domcontentloaded')
        page.locator('.device[data-model=smart]').click()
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
        click('Catalog / Creator')
        panel.get_by_label('Virtual Smart card').select_option('bakery')
        panel.get_by_label('Smart content category').select_option('clock-face')
        panel.get_by_label('Clock preview time').fill('03:30')
        panel.get_by_text('Cookie Dial · 03:30 · local preview only',exact=True).wait_for()
        assert panel.get_by_role('list',name='Smart card preview contents').get_by_role('listitem').count()==1
        assert panel.get_by_role('img',name='Local clock face preview').is_visible()
        assert snapshot()==baseline
        click('Catalog / Creator')
        panel.get_by_label('Virtual Smart card').select_option('bakery')
        click('Change local card')
        panel.get_by_text('Active local card: Sweet Bakery',exact=False).wait_for()
        panel.get_by_label('Virtual Smart card').select_option('night')
        page.once('dialog',lambda d:d.dismiss())
        click('Change local card')
        assert panel.get_by_text('Active local card: Sweet Bakery',exact=False).count()==1
        before_reference=snapshot()
        click('Original Cards')
        catalog=panel.get_by_label('Original TamaSma Card',exact=True)
        for card,slug in [('1996-friends','01_16998'),('rainbow-friends','01_16973'),('sweets-friends','01_16972'),('pastel-friends','01_17214'),
                          ('melody-friends','01_17211'),('sanrio-characters','01_17338'),('pixar-friends','01_17739'),('gourmet-friends','01_17155')]:
            catalog.select_option(card)
            assert panel.get_by_role('link',name='Photos and details on Bandai').get_attribute('href').endswith(slug+'/')
        panel.get_by_text('Food-themed characters and items',exact=False).wait_for()
        assert panel.get_by_role('button',name='Change local card',exact=True).count()==0
        assert snapshot()==before_reference
        click('Catalog / Creator')
        panel.get_by_text('Active local card: Sweet Bakery',exact=False).wait_for()
        assert not external,external
        click('Station Drops')
        click('Save local event preview: Bakery Day')
        panel.get_by_text('Event preview saved locally.').wait_for()
        earned=snapshot()
        assert earned['data']['slot']=='bakery'
        assert earned['data']['designs']==[{'type':'smart-event-preview','id':'bakery-day'}]
        assert len(earned['data']['log'])==2 and all(r['acceptedByGuest'] is False for r in earned['data']['log'])
        page.reload(wait_until='domcontentloaded')
        page.locator('.device[data-model=smart]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        assert snapshot()==earned
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        browser.close()
print('390px Linux WPE WebKit: Smart clock preview/filter did not write; cancelled replacement kept slot; all eight Bandai references changed neither backup nor slot and requested no external images; local event and card survived reload.')
