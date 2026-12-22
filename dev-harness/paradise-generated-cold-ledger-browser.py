"""Actual persistent desktop browser restart with fixed generated Paradise fixture.
No retail ROM/save/key, external peer, physical phone, or stock transfer."""
import json, os, tempfile, threading
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
candidate=Path(os.environ['PARADISE_FULL_CANDIDATE'])
routes={'/':('text/html',b'<!doctype html><title>Private generated Paradise cold fixture</title>'),
 '/candidate.js':('text/javascript',(candidate/'pocketpet_wasm.js').read_bytes()),
 '/candidate.wasm':('application/wasm',(candidate/'normalized.wasm').read_bytes())}
for n in ('paradise-generated-cold-ledger.mjs','paradise-full-generated-guest.mjs','paradise-link-room-full-runtime.mjs','paradise-link-quiet.mjs','native-byte-length.mjs'):
 routes['/'+n]=('text/javascript',(root/n).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  if self.path not in routes:self.send_error(404);return
  mime,body=routes[self.path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
setup="""async()=>{const {openGeneratedParadiseColdLedger,GENERATED_COLD_DB}=await import('/paradise-generated-cold-ledger.mjs');window.DB=GENERATED_COLD_DB;const [js,wasm]=await Promise.all(['/candidate.js','/candidate.wasm'].map(async u=>new Uint8Array(await(await fetch(u)).arrayBuffer())));window.ledger=await openGeneratedParadiseColdLedger({js,wasm});}"""
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  with tempfile.TemporaryDirectory(prefix='generated-paradise-cold-') as profile:
   kw={'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}
   def open_browser():
    ctx=getattr(p,engine).launch_persistent_context(profile,headless=True,**kw)
    page=ctx.pages[0];page.goto(origin);page.evaluate(setup);return ctx,page
   ctx,page=open_browser()
   assert page.evaluate('ledger.read()') is None
   assert page.evaluate("ledger.advance(0,'initialize')")==1
   base=page.evaluate('ledger.read()');assert base['phase']=='baseline' and base['revision']==1 and all(x['native']['receivedByte'] is None for x in base['current'])
   abort=page.evaluate("""async()=>{try{await ledger.advance(1,'exchange',true);}catch(e){return /abort/i.test(e.message)}return false;}""");assert abort
   assert page.evaluate('ledger.read()')==base
   # Closing with a write in flight must abort before wiping the fixture.
   assert page.evaluate("""async()=>{const pending=ledger.advance(1,'exchange');ledger.close();try{await Promise.race([pending,new Promise((_,fail)=>setTimeout(()=>fail(Error('close race timed out')),5000))])}catch(e){return /abort|closed/i.test(e.message)}return false;}""")
   page.evaluate(setup);assert page.evaluate('ledger.read()')==base
   peer=ctx.new_page();peer.goto(origin);peer.evaluate(setup)
   # Concurrent stale writers on same browser persistent profile. Exactly one commits.
   # Use two page contexts, dispatch asynchronous promises before collecting.
   for tab in (page,peer):tab.evaluate("()=>{window.result=ledger.advance(1,'exchange').then(x=>({ok:x}),e=>({error:e.message}));}")
   outcomes=[tab.evaluate('result') for tab in (page,peer)]
   assert sum(x.get('ok')==2 for x in outcomes)==1 and sum('Stale' in x.get('error','') for x in outcomes)==1,outcomes
   advanced=page.evaluate('ledger.read()');assert advanced['revision']==2 and advanced['phase']=='exchanged'
   assert [x['native']['receivedByte'] for x in advanced['current']]==[0x47,0x31]
   assert all(x['native']['cycles']=='192002' for x in advanced['current'])
   for tab in (page,peer):tab.evaluate('ledger.close()')
   ctx.close()
   ctx,page=open_browser()
   assert page.evaluate('ledger.read()')==advanced
   # Corrupt only the isolated fixture database directly; no native restore may use it.
   verdict=page.evaluate("""async()=>{const db=await new Promise((res,rej)=>{const r=indexedDB.open(DB,1);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});const run=async edit=>new Promise((res,rej)=>{const tx=db.transaction('fixture','readwrite'),store=tx.objectStore('fixture');let original;const request=store.get('pair');request.onsuccess=()=>{original=request.result;store.put(edit(structuredClone(original)),'pair');};tx.oncomplete=()=>res(original);tx.onabort=()=>rej(tx.error);});let out=[];for(const edit of [r=>{r.exchanged.reverse();return r},r=>{r.baseline[0][0]^=1;return r},r=>{r.revision=9;return r}]){const good=await run(edit);try{await ledger.read();out.push(false)}catch(e){out.push(/mismatch/.test(e.message))}await run(()=>good);}db.close();return out;}""")
   assert verdict==[True,True,True],verdict
   assert page.evaluate('ledger.read()')==advanced
   assert page.evaluate("""async()=>{try{await ledger.advance(2,'rollback',true)}catch(e){return /abort/i.test(e.message)}return false;}""")
   assert page.evaluate('ledger.read()')==advanced
   assert page.evaluate("ledger.advance(2,'rollback')")==3
   rolled=page.evaluate('ledger.read()');assert rolled['revision']==3 and rolled['current']==base['current'] and rolled['displaced']==advanced['current'],rolled
   page.evaluate('ledger.close()');ctx.close()
   ctx,page=open_browser();assert page.evaluate('ledger.read()')==rolled
   assert page.evaluate("""async()=>{try{await ledger.advance(2,'rollback')}catch(e){return /Stale/.test(e.message)}return false;}""")
   assert page.evaluate('ledger.read()')==rolled
   page.evaluate('ledger.close()');ctx.close()
   print(json.dumps({'engine':engine,'stamp':rolled['stamp'],'browserCloses':3,'exactColdExchanged':True,'exactColdRolledBaseline':True,'exactColdDisplaced':True,'corruptionRejected':verdict,'abortsUnchanged':3,'staleRejected':2,'nativeExchanged':advanced['current'],'stockVerified':False,'unlocks':False}),flush=True)
 server.shutdown()
