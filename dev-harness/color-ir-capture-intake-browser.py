"""Actual Dev Harness stock intake negative with generated file objects only."""
import os,hashlib,json
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 engine=os.getenv('TAMA_TEST_ENGINE','chromium');b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
 ctx=b.new_context(service_workers='block');page=ctx.new_page();page.goto(origin+'/dev-harness/')
 before=page.evaluate('indexedDB.databases()')
 rom=bytes(8*1024*1024);base=b'GENERATED INVALID CCP1';h=lambda x:hashlib.sha256(x).hexdigest()
 trace=dict(schema='tama-color-ir-stock-diagnostic-v1',model='idl',firmwareSha256=h(rom),baselineSha256=h(base),attach={'modeFlag':0,'contextPointer':256},steps=[{'op':'tick','at':0,'amountUs':1,'after':10},{'op':'receive','at':10,'bytes':[65]},{'op':'transmit','at':10,'bytes':[66]}])
 def select():
  payload=json.dumps(trace).encode()
  page.locator('#irReplayModel').select_option('ps');page.locator('#irReplayRevision').fill('Generated negative only')
  for id,value in [('irReplayRomHash',h(rom)),('irReplayBaseHash',h(base)),('irReplayCaptureHash',h(payload))]:page.locator('#'+id).fill(value)
  for id,name,content in [('irReplayRom','generated.bin',rom),('irReplayBase','generated.ccp1',base),('irReplayTrace','generated.json',payload)]:page.locator('#'+id).set_input_files({'name':name,'mimeType':'application/octet-stream','buffer':content})
  page.locator('#irReplayAuthorized').check()
 select();page.locator('#irReplayRun').click();expect(page.locator('#irReplayStatus')).to_contain_text('Capture/firmware/model mismatch')
 receipt=json.loads(page.locator('#receipt').input_value());assert receipt['guestVerified'] is False and receipt['unlocks'] is False;expect(page.locator('#irReplayFrames')).to_be_hidden()
 assert page.evaluate('indexedDB.databases()')==before
 # Hold an actual local File read, cancel through the real UI, then release.
 page.evaluate("""()=>{const prior=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){if(this.name==='generated.bin')return new Promise(resolve=>window.releaseGenerated=()=>resolve(prior.call(this)));return prior.call(this);};}""")
 select();page.locator('#irReplayRun').click();page.wait_for_function('typeof releaseGenerated==="function"')
 page.locator('#irReplayCancel').click();page.evaluate('releaseGenerated()');expect(page.locator('#irReplayStatus')).to_contain_text('Canceled')
 expect(page.locator('#irReplayFrames')).to_be_hidden();assert page.evaluate('indexedDB.databases()')==before
 assert not page.locator('#irReplayAuthorized').is_checked()
 b.close();print(engine+' (cloud desktop): actual stock diagnostic UI rejects mismatched generated files, cancels held local file read, clears receipt output, never opens normal IndexedDB or claims stock.',flush=True)
