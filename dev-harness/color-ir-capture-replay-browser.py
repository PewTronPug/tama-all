"""Run actual generated native trace replay in the local browser (not stock)."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
artifact=Path(os.environ['COLOR_IR_INTERACTIVE_WASM']).read_bytes()
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 engine=os.getenv('TAMA_TEST_ENGINE','chromium');b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
 ctx=b.new_context(service_workers='block');page=ctx.new_page()
 page.route(origin+'/trace-probe',lambda r:r.fulfill(content_type='text/html',body='<html></html>'))
 page.route(origin+'/generated-trace-fixture.wasm',lambda r:r.fulfill(content_type='application/wasm',body=artifact));page.goto(origin+'/trace-probe')
 out=page.evaluate("""async()=>{
 const m=await import('/dev-harness/color-ir-capture-replay.mjs'),b=new Uint8Array(await (await fetch('/generated-trace-fixture.wasm')).arrayBuffer()),enc=t=>new TextEncoder().encode(JSON.stringify(t)),z='0'.repeat(64),result=[];
 for(const model of ['ps','idl']){
  const t={schema:'tama-color-ir-generated-v1',model,firmwareSha256:z,baselineSha256:z,attach:model==='ps'?{modeFlag:256,contextPointer:0}:{modeFlag:0,contextPointer:256},steps:[
  {op:'guest-write',at:0,byte:65},{op:'tick',at:0,amountCycles:320,after:320},{op:'transmit',at:320,bytes:[65]},{op:'receive',at:320,bytes:[148]},{op:'tick',at:320,amountCycles:1,after:321},{op:'guest-read',at:321,byte:148}]};
  const r=await m.runGeneratedColorIrCapture({binary:b,capture:enc(t)});if(r.cycles!=='321'||r.rx!==1||r.tx!==1||r.guestVerified||r.unlocks)throw Error('bad receipt');
  t.steps[2].bytes=[66];let refused=false;try{await m.runGeneratedColorIrCapture({binary:b,capture:enc(t)});}catch(e){refused=/transmit differs/.test(e.message);}if(!refused)throw Error('incorrect transmit accepted');
  t.schema='tama-color-ir-stock-diagnostic-v1';refused=false;
  try{await m.inspectAuthorizedColorIrCapture({binary:b,firmware:new Uint8Array(8*1024*1024),baseline:Uint8Array.of(7),capture:enc(t),review:{model,revision:'generated',firmwareSha256:z,baselineSha256:z,captureSha256:z},authorized:true});}catch(e){refused=/Generated guest register controls/.test(e.message);}if(!refused)throw Error('generated guest controls admitted to stock path');
  result.push(r.model);
 }return result;
 }""")
 assert out==['ps','idl'],out;assert page.evaluate('indexedDB.databases()')==[]
 print(engine+' (cloud desktop): actual P’s/iD L generated native captured cycles and TX/RX, incorrect transmit refused, generated register controls denied in stock grammar; no IndexedDB writes, no stock receipt.',flush=True)
 b.close()
