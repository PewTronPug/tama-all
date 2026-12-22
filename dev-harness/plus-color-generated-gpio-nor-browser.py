"""Actual Plus Color generated GPIO -> original native NOR, true cold reopen."""
import os,threading,tempfile
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated native Plus Color GPIO NOR</title>')}
for n in ('plus-color-generated-gpio-nor.mjs','plus-color-gpio-browser-runtime.mjs','native-byte-length.mjs','plus-color-gpio-native-disposable.wasm'):
 routes['/'+n]=('application/wasm' if n.endswith('.wasm') else 'text/javascript',(root/n).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,body=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
common="""const binary=new Uint8Array(await(await fetch('/plus-color-gpio-native-disposable.wasm')).arrayBuffer());
const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('generated-plus-color-gpio-nor-disposable-only-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('test-only');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
const write=async(k,v)=>new Promise((resolve,reject)=>{const t=db.transaction('test-only','readwrite');t.objectStore('test-only').put(v,k);t.oncomplete=resolve;t.onerror=t.onabort=()=>reject(t.error);});
const read=async k=>new Promise((resolve,reject)=>{const r=db.transaction('test-only').objectStore('test-only').get(k);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});"""
first="""async()=>{const {proveGeneratedPlusColorGpioNor:prove,generatedPlusColorGpioNorColdFixture:cold}=await import('/plus-color-generated-gpio-nor.mjs');"""+common+"""const out=[];try{const q=await cold({binary});await write('generated-only',{baseline:q.baseline,displaced:q.displaced});out.push(q.receipt);for(const fault of ['corrupt','body','cancel','truncated','unsampled','cancel-validated','cancel-program'])out.push(await prove({binary,fault}));return out;}finally{db.close();}}"""
second="""async()=>{const {verifyGeneratedPlusColorGpioNorCold:verify}=await import('/plus-color-generated-gpio-nor.mjs');"""+common+"""try{const saved=await read('generated-only'),r=await verify({binary,saved}),altered=saved.displaced.slice();altered[100]^=1;let refused=0;for(const bad of [{baseline:saved.baseline,displaced:altered},{baseline:saved.displaced,displaced:saved.baseline}]){try{await verify({binary,saved:bad});}catch(e){if(!/Exact generated cold checkpoints/.test(e.message))throw e;refused++;}}return {r,refused};}finally{db.close();}}"""
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 origin='http://127.0.0.1:'+str(server.server_port)
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  opts={'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}
  with tempfile.TemporaryDirectory(prefix='generated-plus-color-gpio-nor-') as folder:
   context=getattr(p,engine).launch_persistent_context(folder,**opts)
   try:
    page=context.pages[0] if context.pages else context.new_page();page.goto(origin);results=page.evaluate(first)
   finally:context.close()
   r=results[0];assert r['nativeProgrammedBytes']==16 and r['nativeReadbackBytes']==16 and r['nativeOverlayOffset']==0x3d0000 and r['nativeOverlayKind']=='live-overlay-not-committed' and r['nativeReadbackSha256']=='a9c109688028a36eaa33a21e7aa1537bcc5f221264b3d8f3de69640c12e26b56'
   assert r['terminalCycles']=='376423' and r['terminalPC']==4204 and r['halfwayCycles']=='376222' and r['busyBlocked']==12 and r['freshNativeExact'] and r['displacedRetained']
   for q,marker,expected in zip(results[1:3],(225,227),(1223,1095)):
    assert q['nativeValidationMarker']==marker and q['actualNativeChecksum']==1095 and q['receivedChecksum']==expected and q['nativeProgrammedBytes']==0 and q['norUnchanged'] and not q['acceptedDiagnostic']
   assert results[3]['quarantined'] and results[3]['partialObserved']==1 and results[4]['nativeBytesReceived']==14 and results[4]['norUnchanged'] and results[5]['quarantined']
   assert results[6]['nativeValidationMarker']==161 and results[6]['nativeProgrammedBytes']==0 and results[6]['norUnchanged']
   q=results[7];assert q['partialChangedBytes']==8 and q['partialCycles']=='376222' and q['busyBlocked']==6 and q['norUnchangedAfterRollback']
   assert all(q['stamp']=='SYNTHETIC TEST ONLY' and q['rollbackExact'] and not q['stockVerified'] and not q['unlocks'] for q in results)
   print(engine+' actual native Plus Color GPIO 256 edges -> CPU checksum/exact validation -> native NOR 16 bytes, eight separate positive/negative/cancel (8/8)',flush=True)
   context=getattr(p,engine).launch_persistent_context(folder,**opts)
   try:
    page=context.pages[0] if context.pages else context.new_page();page.goto(origin);reopened=page.evaluate(second)
   finally:context.close()
   r=reopened['r'];assert reopened['refused']==2 and r['coldBaseline'] and r['coldDisplaced'] and not r['unlocks']
   assert r['baselineSha256']=='47b16deee2ce720e30143790aaa1e112da9cfe7b514d2472ebb07394d0372561' and r['displacedSha256']=='90fe1a8541fa1924c14ab2287454d667feb1e7da154962185792235a541e167e'
   print(engine+' actual browser close/relaunch generated-only IndexedDB native baseline/displaced + swapped/corrupt rejection (1/1 + 2 rejects)',flush=True)
 server.shutdown()
