"""Actual original Friends generated CPU trace operator and local comparison, never stock."""
import hashlib,json,os,socket,tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 available=True
 def log_message(self,*args):pass
 def do_GET(self):
  if self.available:return super().do_GET()
  self.connection.shutdown(socket.SHUT_RDWR);self.close_connection=True
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p,tempfile.TemporaryDirectory() as directory:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 engine=os.getenv('TAMA_TEST_ENGINE','chromium');offline=os.getenv('TAMA_TEST_OFFLINE')=='1';b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
 ctx=b.new_context(service_workers='allow' if offline else 'block',viewport={'width':390,'height':844});page=ctx.new_page()
 if offline:
  page.goto(origin+'/');page.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000)
  if engine=='webkit':Quiet.available=False
  else:ctx.set_offline(True)
 page.goto(origin+'/dev-harness/friends-browser-trace-operator.html');before=page.evaluate('indexedDB.databases()')
 fw=bytearray(786432);fw[0x4000:]=b'\xea'*(len(fw)-0x4000);fw[0x4000:0x4009]=bytes([0xad,0x16,0x30,0xad,0x70,0x30,0x4c,0,0xc0]);fw[0x4020]=0x40
 for i in range(0x7fc0,0x7fe0,2):fw[i:i+2]=bytes([0x20,0xc0])
 fw[0x7ffc:0x7ffe]=bytes([0,0xc0]);rom=Path(directory)/'generated-friends.bin';rom.write_bytes(fw);firmware_hash=hashlib.sha256(fw).hexdigest()
 paths=[]
 for i,label in enumerate(['Idle / no peer','Native Bump ready menu','Native Bump ready menu']):
  page.locator('#fixtureMode').select_option('synthetic');page.locator('#revision').fill('GENERATED');page.locator('#firmwareHash').fill(firmware_hash);page.locator('#firmware').set_input_files(str(rom));page.locator('#authorized').check();page.locator('#open').click();expect(page.locator('#workspace')).to_be_visible(timeout=20000)
  page.locator('#phase').select_option(label=label);page.locator('#record').click();page.locator('#step').click();page.locator('#finish').click();raw=page.locator('#receipt').input_value();r=json.loads(raw);assert r['format']=='friends-cap-address-v2' and r['operatorPhase']==label and not r['truncated'] and r['count']>0
  path=Path(directory)/f'trace{i}.json';path.write_text(raw);paths.append(path)
  page.locator('#cancel').click();expect(page.locator('#workspace')).to_be_hidden()
 page.locator('#compareRevision').fill('GENERATED');page.locator('#compareFirmware').fill(firmware_hash)
 for el,path in zip(['#compareIdle','#compareA','#compareB'],paths):page.locator(el).set_input_files(str(path))
 page.locator('#compareHash').click();expect(page.locator('#compareStatus')).to_contain_text('Fingerprints calculated locally',timeout=20000)
 for el,path in zip(['#compareIdleHash','#compareAHash','#compareBHash'],paths):assert page.locator(el).input_value()==hashlib.sha256(path.read_bytes()).hexdigest()
 page.locator('#compareAuthorize').check();page.locator('#compareRun').click();expect(page.locator('#compareStatus')).to_contain_text('comparison complete',timeout=20000)
 r=json.loads(page.locator('#compareReceipt').input_value());assert r['bumpTimingExact'] and r['bumpSequenceEqual'] and r['equalDuration'] and r['eventCounts'][0]>0 and r['stamp']=='SYNTHETIC TEST ONLY' and not r['physicalCaptureVerified'] and not r['unlocks']
 page.evaluate("""()=>{const original=File.prototype.arrayBuffer;window.releaseTraceRead=null;File.prototype.arrayBuffer=function(){const file=this;return new Promise(resolve=>{window.releaseTraceRead=()=>resolve(original.call(file));});};window.restoreTraceRead=()=>{File.prototype.arrayBuffer=original;};}""")
 page.locator('#compareRun').click();page.wait_for_function('Boolean(window.releaseTraceRead)');page.locator('#compareAuthorize').uncheck();page.evaluate('window.restoreTraceRead();window.releaseTraceRead()');expect(page.locator('#compareStatus')).to_have_text('Comparison consent withdrawn.');page.wait_for_timeout(100);assert not page.locator('#compareReceipt').input_value()
 page.locator('#compareBHash').fill('0'*64);page.locator('#compareAuthorize').check();page.locator('#compareRun').click();expect(page.locator('#compareStatus')).to_contain_text('SHA-256 mismatch',timeout=20000)
 page.locator('#compareHash').click();page.locator('#compareCancel').click();expect(page.locator('#compareStatus')).to_have_text('Comparison discarded.');assert not page.locator('#compareReceipt').input_value() and page.evaluate('indexedDB.databases()')==before
 print(engine+' (cloud desktop) '+('first offline' if offline else 'online')+': three actual generated native Friends traces, exact same window address timing, distinct receipts, reviewed local hash rejection, cancel, no guest mutation or physical Bump proof.',flush=True);b.close()
