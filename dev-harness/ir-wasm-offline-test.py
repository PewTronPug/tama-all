"""Chromium test of the genuine pinned IR fixture via adult Dev Harness, offline.
No firmware, no user data, and no transfer acceptance.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json, os
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
root=Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_RUN','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True)
    ctx.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
    page=ctx.new_page();page.goto(origin+'/')
    page.wait_for_function("navigator.serviceWorker.controller!==null",timeout=60000)
    assert page.evaluate("""async()=>{const c=await caches.open('tama-all-offline-v2-root-75-native-geometry');return !!(await c.match('./close-checkpoint.mjs?v=retry-unconfirmed-1'))&&!!(await c.match('./root-game-departure.mjs'))&&!!(await c.match('./my-lab/native/mylab-appdata-storage.mjs?v=appdata-native-identity-1'))&&!!(await c.match('./shared-checkpoint.mjs?v=meets-rtc-split-2005-companion-rollback5-reviewed-import'))&&!!(await c.match('./tests/pix/pix-navigation.mjs'))&&!!(await c.match('./tests/pix/pix-save-writes.mjs?v=pix-owned-writes-3-import'))&&!!(await c.match('./local-db-row-ops.mjs'))&&!!(await c.match('./dev-harness/color-meal-slot-inspector.mjs'))&&!!(await c.match('./dev-harness/ir-generated-fixture.wasm'))&&!!(await c.match('./dev-harness/ir-wasm-runner.mjs'))&&!!(await c.match('./dev-harness/t7-figure-generated-fixture.wasm'))&&!!(await c.match('./dev-harness/t7-figure-wasm-runner.mjs'))&&!!(await c.match('./dev-harness/pn512-wasm-runner.mjs'))&&!!(await c.match('./dev-harness/pn512-generated-fixture.wasm'))&&!!(await c.match('./dev-harness/smart-card-wasm-runner.mjs'))&&!!(await c.match('./dev-harness/smart-card-generated-fixture.wasm'))&&!!(await c.match('./dev-harness/plus-color-gpio-wasm-runner.mjs'))&&!!(await c.match('./dev-harness/plus-color-gpio-generated-fixture.wasm'))&&!!(await c.match('./dev-harness/fouruplus-pn512-wasm-runner.mjs'))&&!!(await c.match('./dev-harness/fouruplus-pn512-generated-fixture.wasm'))&&!!(await c.match('./dev-harness/paradise-uart-wasm-runner.mjs'))&&!!(await c.match('./dev-harness/paradise-uart-generated-fixture.wasm'))&&!!(await c.match('./dev-harness/pix-dma-wasm-runner.mjs'))&&!!(await c.match('./dev-harness/pix-dma-generated-fixture.wasm'))}""")
    ctx.set_offline(True)
    page.goto(origin+'/dev-harness/')
    page.locator('#irNativeSynthetic').tap()
    page.get_by_text('Original C IR timing assertions passed on generated MMIO. No stock transfer unlocked.',exact=True).wait_for()
    r=json.loads(page.locator('#receipt').input_value())
    assert r['stamp']=='SYNTHETIC TEST ONLY' and r['passed'] and not r['stockVerified'] and not r['unlocks']
    page.locator('#t7FigureNativeSynthetic').tap()
    page.get_by_text('Original Tama-Go figure SPI and checkpoint guard assertions passed on generated media. No stock transfer unlocked.',exact=True).wait_for()
    r=json.loads(page.locator('#receipt').input_value())
    assert r['stamp']=='SYNTHETIC TEST ONLY' and r['passed'] and not r['stockVerified'] and not r['unlocks'] and r['gate']=='quiet-checkpoint'
    page.locator('#pn512NativeSynthetic').tap()
    page.get_by_text('Experimental 4U PN512 UART register assertions and 64 explicitly generated RX bytes passed. No RF or stock transfer verified.',exact=True).wait_for()
    r=json.loads(page.locator('#receipt').input_value())
    assert r['stamp']=='SYNTHETIC TEST ONLY' and r['passed'] and not r['stockVerified'] and not r['unlocks'] and not r['fourUPlusVerified'] and r['generatedRxBytes']==64
    page.locator('#smartCardNativeSynthetic').tap()
    page.get_by_text('Original Smart card SPI assertions passed on generated blank media. No stock card or active-pet replacement verified.',exact=True).wait_for()
    r=json.loads(page.locator('#receipt').input_value())
    assert r['stamp']=='SYNTHETIC TEST ONLY' and r['passed'] and not r['stockVerified'] and not r['unlocks'] and not r['activePetSafetyVerified'] and not r['replacementAllowed']
    page.locator('#plusGpioNativeSynthetic').tap()
    page.get_by_text('Plus Color generated GPIO edge timing passed. No IR packet or stock transfer verified.',exact=True).wait_for()
    r=json.loads(page.locator('#receipt').input_value())
    assert r['stamp']=='SYNTHETIC TEST ONLY' and r['passed'] and not r['stockVerified'] and not r['unlocks'] and not r['packetVerified'] and not r['radioVerified']
    page.locator('#fouruPlusPn512Synthetic').tap()
    page.get_by_text('Separate 4U+ UART register fixture and 23 explicit generated bytes passed. No RF or stock transfer verified.',exact=True).wait_for()
    r=json.loads(page.locator('#receipt').input_value())
    assert r['stamp']=='SYNTHETIC TEST ONLY' and r['passed'] and r['generatedRxBytes']==23 and not r['stockVerified'] and not r['unlocks'] and not r['fouruCheckpointTested']
    page.locator('#labUartNativeSynthetic').tap()
    page.get_by_text('Original Paradise / My Lab local UART pair carried generated bytes without loss. No stock game transfer verified.',exact=True).wait_for()
    r=json.loads(page.locator('#receipt').input_value())
    assert r['stamp']=='SYNTHETIC TEST ONLY' and r['passed'] and not r['stockVerified'] and not r['unlocks']
    page.locator('#pixDmaNativeSynthetic').tap()
    page.get_by_text('Original Pix generated DMA memory assertions passed. No active stock scanner or Pix Party verified.',exact=True).wait_for()
    r=json.loads(page.locator('#receipt').input_value())
    assert r['stamp']=='SYNTHETIC TEST ONLY' and r['passed'] and r['checks']==20 and not r['stockVerified'] and not r['unlocks'] and not r['opticalScanStateConfirmed'] and not r['pixPartyVerified']
    assert page.locator('#stock').is_hidden()
    browser.close()
    print('PASS cloud Chromium: root service worker installed, pinned generated IR, figure, both PN512, Smart card, Plus GPIO, Paradise/Lab UART and Pix DMA fixtures run offline, stock gates remain locked.')
