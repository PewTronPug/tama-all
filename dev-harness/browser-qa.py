"""Real Chromium/browser diagnostics on generated data, never stock evidence."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import json, os
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
root=Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as server, TemporaryDirectory() as profile, sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start(); url=f'http://127.0.0.1:{server.server_port}/dev-harness/'
    def launch():
        return p.chromium.launch_persistent_context(profile,executable_path=os.environ.get('CHROMIUM_RUN','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'],service_workers='block',viewport={'width':390,'height':844},has_touch=True)
    ctx=launch();page=ctx.pages[0];page.goto(url);page.locator('#synthetic').wait_for()
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    # This isolated browser profile has a generated sentinel, not any user data.
    page.evaluate('''()=>new Promise((y,n)=>{const r=indexedDB.open('pocketpet-browser-v1',2);r.onupgradeneeded=()=>['roms','saves','meta','keys'].forEach(k=>r.result.createObjectStore(k,{keyPath:'id'}));r.onsuccess=()=>{const db=r.result,t=db.transaction('saves','readwrite');t.objectStore('saves').put({id:'sentinel',state:'untouched'});t.oncomplete=()=>{db.close();y()};t.onerror=n};r.onerror=n})''')
    page.locator('#firmware').set_input_files({'name':'generated-invalid.rom','mimeType':'application/octet-stream','buffer':bytes(8*1024*1024)})
    page.locator('#import').click();page.get_by_text('Confirm authorization before importing.',exact=True).wait_for()
    page.locator('#authorized').check();page.locator('#edition').select_option('Fairy v057');page.locator('#import').click();page.get_by_text('Firmware fingerprint rejected: wrong or unsupported edition. Nothing was stored.',exact=True).wait_for()
    page.locator('#edition').select_option('Magic v058');page.locator('#import').click();page.get_by_text('Firmware fingerprint rejected: wrong or unsupported edition. Nothing was stored.',exact=True).wait_for()
    page.locator('#firmware').set_input_files({'name':'undersized.rom','mimeType':'application/octet-stream','buffer':b'not-a-firmware'})
    page.locator('#import').click();page.get_by_text('Select an exact 8 MiB authorized dump.',exact=True).wait_for()
    page.locator('#synthetic').tap();page.get_by_text('Synthetic diagnostic finished. No transfer gates unlocked.',exact=True).wait_for()
    receipts=json.loads(page.locator('#receipt').input_value());assert len(receipts)==2
    for r in receipts:
        assert r['stamp']=='SYNTHETIC TEST ONLY' and not r['unlocks'] and r['passed'],r
        assert len(r['checks'])==10
        assert next(c for c in r['checks'] if c['check']=='displaced backup and exact diff')['remainingDiff']==0
    page.locator('#pixSynthetic').tap();page.get_by_text('Synthetic optical boundaries checked. No camera access or transfer gates unlocked.',exact=True).wait_for()
    optical=json.loads(page.locator('#receipt').input_value());assert optical['stamp']=='SYNTHETIC TEST ONLY' and optical['passed'] and not optical['unlocks'] and len(optical['checks'])==10
    page.locator('#psSynthetic').tap();page.get_by_text('Synthetic P’s IR/Pierce routes checked. No native transfer or unlock.',exact=True).wait_for()
    ps=json.loads(page.locator('#receipt').input_value());assert ps['stamp']=='SYNTHETIC TEST ONLY' and ps['passed'] and not ps['unlocks'] and len(ps['checks'])==10
    page.locator('#nfcSynthetic').tap();page.get_by_text('4U/4U+ synthetic native restore boundaries checked. No NFC transfers or unlocks.',exact=True).wait_for()
    nfc=json.loads(page.locator('#receipt').input_value());assert nfc['stamp']=='SYNTHETIC TEST ONLY' and not nfc['unlocks'] and nfc['catalog']['passed']
    assert all(x['stamp']=='SYNTHETIC TEST ONLY' and x['passed'] and len(x['checks'])==6 for x in nfc['checkpoints'])
    page.locator('#smartSynthetic').tap();page.get_by_text('Smart synthetic card/NOR boundaries checked. No card installed or transfer unlocked.',exact=True).wait_for()
    smart=json.loads(page.locator('#receipt').input_value());assert smart['stamp']=='SYNTHETIC TEST ONLY' and smart['passed'] and not smart['unlocks'] and len(smart['checks'])==10
    page.locator('#paradiseSynthetic').tap();page.get_by_text('Paradise / My Lab synthetic UART boundaries checked. No transfers unlocked.',exact=True).wait_for()
    paradise=json.loads(page.locator('#receipt').input_value());assert paradise['stamp']=='SYNTHETIC TEST ONLY' and paradise['passed'] and not paradise['unlocks'] and len(paradise['checks'])==13
    page.locator('#irNativeSynthetic').tap();page.get_by_text('Original C IR timing assertions passed on generated MMIO. No stock transfer unlocked.',exact=True).wait_for()
    ir=json.loads(page.locator('#receipt').input_value());assert ir['stamp']=='SYNTHETIC TEST ONLY' and ir['passed'] and not ir['unlocks'] and not ir['stockVerified']
    page.locator('#t7FigureNativeSynthetic').tap();page.get_by_text('Original Tama-Go figure SPI and checkpoint guard assertions passed on generated media. No stock transfer unlocked.',exact=True).wait_for()
    figure=json.loads(page.locator('#receipt').input_value());assert figure['stamp']=='SYNTHETIC TEST ONLY' and figure['passed'] and not figure['unlocks'] and not figure['stockVerified'] and figure['gate']=='quiet-checkpoint'
    page.locator('#pn512NativeSynthetic').tap();page.get_by_text('Experimental 4U PN512 UART register assertions and 64 explicitly generated RX bytes passed. No RF or stock transfer verified.',exact=True).wait_for()
    pn=json.loads(page.locator('#receipt').input_value());assert pn['stamp']=='SYNTHETIC TEST ONLY' and pn['passed'] and not pn['unlocks'] and not pn['stockVerified'] and not pn['rfVerified'] and not pn['fourUPlusVerified'] and pn['generatedRxBytes']==64
    page.locator('#smartCardNativeSynthetic').tap();page.get_by_text('Original Smart card SPI assertions passed on generated blank media. No stock card or active-pet replacement verified.',exact=True).wait_for()
    smartcard=json.loads(page.locator('#receipt').input_value());assert smartcard['stamp']=='SYNTHETIC TEST ONLY' and smartcard['passed'] and not smartcard['unlocks'] and not smartcard['stockVerified'] and not smartcard['stockCardVerified'] and not smartcard['internalNorTested'] and not smartcard['activePetSafetyVerified'] and not smartcard['replacementAllowed']
    page.locator('#plusGpioNativeSynthetic').tap();page.get_by_text('Plus Color generated GPIO edge timing passed. No IR packet or stock transfer verified.',exact=True).wait_for()
    gpio=json.loads(page.locator('#receipt').input_value());assert gpio['stamp']=='SYNTHETIC TEST ONLY' and gpio['passed'] and not gpio['unlocks'] and not gpio['stockVerified'] and not gpio['packetVerified'] and not gpio['radioVerified'] and not gpio['uartTested']
    page.locator('#fouruPlusPn512Synthetic').tap();page.get_by_text('Separate 4U+ UART register fixture and 23 explicit generated bytes passed. No RF or stock transfer verified.',exact=True).wait_for()
    pluspn=json.loads(page.locator('#receipt').input_value());assert pluspn['stamp']=='SYNTHETIC TEST ONLY' and pluspn['passed'] and pluspn['model']=='fouruplus' and pluspn['generatedRxBytes']==23 and not pluspn['unlocks'] and not pluspn['stockVerified'] and not pluspn['fouruCheckpointTested'] and not pluspn['contentTested'] and not pluspn['rfVerified']
    page.locator('#labUartNativeSynthetic').tap();page.get_by_text('Original Paradise / My Lab local UART pair carried generated bytes without loss. No stock game transfer verified.',exact=True).wait_for()
    uart=json.loads(page.locator('#receipt').input_value());assert uart['stamp']=='SYNTHETIC TEST ONLY' and uart['passed'] and not uart['unlocks'] and not uart['stockVerified']
    page.locator('#pixDmaNativeSynthetic').tap();page.get_by_text('Original Pix generated DMA memory assertions passed. No active stock scanner or Pix Party verified.',exact=True).wait_for()
    dma=json.loads(page.locator('#receipt').input_value());assert dma['stamp']=='SYNTHETIC TEST ONLY' and dma['passed'] and dma['model']=='pix' and dma['checks']==20 and dma['bytesCopied']==3072 and not dma['unlocks'] and not dma['stockVerified'] and not dma['opticalScanStateConfirmed'] and not dma['pixPartyVerified']
    assert page.locator('#stock').is_hidden();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    assert page.evaluate('''async()=>{const names=(await indexedDB.databases()).map(x=>x.name);return names.length===1&&names[0]==='pocketpet-browser-v1'}''')
    assert not errors,errors;ctx.close()
    ctx=launch();page=ctx.pages[0];page.goto(url);assert page.locator('#stock').is_hidden()
    assert page.evaluate('''()=>new Promise((y,n)=>{const r=indexedDB.open('pocketpet-browser-v1',2);r.onsuccess=()=>{const db=r.result,q=db.transaction('saves').objectStore('saves').get('sentinel');q.onsuccess=()=>{const ok=q.result.state==='untouched';db.close();y(ok)};q.onerror=n};r.onerror=n})''')
    assert page.evaluate('''async()=>!(await indexedDB.databases()).some(x=>x.name.startsWith('tama-all-dev-'))''')
    ctx.close();print('PASS real Chromium diagnostic UI: 4 firmware input rejections, 20 Meets synthetic checks, 10 Pix/Party synthetic optical negatives, 10 P’s IR/Pierce synthetic boundary checks, 12 4U/4U+ native rejection checks and 2 catalog checks, 10 Smart card/NOR boundary checks, 13 Paradise/My Lab UART checks, pinned C IR, Tama-Go figure, Smart card, Plus Color GPIO and independent experimental 4U/4U+ PN512 and original Lab/Paradise UART and Pix DMA WASM fixtures, exact rollback zero diff in both generated editions, no guest launch, no test DB leftovers, normal sentinel unchanged after cold browser restart. Not stock proof.')
