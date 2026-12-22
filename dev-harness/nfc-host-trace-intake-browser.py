"""Stock diagnostic form negatives against distinct generated checkpoint families."""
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
 before=page.evaluate('indexedDB.databases()');rom=bytes(8*1024*1024);h=lambda x:hashlib.sha256(x).hexdigest()
 for model,format,foreign in [('fouru','4UQ1','CCP1'),('fouruplus','CCP1','4UQ1')]:
  base=(foreign+'generated-invalid').encode()
  trace=dict(schema='tama-'+model+'-pn512-host-stock-diagnostic-v1',model=model,format=format,firmwareSha256=h(rom),baselineSha256=h(base),steps=[{'op':'tx','at':0,'turn':1,'bytes':[65]},{'op':'rx','at':0,'turn':1,'bytes':[66]}]);payload=json.dumps(trace).encode()
  page.locator('#irReplayModel').select_option(model);page.locator('#irReplayRevision').fill('Generated wrong family')
  for id,value in [('irReplayRomHash',h(rom)),('irReplayBaseHash',h(base)),('irReplayCaptureHash',h(payload))]:page.locator('#'+id).fill(value)
  for id,name,content in [('irReplayRom','generated.bin',rom),('irReplayBase','generated.chk',base),('irReplayTrace','generated.json',payload)]:page.locator('#'+id).set_input_files({'name':name,'mimeType':'application/octet-stream','buffer':content})
  page.locator('#irReplayAuthorized').check();page.locator('#irReplayRun').click();expect(page.locator('#irReplayStatus')).to_contain_text('Refuse cross-variant checkpoint')
  r=json.loads(page.locator('#receipt').input_value());assert r['model']==model and not r['guestVerified'] and not r['unlocks'];expect(page.locator('#irReplayFrames')).to_be_hidden()
  assert page.evaluate('indexedDB.databases()')==before
 print(engine+' (cloud desktop): actual reviewed host capture form rejects 4U CCP1 and 4U+ 4UQ1 separately before any native guest boot, no output, no normal DB writes.',flush=True);b.close()
