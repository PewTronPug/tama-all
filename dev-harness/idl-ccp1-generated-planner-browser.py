"""Generated-only browser save-path laboratory. Actual shipped Color core; no
user library, stock firmware, game ticks, or transfer acceptance.
"""
import os,sys
from pathlib import Path
from threading import Thread
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];work=Path(sys.argv[1])
routes={
 '/':('text/html',b'<!doctype html><title>Synthetic-only iD L native save path</title>'),
 '/planner.mjs':('text/javascript',(root/'dev-harness/idl-ccp1-generated-planner.mjs').read_bytes()),
 '/baseline':('application/octet-stream',(work/'baseline.generated').read_bytes()),
 '/changed':('application/octet-stream',(work/'changed.generated').read_bytes()),
 '/record':('application/octet-stream',(work/'record').read_bytes()),
 '/ps-baseline':('application/octet-stream',(work/'ps-baseline.generated').read_bytes()),
 '/ps-record':('application/octet-stream',(work/'ps-record.generated').read_bytes()),
 '/core.wasm':('application/wasm',(root/'normal-color/color-core.wasm').read_bytes()),
}
class Handler(BaseHTTPRequestHandler):
 def log_message(self,*args): pass
 def do_GET(self):
  if self.path not in routes:self.send_error(404);return
  mime,data=routes[self.path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as s,sync_playwright() as p:
 Thread(target=s.serve_forever,daemon=True).start()
 if os.environ.get('WEBKIT_RUN'):
  browser=p.webkit.launch(executable_path=os.environ['WEBKIT_RUN']);platform='Linux WPE WebKit'
 else:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_RUN','/usr/bin/chromium'),args=['--no-sandbox']);platform='cloud Chromium'
 page=browser.new_page();page.goto(f'http://127.0.0.1:{s.server_port}/')
 result=page.evaluate("""async()=>{const {planGeneratedIdlCcp1}=await import('/planner.mjs'), read=async p=>new Uint8Array(await(await fetch(p)).arrayBuffer());
 const [baseline,changed,record,code,psBaseline,psRecord]=await Promise.all(['/baseline','/changed','/record','/core.wasm','/ps-baseline','/ps-record'].map(read));
 const hash=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b)),hex=b=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join('');
 if(hex(await hash(code))!=='bd99a799e84153f5589c63892b9657226664823e7ec6e4b32d697681ade31df8')throw Error('Unexpected shipped runtime');
 const rom=new Uint8Array(0x800000).fill(255);new DataView(rom.buffer).setUint32(0x400000,0x02000400,true);
 const planned=await planGeneratedIdlCcp1({baseline,rom,record});
 const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 if(!equal(planned,changed))throw Error('Native golden mismatch');
 const mod=await WebAssembly.compile(code),digest=await hash(rom);
 async function restoreCapture(bytes){
  const e=(await WebAssembly.instantiate(mod,{})).exports;e._initialize();
  let m=new Uint8Array(e.memory.buffer);m.set(rom,e.color_rom());m.set(digest,e.color_digest());
  if(!e.color_open(12,rom.length))throw Error('Native fixture open');
  m=new Uint8Array(e.memory.buffer);m.set(bytes,e.color_blob());
  if(!e.color_restore(bytes.length))throw Error('Native fixture restore');
  const n=e.color_save();if(e.color_cycles()!==0n||e.color_clock()!==1700000000)throw Error('Unexpected guest clock');
  const captured=new Uint8Array(e.memory.buffer).slice(e.color_blob(),e.color_blob()+n);
  if(!equal(captured,bytes))throw Error('Native recapture mismatch');
 }
 await restoreCapture(planned);await restoreCapture(baseline);
 const invalid=record.slice();invalid[7]^=1;let rejected=false;
 try{await planGeneratedIdlCcp1({baseline,rom,record:invalid});}catch(e){rejected=true;}
 if(!rejected)throw Error('Bad record admitted');
 for(const foreign of [{baseline:psBaseline,rom,record},{baseline,rom,record:psRecord}]){
  let denied=false;try{await planGeneratedIdlCcp1(foreign);}catch(e){denied=true;}
  if(!denied)throw Error('P’s fixture wrongly admitted');
 }
 return {stamp:'SYNTHETIC TEST ONLY',exactNativeGolden:true,exactFreshRollback:true,foreignPsRejected:true,stockVerified:false,unlocks:false,guestCycles:0};}""")
 assert result['stamp']=='SYNTHETIC TEST ONLY' and result['exactNativeGolden'] and result['exactFreshRollback'] and result['foreignPsRejected'] and not result['stockVerified'] and not result['unlocks']
 browser.close();print('PASS',platform,result)
