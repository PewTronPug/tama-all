"""Actual cloud desktop browser; generated camera only, no retail scan."""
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
 engine=os.getenv('TAMA_TEST_ENGINE','chromium');offline=os.getenv('TAMA_TEST_OFFLINE')=='1'
 b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
 ctx=b.new_context(service_workers='allow' if offline else 'block',viewport={'width':390,'height':844});page=ctx.new_page()
 if offline:
  page.goto(origin+'/');page.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000)
  if engine=='webkit':Quiet.available=False
  else:ctx.set_offline(True)
 page.goto(origin+'/dev-harness/pix-party-tamacube-operator.html');before=page.evaluate('indexedDB.databases()')
 page.locator('#generated').click();expect(page.locator('#status')).to_contain_text('Generated camera and restoration checks passed',timeout=30000)
 r=json.loads(page.locator('#receipt').input_value());assert r['stamp']=='SYNTHETIC TEST ONLY' and r['exactYuyvBytes']==64 and r['nullSensorBytesWritten']==0 and r['nullSensorCaptureCompleted'] and r['rollback']['canonicalGuestStateExact'] and [x['event'] for x in r['capTrace']['records']]==['write']*5+['capture-complete'] and not r['capTrace']['truncated'] and r['traceNonInterference']['canonicalGuestStateExact'] and r['traceOverflow']['records']==2048 and r['traceOverflow']['dropped']>0 and not r['opticalScanStateConfirmed'] and not r['unlocks']
 fw=bytes(8*1024*1024);rom=Path(directory)/'wrong-generated.bin';rom.write_bytes(fw)
 def setup(digest):
  page.locator('#revision').fill('GENERATED INVALID');page.locator('#hash').fill(digest);page.locator('#firmware').set_input_files(str(rom));page.locator('#authorized').check();page.locator('#open').click()
 setup('0'*64);expect(page.locator('#status')).to_contain_text('SHA mismatch',timeout=30000)
 setup(hashlib.sha256(fw).hexdigest());expect(page.locator('#status')).to_contain_text('not the upstream-recognized Pix Party',timeout=30000)
 expect(page.locator('#workspace')).to_be_hidden();assert page.evaluate('indexedDB.databases()')==before
 page.evaluate("document.querySelector('#generated').click(); document.querySelector('#cancel').click();");expect(page.locator('#status')).to_contain_text('Discarded');page.wait_for_timeout(1500);assert not page.locator('#receipt').input_value()
 print(engine+' (cloud desktop) '+('first offline' if offline else 'online')+': generated 64-byte sensor / null capture, fresh instance restoration, native CAP trace overflow/noninterference, wrong SHA/Party firmware refusal, cancellation, no IndexedDB change; no retail QR proof.',flush=True);b.close()
