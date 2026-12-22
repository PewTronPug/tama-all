"""Fixed synthetic native slot reader using untouched shipped 4U/4U+ WASM."""
import os,pathlib,threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
names=['/dev-harness/nfc-generated-native-slot-read.mjs','/fouru-clock-core.mjs','/color-normal-runtime.mjs','/fouru-clock-local.wasm','/normal-color/fouruplus-core.wasm']
files={n:('application/wasm' if n.endswith('.wasm') else 'text/javascript',(root/n[1:]).read_bytes()) for n in names}
files['/']=('text/html',b'<title>Fixed generated native slot reader</title>')
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in files:self.send_error(404);return
  typ,data=files[path];self.send_response(200);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  browser=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=browser.new_page();page.goto('http://127.0.0.1:'+str(server.server_port))
   r=page.evaluate('''async()=>{
   const {proveGeneratedNfcNativeSlot:prove}=await import('/dev-harness/nfc-generated-native-slot-read.mjs');
   const get=async u=>new Uint8Array(await(await fetch(u)).arrayBuffer());const a=await get('/fouru-clock-local.wasm'),b=await get('/normal-color/fouruplus-core.wasm');
   const out=[];for(const [model,binary,foreign] of [['fouru',a,b],['fouruplus',b,a]]){
    out.push(await prove({model,binary}));let rejects=0;
    for(const request of [{model,binary:foreign},{model,binary,firmware:new Uint8Array(1)},{model,binary,record:new Uint8Array(1)}]){
     try{await prove(request);}catch{rejects++;}}
    if(rejects!==3)throw Error('wrong model/arbitrary fixture admitted');
   }return out;
   }''')
   for i,v in enumerate(r):
    assert v['model']==['fouru','fouruplus'][i] and v['format']==['4UQ1','CCP1'][i] and v['slotOffset']==[0x5b0000,0x5c0000][i] and v['actualCpuRead']==96 and v['cycles']==16200 and v['terminalPC']==33555030 and v['sectorCount']==1,v
    assert v['nativeRecordSha256']==['7d69c7eef0e50836f47abdaa117d2fb8da3e70447f3382a6b1ad446afdddfbd3','a2842c1492c55ab1d75b83852b72e4e21fb7eea10dd4c22457643af39ea8e78e'][i],v
    assert all(v[k] for k in ['nativePlanMatchesGolden','nativeBaselineRollback','displacedRetained','badCrcRejected','nativeWrongModelRejected','nativeWrongDigestRejected']) and not v['stockVerified'] and not v['unlocks'],v
   print(engine,'SYNTHETIC TEST ONLY',r,flush=True)
  finally:browser.close()
  # Actual browser process closure, disposable persistent profile, cold open.
  import tempfile
  options={'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}
  url='http://127.0.0.1:'+str(server.server_port)
  with tempfile.TemporaryDirectory(prefix='tama-generated-slot-') as directory:
   first=getattr(p,engine).launch_persistent_context(directory,**options)
   try:
    page=first.new_page();page.goto(url)
    written=page.evaluate('''async()=>{
      const {generatedNativeSlotColdFixture:make}=await import('/dev-harness/nfc-generated-native-slot-read.mjs');
      const db=await new Promise((res,rej)=>{let q=indexedDB.open('generated-slot-proof-v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('fixtures');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});
      for(const [model,url] of [['fouru','/fouru-clock-local.wasm'],['fouruplus','/normal-color/fouruplus-core.wasm']]){
       const {baseline,displaced}=await make({model,binary:new Uint8Array(await(await fetch(url)).arrayBuffer())});
       await new Promise((res,rej)=>{const t=db.transaction('fixtures','readwrite');t.objectStore('fixtures').put({baseline,displaced},model);t.oncomplete=res;t.onabort=()=>rej(t.error);});
      }db.close();return true;
    }''');assert written
   finally:first.close()
   second=getattr(p,engine).launch_persistent_context(directory,**options)
   try:
    page=second.new_page();page.goto(url)
    cold=page.evaluate('''async()=>{
      const {verifyGeneratedNativeSlotCold:verify}=await import('/dev-harness/nfc-generated-native-slot-read.mjs');
      const db=await new Promise((res,rej)=>{let q=indexedDB.open('generated-slot-proof-v1',1);q.onupgradeneeded=()=>rej(Error('cold fixture absent'));q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});
      const out=[];for(const [model,url] of [['fouru','/fouru-clock-local.wasm'],['fouruplus','/normal-color/fouruplus-core.wasm']]){
       const saved=await new Promise((res,rej)=>{const q=db.transaction('fixtures').objectStore('fixtures').get(model);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});
       const binary=new Uint8Array(await(await fetch(url)).arrayBuffer());out.push(await verify({model,binary,saved}));
       const damaged={baseline:saved.baseline.slice(),displaced:saved.displaced.slice()};damaged.displaced[damaged.displaced.length-1]^=1;let excluded=false;
       try{await verify({model,binary,saved:damaged});}catch{excluded=true;}if(!excluded)throw Error('altered generated saved state accepted');
      }db.close();return out;
    }''')
    assert len(cold)==2 and all(v['coldBaseline'] and v['coldDisplaced'] and not v['stockVerified'] and not v['unlocks'] for v in cold),cold
    print(engine,'cold persistent browser process 2/2',cold,flush=True)
   finally:second.close()
