"""Real IndexedDB generated checkpoint ownership test (no guest or firmware)."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
root=Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/dev-harness/'
    if os.environ.get('WEBKIT_RUN'):
        browser=p.webkit.launch(executable_path=os.environ['WEBKIT_RUN']);platform='Linux WebKit'
    else:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_RUN','/usr/bin/chromium'),args=['--no-sandbox']);platform='Chromium (cloud desktop)'
    context=browser.new_context(service_workers='block')
    page=context.new_page()
    page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<title>Synthetic checkpoint ownership</title>'))
    page.goto(url)
    receipt=page.evaluate("""async()=>{
       const {runCheckpointSnapshotCases}=await import('/dev-harness/checkpoint-snapshot-cases.mjs');
       const r=await runCheckpointSnapshotCases(indexedDB);
       if(indexedDB.databases&&((await indexedDB.databases()).some(x=>x.name.startsWith('generated-checkpoint-snapshot-only:'))))throw Error('test DB remained');
       return r;
    }""")
    assert len(receipt['cases'])==11 and not receipt['verifiedInGame'] and not receipt['unlocks']
    browser.close()
    print(f"PASS {platform}: {receipt['stamp']}, 11 direct/intermediate/final/reopen identity and ownership cases. No stock or transfers.")
