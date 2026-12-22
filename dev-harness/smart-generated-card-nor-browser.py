"""Actual Smart card SPI -> native internal NOR, isolated process-cold proof."""
import os,threading,tempfile
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated Smart native card NOR</title>')}
for n in ('smart-generated-card-nor.mjs','smart-card-browser-runtime.mjs','native-byte-length.mjs','smart-card-native-nor-generated.wasm'):
 routes['/'+n]=('application/wasm' if n.endswith('.wasm') else 'text/javascript',(root/n).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,body=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
common="""const binary=new Uint8Array(await(await fetch('/smart-card-native-nor-generated.wasm')).arrayBuffer());
const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('generated-smart-card-nor-disposable-only-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('test-only');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
const write=async(k,v)=>new Promise((resolve,reject)=>{const t=db.transaction('test-only','readwrite');t.objectStore('test-only').put(v,k);t.oncomplete=resolve;t.onerror=t.onabort=()=>reject(t.error);});
const read=async k=>new Promise((resolve,reject)=>{const r=db.transaction('test-only').objectStore('test-only').get(k);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});"""
first="""async()=>{const {proveGeneratedSmartCardNor:prove,generatedSmartCardNorColdFixture:cold}=await import('/smart-generated-card-nor.mjs');"""+common+"""const out=[];try{const q=await cold({binary});await write('generated-only',{baselineRtc:q.baselineRtc,baselineNor:q.baselineNor,displacedRtc:q.displacedRtc,displacedNor:q.displacedNor});out.push(q.receipt);for(const fault of ['checksum','body','cancel-read','forbidden-card-write','cancel-validated','cancel-halfway','cancel-busy','second-read-mismatch'])out.push(await prove({binary,fault}));return out;}finally{db.close();}}"""
second="""async()=>{const {verifyGeneratedSmartCardNorCold:verify}=await import('/smart-generated-card-nor.mjs');"""+common+"""try{const saved=await read('generated-only'),r=await verify({binary,saved}),bad=saved.displacedNor.slice();bad[0x6000]^=1;let refused=0;for(const s of [{...saved,displacedNor:bad},{...saved,baselineRtc:saved.displacedRtc}]){try{await verify({binary,saved:s});}catch(e){if(!/exact generated cold checkpoints/i.test(e.message))throw e;refused++;}}return {r,refused};}finally{db.close();}}"""
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 origin='http://127.0.0.1:'+str(server.server_port)
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  opts={'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}
  with tempfile.TemporaryDirectory(prefix='generated-smart-card-nor-') as folder:
   context=getattr(p,engine).launch_persistent_context(folder,**opts)
   try:
    page=context.pages[0] if context.pages else context.new_page();page.goto(origin);results=page.evaluate(first)
   finally:context.close()
   r=results[0];assert r['nativeCardReads']==32 and r['nativeCardWrites']==0 and r['nativeChecksum']==r['nativeReceivedChecksum']==1243 and r['nativeMarker']==161 and r['cardUnmountedBeforeNor']
   assert r['nativeNorProgrammedBytes']==16 and r['nativeNorReadbackBytes']==16 and r['nativeNorScratchOffset']==0x6000 and r['nativeNorRevisionDelta']==16 and r['nativeReadbackSha256']=='98830183bcd52792de7892b8fefa32fc2495373f296e1181244dfcc4a374f975'
   assert r['halfwayCycles']=='60005' and r['terminalCycles']=='84008' and r['freshNativeExact'] and r['displacedRetained'] and not r['lcdCompared']
   for q,marker,expected in zip(results[1:3],(225,227),(1243,1371)):
    assert q['nativeMarker']==marker and q['nativeChecksum']==1371 and q['nativeReceivedChecksum']==expected and q['nativeNorProgrammedBytes']==0 and q['norUnchanged'] and not q['acceptedDiagnostic']
   assert results[3]['quarantined'] and results[4]['quarantined'] and results[4]['nativeCardWrites']==0
   assert results[5]['nativeMarker']==161 and results[5]['nativeNorProgrammedBytes']==0 and results[5]['norUnchanged']
   q=results[6];assert q['partialChangedBytes']==8 and q['partialCycles']=='60005' and q['internalNorUnchangedAfterRollback']
   q=results[7];assert q['nativeNorRevisionDelta']==8 and q['partialCycles']=='48076' and q['activeNorCheckpointRefused'] and q['norUnchangedAfterRollback']
   q=results[8];assert q['nativeMarker']==227 and q['nativeChecksum']==q['nativeReceivedChecksum']==1243 and not q['nativeBothReadsMatch'] and q['nativeNorProgrammedBytes']==0 and q['norUnchanged']
   assert all(q['stamp']=='SYNTHETIC TEST ONLY' and q['rollbackExact'] and not q['stockVerified'] and not q['unlocks'] for q in results)
   print(engine+' actual Smart native SPI two card reads -> native validation/eject -> internal NOR 16 bytes, nine positive or negative/cancel (9/9)',flush=True)
   context=getattr(p,engine).launch_persistent_context(folder,**opts)
   try:
    page=context.pages[0] if context.pages else context.new_page();page.goto(origin);reopened=page.evaluate(second)
   finally:context.close()
   q=reopened['r'];assert reopened['refused']==2 and q['coldBaseline'] and q['coldDisplaced'] and not q['unlocks']
   assert q['baselineRtcSha256']=='523f6b733277935e6ed8101d6dbd8f5018baeaf1139b58a313320ae52e6a5a01' and q['baselineNorSha256']=='6e111211c896c161881ee0b31749a5ad4032f8aa048477df5f844176e804248c'
   assert q['displacedRtcSha256']=='63bc26052bdf8960c6521d4cb34fa8b61180a94102f8b806d0e55fc6ac941b0b' and q['displacedNorSha256']=='be8528ec1be4368fdfa8997659e3281bfec0da73e61b97201ad548dde01c4eae'
   print(engine+' actual browser close/relaunch generated-only IndexedDB paired RTC/16MiB NOR baseline/displaced + corrupted/swapped refusals (1/1 + 2 rejects)',flush=True)
 server.shutdown()
