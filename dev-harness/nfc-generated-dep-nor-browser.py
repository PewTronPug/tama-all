"""Actual mode6 S1C33 NFC -> native RAM-executed NOR and true cold profile reopen."""
import os,threading,tempfile
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated native NFC DEP NOR CPU</title>')}
for n in ('nfc-generated-dep-nor.mjs','nfc-dep-phone.mjs','native-byte-length.mjs','fouru-pn512-paced-disposable.wasm','fouruplus-pn512-paced-disposable.wasm','nfc-dep-phone-generated.wasm'):
 routes['/'+n]=('application/wasm' if n.endswith('.wasm') else 'text/javascript',(root/n).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,body=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
common="""const get=async u=>new Uint8Array(await(await fetch(u)).arrayBuffer()),phoneBinary=await get('/nfc-dep-phone-generated.wasm'),models=['fouru','fouruplus'];
const input=async model=>({model,hostBinary:await get('/'+model+'-pn512-paced-disposable.wasm'),phoneBinary});
const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('generated-nfc-dep-nor-disposable-only-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('test-only');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
const write=async(k,v)=>new Promise((resolve,reject)=>{const t=db.transaction('test-only','readwrite');t.objectStore('test-only').put(v,k);t.oncomplete=resolve;t.onerror=t.onabort=()=>reject(t.error);});
const read=async k=>new Promise((resolve,reject)=>{const r=db.transaction('test-only').objectStore('test-only').get(k);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});"""
first="""async()=>{const {proveGeneratedNfcDepNor:prove,generatedNfcDepNorColdFixture:cold}=await import('/nfc-generated-dep-nor.mjs');"""+common+"""const out=[];try{for(const model of models){const a=await input(model),q=await cold(a);await write(model,{baseline:q.baseline,displaced:q.displaced});out.push(q.receipt);for(const fault of ['corrupt','cancel','cancel-validated','cancel-program'])out.push(await prove({...a,fault}));}return out;}finally{db.close();}}"""
second="""async()=>{const {verifyGeneratedNfcDepNorCold:verify}=await import('/nfc-generated-dep-nor.mjs');"""+common+"""const out=[];try{for(const model of models){const a=await input(model),saved=await read(model);out.push(await verify({...a,saved}));const changed=saved.displaced.slice();changed[100]^=1;let refused=false;try{await verify({...a,saved:{baseline:saved.baseline,displaced:changed}});}catch(e){if(!/Exact generated cold checkpoints/.test(e.message))throw e;refused=true;}if(!refused)throw Error('Corrupt cold snapshot accepted');}return out;}finally{db.close();}}"""
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 origin='http://127.0.0.1:'+str(server.server_port)
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  opts={'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}
  with tempfile.TemporaryDirectory(prefix='generated-dep-nor-browser-') as folder:
   context=getattr(p,engine).launch_persistent_context(folder,**opts)
   try:
    page=context.pages[0] if context.pages else context.new_page();page.goto(origin);results=page.evaluate(first)
   finally:context.close()
   for off,fmt,offset in ((0,'4UQ1',0x5b0000),(5,'CCP1',0x5c0000)):
    r=results[off];assert r['format']==fmt and r['nativeProgrammedBytes']==300 and r['nativeReadbackBytes']==300 and r['nativeOverlayOffset']==offset and r['nativeOverlayKind']=='live-overlay-not-committed'
    assert r['nativeCounters']=={'completedTurns':9,'receiveBytes':445} and r['nativeIrq']==[96]*9 and r['nativeValidationMarker']==161 and r['nativeValidationCycles']=='619804' and r['nativeValidationPC']==33558716 and r['terminalCycles']=='626409' and r['terminalPC']==4180 and r['busyBlocked']==6
    assert r['nativeReadbackSha256']=='ac719499ce0478fd0b3c3ad1f9fc2603caa3bbbc654f80d432c212057bf1f832' and r['freshNativeExact'] and r['rollbackExact'] and r['displacedRetained']
    r=results[off+1];assert r['nativeValidationMarker']==225 and r['nativeProgrammedBytes']==0 and r['norUnchanged'] and not r['acceptedDiagnostic']
    r=results[off+2];assert r['nativeConsumedAtCancel']==129 and r['canceledCycles']=='217804' and r['nativeProgrammingNotAdmitted'] and r['norUnchangedAfterRollback']
    r=results[off+3];assert r['nativeProgrammedBytes']==0 and r['nativeValidationMarker']==161 and r['norUnchanged'] and not r['acceptedDiagnostic']
    r=results[off+4];assert r['partialChangedOverlayBytes']==3 and r['partialCycles']=='619896' and r['busyBlocked']==2 and r['norUnchangedAfterRollback'] and not r['acceptedDiagnostic']
   assert all(q['stamp']=='SYNTHETIC TEST ONLY' and q['rollbackExact'] and not q['stockVerified'] and not q['unlocks'] for q in results)
   print(engine+' both actual native NFC-DEP -> CPU validation -> native NOR, 300 byte exact readback, separate corruption/cancel cases (10/10)',flush=True)
   context=getattr(p,engine).launch_persistent_context(folder,**opts)
   try:
    page=context.pages[0] if context.pages else context.new_page();page.goto(origin);reopened=page.evaluate(second)
   finally:context.close()
   assert len(reopened)==2 and all(x['coldBaseline'] and x['coldDisplaced'] and x['stamp']=='SYNTHETIC TEST ONLY' and not x['unlocks'] for x in reopened)
   print(engine+' actual browser close/relaunch persistent generated-only IndexedDB exact native baseline/displaced cold reload + corrupted rejection (2/2 '+str([(r['model'],r['baselineSha256'],r['displacedSha256']) for r in reopened])+')',flush=True)
 server.shutdown()
