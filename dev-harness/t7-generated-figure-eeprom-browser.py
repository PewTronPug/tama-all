"""Actual Tama-Go 6502 figure SPI -> I2C EEPROM, isolated cold browser proof."""
import os,threading,tempfile
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated Tama-Go figure EEPROM</title>')}
for n in ('t7-generated-figure-eeprom.mjs','native-byte-length.mjs','t7-figure-eeprom-generated.wasm'):
 routes['/'+n]=('application/wasm' if n.endswith('.wasm') else 'text/javascript',(root/n).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,body=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
common="""const binary=new Uint8Array(await(await fetch('/t7-figure-eeprom-generated.wasm')).arrayBuffer()),types=[1,2,3];
const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('generated-tamago-figure-eeprom-disposable-only-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('test-only');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
const write=async(k,v)=>new Promise((resolve,reject)=>{const t=db.transaction('test-only','readwrite');t.objectStore('test-only').put(v,k);t.oncomplete=resolve;t.onerror=t.onabort=()=>reject(t.error);});
const read=async k=>new Promise((resolve,reject)=>{const r=db.transaction('test-only').objectStore('test-only').get(k);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});"""
first="""async()=>{const {proveGeneratedTamaGoFigureEeprom:prove,generatedTamaGoFigureEepromColdFixture:cold}=await import('/t7-generated-figure-eeprom.mjs');"""+common+"""const out=[];try{for(const figureType of types){const q=await cold({binary,figureType});await write(figureType,{baseline:q.baseline,displaced:q.displaced});out.push(q.receipt);for(const fault of ['checksum','body','wrong-type','cancel-read','cancel-validated','cancel-halfway','cancel-busy'])out.push(await prove({binary,figureType,fault}));}return out;}finally{db.close();}}"""
second="""async()=>{const {verifyGeneratedTamaGoFigureEepromCold:verify}=await import('/t7-generated-figure-eeprom.mjs');"""+common+"""try{const results=[];let refused=0;for(const figureType of types){const saved=await read(figureType),r=await verify({binary,figureType,saved}),bad=saved.displaced.slice();bad[36+2+0x1f8]^=1;results.push(r);for(const s of [{baseline:saved.baseline,displaced:bad},{baseline:saved.displaced,displaced:saved.baseline}]){try{await verify({binary,figureType,saved:s});}catch(e){if(!/exact generated cold checkpoints/i.test(e.message))throw e;refused++;}}}try{await verify({binary,figureType:2,saved:await read(1)});}catch(e){if(!/exact generated cold checkpoints/i.test(e.message))throw e;refused++;}return {results,refused};}finally{db.close();}}"""
hashes=['c5a9bf27d2d622d90b96ad95ef6c86e7a18d4fe361761abb5df1389a9d86b22c','ede3452e0e9bc68ff2f445080d8bd3a2ea58c6f1c29f2dc2d523b68cd70cc11e','607187c83f6cd63f820cdbd40151c816cbdd3f95661f65dae41179b511ce4392']
cold_hashes=[('3da85e1d38473bfee6ab0dc76aa4a930653703af50e7130eb4f7e5b0e4890fb2','bbc5c90716f49f0222a797cbc6429c088409d99d1aa3fb0a2ca2ef3cb68071ba'),('07ca7e566ed6f66b211145a17ad0974c11e964b197ada15ad6ff1f10fea30550','198da293a4c5fe62343e889f844a5512938b9b52f328c8c8164a93808b1ff2e3'),('20eda578dcf8f4c499cce314b3a580aa27f6c96e1c1598f8d7ff472ce12568bc','f88c209d99edc89903a7463b946c1fee8a47ede897cb2e6a8c33ed5eb4c27e53')]
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  opts={'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}
  with tempfile.TemporaryDirectory(prefix='generated-tamago-figure-eeprom-') as folder:
   context=getattr(p,engine).launch_persistent_context(folder,**opts)
   try:
    page=context.pages[0] if context.pages else context.new_page();page.goto(origin);results=page.evaluate(first)
   finally:context.close()
   for idx in range(3):
    off=idx*8;typ=idx+1;q=results[off]
    assert q['nativeSlotSignal']==typ*32 and q['nativeFigureReadBytes']==16 and q['nativeSum']==q['receivedChecksum']==8+typ and q['nativeValidationMarker']==161
    assert q['nativeEepromProgrammedBytes']==16 and q['nativeEepromReadbackBytes']==16 and q['nativeEepromOffset']==0x1f8 and q['nativeEepromReadbackSha256']==hashes[idx] and q['nativeAckCount']==26 and q['persistedPageMask']==6 and q['nativeFirstDirtyPageMask']==2 and q['nativeSecondDirtyPageMask']==4 and q['nativeFlushQuietOnly']
    assert q['nativeTerminalPC']==50579 and q['freshNativeExact'] and q['displacedRetained'] and q['lcdExact']
    for q,marker,checksum in zip(results[off+1:off+3],(225,227),(8+typ,136+typ)):
     assert q['nativeValidationMarker']==marker and q['nativeSum']==136+typ and q['receivedChecksum']==checksum and q['nativeEepromProgrammedBytes']==0 and q['batteryUnchanged']
    q=results[off+3];assert q['nativeValidationMarker']==226 and q['nativeSlotSignal']==(typ%3+1)*32 and q['nativeFigureReadBytes']==0 and q['batteryUnchanged']
    assert results[off+4]['nativeSpiEjectRefused'] and results[off+4]['nativeProgrammingNotAdmitted']
    q=results[off+5];assert q['nativeValidationMarker']==161 and q['nativeEepromProgrammedBytes']==0 and q['batteryUnchanged']
    q=results[off+6];assert q['nativePartialBatteryBytes']==8 and q['persistedPageMask']==2 and q['nativeAckCount']==11 and q['batteryUnchangedAfterRollback']
    q=results[off+7];assert q['nativeEepromState']==4 and q['nativeDirtyPageMask']==2 and q['activeEepromCheckpointRefused'] and q['batteryUnchangedAfterRollback']
   assert all(q['stamp']=='SYNTHETIC TEST ONLY' and q['rollbackExact'] and not q['stockVerified'] and not q['unlocks'] for q in results)
   print(engine+' actual Tama-Go native figure type1/2/3 SPI -> native CPU validation -> native I2C EEPROM 16 bytes and readback, eight cases each (24/24)',flush=True)
   context=getattr(p,engine).launch_persistent_context(folder,**opts)
   try:
    page=context.pages[0] if context.pages else context.new_page();page.goto(origin);reopened=page.evaluate(second)
   finally:context.close()
   assert reopened['refused']==7 and len(reopened['results'])==3
   for i,q in enumerate(reopened['results']):
    assert q['coldBaseline'] and q['coldDisplaced'] and not q['unlocks'] and (q['baselineSha256'],q['displacedSha256'])==cold_hashes[i]
   print(engine+' actual browser close/relaunch generated-only IndexedDB exact native T7P1 battery/slice for types1/2/3 + corrupt/swapped/mixed-type refusals (3/3 +7 rejects)',flush=True)
 server.shutdown()
