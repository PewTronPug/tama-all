"""Actual browser non-Pix routes go to canonical writer; generated row only."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright,expect
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
root=Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_RUN','/usr/bin/chromium'),args=['--no-sandbox'])
    c=b.new_context(service_workers='block',viewport={'width':390,'height':844},has_touch=True)
    c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
    page=c.new_page();page.goto(origin+'/tests/pix/')
    # Dismiss tutorial if present, retain no user storage.
    skip=page.locator('#tutorialSkip')
    if skip.is_visible():skip.click()
    page.locator('.device[data-model=on]').tap()
    expect(page).to_have_url(origin+'/?model=on')
    expect(page.locator('#modelTitle')).to_contain_text('Meets')
    expect(page.locator('#workspace')).to_be_visible()
    # A generated metadata-only slot is enough to verify exact routing;
    # never launch this row or label it as real firmware.
    row_id='on:generated-route'
    page.evaluate("""async id=>{const db=await new Promise((y,n)=>{const q=indexedDB.open('pocketpet-browser-v1',2);q.onsuccess=()=>y(q.result);q.onerror=n});await new Promise((y,n)=>{const t=db.transaction('roms','readwrite');t.objectStore('roms').put({id,model:'on',hash:'generated-route',name:'Generated route only',bytes:0});t.oncomplete=y;t.onabort=n});db.close()}""",row_id)
    page.goto(origin+'/tests/pix/?device='+row_id)
    expect(page).to_have_url(origin+'/?device=on%3Agenerated-route')
    expect(page.locator('#activeRom')).to_contain_text('Generated route only',timeout=15000)
    page.goto(origin+'/tests/pix/?model=pixparty')
    expect(page.locator('#modelTitle')).to_contain_text('Pix Party')
    expect(page.locator('#workspace')).to_be_visible()
    assert '/tests/pix/' in page.url
    page.locator('#workspace a.back').first.tap()
    expect(page).to_have_url(origin+'/')
    page.goto(origin+'/tests/pix/?model=pix')
    expect(page.locator('#modelTitle')).to_contain_text('Pix')
    with page.expect_request(lambda req:req.url==origin+'/?model=pix'):
        page.locator('#workspace a.back').nth(1).tap()
    # Root's existing Pix link immediately routes back to the dedicated shell.
    page.wait_for_url(origin+'/tests/pix/?model=pix')
    b.close();print('PASS Chromium: non-Pix shelf and exact generated save deep link route to canonical root; Pix Party remains independent. No native guest or transfer.')
