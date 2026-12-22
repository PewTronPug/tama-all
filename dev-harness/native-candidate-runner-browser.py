"""Run generated candidate routes through the actual Dev Harness UI."""
import json
import os
import socket
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    network_available=True
    def log_message(self,*_): pass
    def do_GET(self):
        if self.network_available:
            return super().do_GET()
        self.connection.shutdown(socket.SHUT_RDWR)
        self.close_connection=True

with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root)) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    webkit=os.getenv('WEBKIT_RUN')
    engine='Linux WebKit' if webkit else 'Chromium'
    browser=p.webkit.launch(**({'executable_path':webkit} if webkit!='default' else {})) if webkit else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
    try:
        offline=os.getenv('NATIVE_CANDIDATES_OFFLINE')=='1'
        context=browser.new_context(service_workers='allow' if offline else 'block')
        page=context.new_page()
        origin=f'http://127.0.0.1:{server.server_port}'
        page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(origin+'/') else route.abort())
        if offline:
            page.goto(origin+'/')
            page.wait_for_function('navigator.serviceWorker.controller!==null',timeout=60000)
            cache=page.evaluate("""async()=>{
              const {port1,port2}=new MessageChannel();
              const response=new Promise(r=>port1.onmessage=e=>r(e.data));
              navigator.serviceWorker.controller.postMessage('offline-verify-version',[port2]);
              const c=await caches.open(await response);
              return (await c.keys()).map(e=>e.url);
            }""")
            v='?v=native-companion-owned-2'
            for entry in ['ui.mjs','native-candidate-runner.mjs','color-ir-browser-runtime.mjs',
                          'plus-color-gpio-browser-runtime.mjs','nfc-pane-browser.mjs',
                          'smart-card-browser-runtime.mjs','t7-figure-browser-runtime.mjs','native-byte-length.mjs']:
                assert origin+'/dev-harness/'+entry+v in cache,entry
            for entry in ['ui.mjs','native-candidate-runner.mjs']:
                assert origin+'/dev-harness/'+entry+'?v=native-companion-owned-3' in cache,entry
            assert origin+'/dev-harness/ps-pierce-native-mutable-fixture.mjs' in cache
            assert origin+'/dev-harness/ui.mjs?v=native-companion-owned-4' in cache
            assert origin+'/dev-harness/ui.mjs?v=native-companion-owned-5' in cache
            assert origin+'/dev-harness/ui.mjs?v=native-companion-owned-6' in cache
            assert origin+'/dev-harness/ui.mjs?v=native-companion-owned-7' in cache
            assert origin+'/dev-harness/smart-card-readonly-generated.wasm' in cache
            assert origin+'/dev-harness/t7-figure-diagnostic.mjs' in cache
            assert origin+'/dev-harness/nfc-host-trace-replay.mjs' in cache
            assert origin+'/dev-harness/color-ir-capture-replay.mjs' in cache
            if webkit:
                # WebKit's Playwright offline toggle errors before worker dispatch.
                # Black-hole the exact local HTTP origin instead; the installed
                # worker must now serve every request without the origin.
                Handler.network_available=False
            else:
                context.set_offline(True)
        allowed={
          'ps':'color-ir-native-disposable.wasm','ps-pierce':'ps-pierce-native-mutable-generated.wasm','idl':'color-ir-native-disposable.wasm',
          'pluscolor':'plus-color-gpio-native-disposable.wasm','fouru':'fouru-pn512-native-disposable.wasm',
          'fouruplus':'fouruplus-pn512-native-disposable.wasm','smart':'smart-card-native-disposable.wasm',
          'tamago':'t7-figure-native-disposable.wasm'}
        core_requests=[]
        page.on('request',lambda req: core_requests.append(urlsplit(req.url).path.split('/')[-1]) if urlsplit(req.url).path.endswith('.wasm') else None)
        page.goto(origin+'/dev-harness/')
        page.locator('#nativeCandidateModel option').last.wait_for(state='attached')
        assert page.locator('#nativeCandidateModel option').count()==len(allowed)
        baseline=page.evaluate('indexedDB.databases()')
        for model,binary in allowed.items():
            mark=len(core_requests)
            page.locator('#nativeCandidateModel').select_option(model)
            page.locator('#nativeCandidateRun').click()
            page.wait_for_function("document.getElementById('nativeCandidateStatus').textContent.startsWith('Native diagnostic passed.')")
            r=json.loads(page.locator('#receipt').input_value())
            assert r['model']==('ps' if model=='ps-pierce' else model) and r['routeId']==model and r['runtime']==binary and len(r['checks'])>=2,r
            assert r['status']=='SOFTWARE TESTED' and not r['stockVerified'] and not r['verifiedInGame'] and r['transferLocksGranted']==0,r
            assert core_requests[mark:]==[binary],core_requests
            if offline: assert origin+'/dev-harness/'+binary in cache,binary
        if offline:
            assert page.evaluate('indexedDB.databases()')==baseline
            print(engine+': eight exact native routes executed on first Dev Harness visit while offline, no IndexedDB writes.')
        # Wrong executable despite matching model identifier: no native boot.
        if not offline:
            route=origin+'/dev-harness/fouru-pn512-native-disposable.wasm'
            page.unroute('**/*')
            page.route(route,lambda req:req.fulfill(body=(root/'dev-harness/fouruplus-pn512-native-disposable.wasm').read_bytes(),content_type='application/wasm'))
            page.locator('#nativeCandidateModel').select_option('fouru')
            page.locator('#nativeCandidateRun').click()
            page.wait_for_function("document.getElementById('nativeCandidateStatus').textContent.includes('identity')")
            r=json.loads(page.locator('#receipt').input_value())
            assert r['status']=='BLOCKED' and not r['stockVerified'] and r['transferLocksGranted']==0,r
            assert page.evaluate('indexedDB.databases()')==baseline
            print(engine+': generated native candidate UI: 8 routes plus cross-binary refusal, exact requests, no IndexedDB writes or gate promotions.')
    finally:
        browser.close()
