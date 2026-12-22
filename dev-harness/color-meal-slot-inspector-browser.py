"""SYNTHETIC TEST ONLY: real browser form, generated CCP1 fixtures, no guest ticks."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import hashlib,json,os,sys,struct
from playwright.sync_api import sync_playwright,expect
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
root=Path(__file__).resolve().parents[1]
def fixture(model,dir):
    rom=bytearray(b'\xff'*0x800000)
    struct.pack_into('<I',rom,0x400000,0x02000200 if model=='ps' else 0x02000400)
    return bytes(rom),Path(dir,'baseline.generated').read_bytes(),Path(dir,'changed.generated').read_bytes(),Path(dir,'record').read_bytes()
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    if os.environ.get('WEBKIT_RUN'):
        browser=p.webkit.launch(executable_path=os.environ['WEBKIT_RUN']);platform='Linux WPE WebKit'
    else:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_RUN','/usr/bin/chromium'),args=['--no-sandbox']);platform='Chromium (cloud desktop)'
    ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,service_workers='block')
    page=ctx.new_page()
    page.goto(origin+'/dev-harness/')
    sentinel="""async()=>{const d=await new Promise((y,n)=>{const q=indexedDB.open('normal-test-sentinel',1);q.onupgradeneeded=()=>q.result.createObjectStore('s');q.onsuccess=()=>y(q.result);q.onerror=n});await new Promise((y,n)=>{const t=d.transaction('s','readwrite');t.objectStore('s').put('untouched','value');t.oncomplete=y;t.onabort=n});d.close()}"""
    page.evaluate(sentinel)
    fixtures={m:fixture(m,d) for m,d in zip(['ps','idl'],sys.argv[1:])}
    for model,dir in zip(fixtures,sys.argv[1:]):
        rom,baseline,changed,record=fixtures[model]
        other=fixtures['idl' if model=='ps' else 'ps'][1]
        page.locator('#mealModel').select_option(model)
        page.locator('#mealAuthorized').check()
        page.locator('#mealHash').fill(hashlib.sha256(rom).hexdigest())
        def run(save,slot,expected,download=record):
            page.locator('#mealSlot').fill(str(slot))
            for id,name,data in [('mealRom','fixture.bin',rom),('mealSave','checkpoint.bin',save),('mealRecord','meal.bin',download)]:
                path=Path(dir,name);path.write_bytes(data);page.locator('#'+id).set_input_files(str(path))
            page.locator('#mealInspect').tap()
            expect(page.locator('#status')).to_contain_text(expected,timeout=20000)
            # file fields are cleared at completion, including on rejection
            expect(page.locator('#mealRom')).to_have_value('')
            r=json.loads(page.locator('#receipt').input_value())
            assert r['stamp']=='SYNTHETIC TEST ONLY' and r['model']==model and r['slot']==slot and r['acceptedByGuest'] is False and r['installed'] is False and r['unlocks'] is False and r['stockVerified'] is False
            return r
        assert run(baseline,0,'erased')['source']=='original-firmware'
        assert run(changed,0,'record-marker-present')['source']=='committed-checkpoint-sector'
        assert run(changed,1,'erased')['source']=='committed-checkpoint-sector'
        bad=bytearray(changed);bad[-1]^=1
        assert 'CRC mismatch' in run(bytes(bad),0,'CRC mismatch')['error']
        assert 'format or model' in run(other,0,'format or model')['error']
        wrapped=bytes.fromhex('ffd8ffe1000affd954414d41474fffc0000b080001000101011100ffda0008010100003f0055ff00aaffd9')+record
        assert run(baseline,0,'erased',wrapped)['container']=='jpeg'
    assert page.evaluate("""async()=>{const d=await new Promise((y,n)=>{const q=indexedDB.open('normal-test-sentinel');q.onsuccess=()=>y(q.result);q.onerror=n});const v=await new Promise((y,n)=>{const q=d.transaction('s').objectStore('s').get('value');q.onsuccess=()=>y(q.result);q.onerror=n});d.close();return v}""")=='untouched'
    browser.close()
    print(f'PASS {platform}: 12 actual read-only UI cases, separate generated firmware/checkpoints, JPEG/raw, corruption/cross-model refusal, sentinel intact. No stock evidence.')
