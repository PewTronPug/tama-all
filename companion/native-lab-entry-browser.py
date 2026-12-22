"""Tests native workspace navigation and locked transfer presentation, not a stock ROM boot."""
import os
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
base=Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=base)) as h, sync_playwright() as p:
    Thread(target=h.serve_forever,daemon=True).start()
    b=p.webkit.launch(executable_path=os.environ['WEBKIT_RUN'])
    c=b.new_context(viewport={'width':390,'height':844},has_touch=True,service_workers='block')
    c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
    page=c.new_page()
    page.goto(f'http://127.0.0.1:{h.server_port}/',wait_until='domcontentloaded')
    page.locator('.device[data-model=paradise]').click()
    page.locator('#pearl-detail-primary').click()
    panel=page.locator('#companionWorkspace');panel.locator('summary').click()
    assert panel.get_by_role('button',name='Transfer to Game',exact=True).get_attribute('data-receipt-only')=='true'
    panel.get_by_role('button',name='Open My Lab emulator',exact=True).tap()
    lab=page.locator('#labWorkspace')
    assert lab.is_visible() and page.locator('#workspace').is_hidden()
    frame=lab.locator('iframe[title="My Lab emulator"]')
    assert frame.get_attribute('src')=='./my-lab/native/?embedded=1'
    assert '#my-lab' in page.url
    page.wait_for_function("Array.from(document.querySelectorAll('iframe')).some(f=>f.contentDocument?.URL.includes('/my-lab/native/'))")
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    for model in ('p1','p2','fouru'):
        page.goto(f'http://127.0.0.1:{h.server_port}/',wait_until='domcontentloaded')
        page.locator(f'.device[data-model={model}]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        transfer=panel.get_by_role('button',name='Transfer to Game',exact=True)
        if model=='fouru': assert transfer.get_attribute('data-receipt-only')=='true'
        else:
            assert transfer.count()==0
            panel.get_by_text('This model has no transfer port.',exact=True).wait_for()
    print('PASS: Paradise opens the real embedded My Lab at 390px; Paradise and 4U transfer buttons are locked; P1/P2 have none. No ROM boot or write.')
    b.close()
