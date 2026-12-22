"""Actual local browser native PN512 host replay (not RF or stock)."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
directory=Path(os.environ['NFC_INTERACTIVE_WASM_DIR'])
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 engine=os.getenv('TAMA_TEST_ENGINE','chromium');b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
 ctx=b.new_context(service_workers='block');page=ctx.new_page();page.route(origin+'/host-trace-probe',lambda r:r.fulfill(content_type='text/html',body='<html></html>'))
 for model in ('fouru','fouruplus'):
  data=(directory/(model+'-interactive.wasm')).read_bytes()
  page.route(origin+'/'+model+'-generated-host.wasm',lambda r,_request=None,v=data:r.fulfill(content_type='application/wasm',body=v))
 page.goto(origin+'/host-trace-probe')
 result=page.evaluate("""async()=>{
 const m=await import('/dev-harness/nfc-host-trace-replay.mjs'),z='0'.repeat(64),enc=t=>new TextEncoder().encode(JSON.stringify(t)),out=[];
 for(const [model,format] of [['fouru','4UQ1'],['fouruplus','CCP1']]){
  const binary=new Uint8Array(await(await fetch('/'+model+'-generated-host.wasm')).arrayBuffer()),trace={schema:'tama-'+model+'-pn512-host-generated-v1',model,format,firmwareSha256:z,baselineSha256:z,steps:[
  {op:'guest-write',at:0,byte:48},{op:'guest-write',at:0,byte:49},{op:'guest-start',at:0},{op:'tick',at:0,amountCycles:2,after:2},
  {op:'tx',at:2,turn:1,bytes:[48,49]},{op:'rx',at:2,turn:1,bytes:[64]},{op:'guest-read',at:2,byte:64}]};
  const r=await m.generatedNfcHostTrace({binary,capture:enc(trace),model});if(r.cycles!=='2'||r.turns!==1||r.rx!==1||r.tx!==2||r.rfVerified||r.guestVerified||r.unlocks)throw Error('Wrong native receipt');
  trace.steps[5].turn=2;let refused=false;try{await m.generatedNfcHostTrace({binary,capture:enc(trace),model});}catch(e){refused=/reply turn/.test(e.message);}if(!refused)throw Error('wrong turn accepted');
  trace.steps[5].turn=1;trace.format=format==='CCP1'?'4UQ1':'CCP1';refused=false;try{await m.generatedNfcHostTrace({binary,capture:enc(trace),model});}catch(e){refused=/distinct/.test(e.message);}if(!refused)throw Error('cross-format accepted');out.push(r.format);
 }return out;
 }""")
 assert result==['4UQ1','CCP1'],result;assert page.evaluate('indexedDB.databases()')==[]
 print(engine+' (cloud desktop): exact separate 4U and 4U+ native generated PN512 host FIFO capture, turn/cycle integrity and cross-family refusal. No RF, stock, or IndexedDB writes.',flush=True);b.close()
