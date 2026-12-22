"""Actual paced reviewed capture UI negative, exact generated checkpoint only."""
import os,hashlib,json,struct,tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p,tempfile.TemporaryDirectory() as tmp:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 engine=os.getenv('TAMA_TEST_ENGINE','chromium');b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
 ctx=b.new_context(service_workers='block');page=ctx.new_page();page.goto(origin+'/dev-harness/')
 before=page.evaluate('indexedDB.databases()');rom=bytearray(8*1024*1024);struct.pack_into('<I',rom,0x400000,0x02000200)
 h=lambda x:hashlib.sha256(x).hexdigest();path=Path(tmp)/'generated.bin';path.write_bytes(rom)
 for model,format,foreign in [('fouru','4UQ1','CCP1'),('fouruplus','CCP1','4UQ1')]:
  valid=bytes(page.evaluate("""async model=>{const {generatedPacedBaseline}=await import('/dev-harness/nfc-paced-consumption-probe.mjs');const binary=new Uint8Array(await(await fetch('/dev-harness/'+model+'-paced-consumption-probe.wasm')).arrayBuffer());return Array.from(await generatedPacedBaseline({model,binary}));}""",model))
  for base,expected in [((foreign+'generated-invalid').encode(),'Refuse cross-variant checkpoint'),(valid,'Actual native host TX differs')]:
   trace=dict(schema='tama-'+model+'-pn512-paced-stock-diagnostic-v1',model=model,format=format,firmwareSha256=h(rom),baselineSha256=h(base),steps=[{'op':'tx','at':0,'turn':1,'bytes':[0x26]},{'op':'rx','at':0,'turn':1,'bytes':[1]*132,'appendCrc':True,'delayCycles':9000},{'op':'tick','at':0,'amountUs':8000,'after':240000}]);payload=json.dumps(trace).encode()
   page.locator('#irReplayModel').select_option(model+'-paced');page.locator('#irReplayRevision').fill('Generated diagnostic negative')
   for id,value in [('irReplayRomHash',h(rom)),('irReplayBaseHash',h(base)),('irReplayCaptureHash',h(payload))]:page.locator('#'+id).fill(value)
   page.locator('#irReplayRom').set_input_files(str(path))
   for id,name,content in [('irReplayBase','generated.chk',base),('irReplayTrace','generated.json',payload)]:page.locator('#'+id).set_input_files({'name':name,'mimeType':'application/octet-stream','buffer':content})
   page.locator('#irReplayAuthorized').check();page.locator('#irReplayRun').click();expect(page.locator('#irReplayStatus')).to_contain_text(expected,timeout=25000)
   r=json.loads(page.locator('#receipt').input_value());assert r['model']==model and not r['guestVerified'] and not r['unlocks'];expect(page.locator('#irReplayFrames')).to_be_hidden()
   assert page.evaluate('indexedDB.databases()')==before
 print(engine+' (cloud desktop): actual paced stock intake form rejects cross-family baseline and actual generated native TX absence for both models; no displaced output or normal DB writes.',flush=True);b.close()
