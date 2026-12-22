"""Actual local browser native Tama-Go disposable figure diagnostic with generated fixture."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 engine=os.getenv('TAMA_TEST_ENGINE','chromium');b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
 ctx=b.new_context(service_workers='block');page=ctx.new_page();page.route(origin+'/figure-diagnostic-probe',lambda r:r.fulfill(content_type='text/html',body='<html></html>'));page.goto(origin+'/figure-diagnostic-probe')
 result=page.evaluate("""async()=>{
  const {openTamaGoFigureDiagnostic:open}=await import('/dev-harness/t7-figure-diagnostic.mjs'),{openDisposableTamaGoFigure:boot}=await import('/dev-harness/t7-figure-browser-runtime.mjs');
  const binary=new Uint8Array(await(await fetch('/dev-harness/t7-figure-native-disposable.wasm')).arrayBuffer()),firmware=new Uint8Array(655360),media=Uint8Array.of(7,9),h=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
  new DataView(firmware.buffer).setUint16(0x3ffc,0x4000,true);const review={mode:'generated',model:'tamago',revision:'Generated only',figureType:1,firmwareSha256:await h(firmware),figureSha256:await h(media),captureSha256:'1'.repeat(64)};
  const native=await boot({binary,firmware,review,disposableConsent:true}),baseline=await native.capture();native.free();review.baselineSha256=await h(baseline);
  const capture=new TextEncoder().encode(JSON.stringify({schema:'tamago-figure-generated-v1',model:'tamago',revision:review.revision,figureType:review.figureType,figureSha256:review.figureSha256,firmwareSha256:review.firmwareSha256,baselineSha256:review.baselineSha256,reference:'Generated test only'}));review.captureSha256=await h(capture);
  const args={binary,firmware,media,baseline,capture,review,authorized:true},lab=await open(args);
  try{
   lab.observeBaseline('Generated only');await lab.insert();lab.observeInserted('Generated only');await lab.cold();lab.observeCold('Generated only');await lab.rollback();const r=lab.observeRollback('Generated only');if(r.stage!=='complete'||r.unlocks||r.guestVerified||await h(lab.displaced())!==review.baselineSha256)throw Error('Wrong figure diagnostic receipt');
  }finally{lab.close();}
  let refused=false;try{await open({...args,review:{...review,model:'friends'}});}catch(e){refused=/Friends/.test(e.message);}if(!refused)throw Error('Foreign model admitted');
  const abort=new AbortController(),g=await open({...args,signal:abort.signal});g.observeBaseline('Generated only');await g.insert();abort.abort();if(g.receipt.stage!=='discarded')throw Error('Cancel not discarded');return true;
 }""")
 assert result and page.evaluate('indexedDB.databases()')==[]
 print(engine+' (cloud desktop): actual private native Tama-Go generated slot insert/cold reattach/rollback, exact T7P1, Friends refusal and explicit cancel. No stock game or database writes.',flush=True);b.close()
