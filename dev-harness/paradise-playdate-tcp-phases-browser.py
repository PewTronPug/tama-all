"""Real desktop browser native generated Paradise TCP playdate phase1 and true cold restore."""
import os,threading,tempfile
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
candidate=Path(os.environ['PARADISE_FULL_CANDIDATE'])
routes={'/':('text/html',b'<title>Generated native Paradise TCP diagnostics</title>'),
'/candidate.js':('text/javascript',(candidate/'pocketpet_wasm.js').read_bytes()),'/candidate.wasm':('application/wasm',(candidate/'normalized.wasm').read_bytes())}
for n in ('paradise-playdate-tcp-native.mjs','paradise-tcp-reference.mjs','paradise-link-room-full-runtime.mjs','paradise-link-quiet.mjs','native-byte-length.mjs','paradise-tcp-playdate-phases-generated-cpu.bin'):
 routes['/'+n]=('application/octet-stream' if n.endswith('.bin') else 'text/javascript',(root/n).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,body=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
BOOT="""async()=>{const m=await import('/paradise-playdate-tcp-native.mjs'),get=async u=>new Uint8Array(await(await fetch(u)).arrayBuffer()),[js,wasm,program]=await Promise.all(['/candidate.js','/candidate.wasm','/paradise-tcp-playdate-phases-generated-cpu.bin'].map(get));return {input:{js,wasm,program},m};}"""
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  opts={'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}
  url='http://127.0.0.1:'+str(server.server_port)
  browser=getattr(p,engine).launch(**opts)
  try:
   page=browser.new_page();page.goto(url)
   rs=page.evaluate("""async()=>{const {input,m}=await ("""+BOOT+""")(),out=[];for(const fault of ['none','decline','no-breed','wrong-sync','wrong-result','cancel-choice','ambiguous-choice','peer-decline'])out.push(await m.proveGeneratedParadisePlaydatePhases({...input,fault}));return out;}""")
   assert len(rs)==8 and all(r['rollbackExact'] and r['flashUnchanged'] and not r['stockVerified'] and not r['unlocks'] for r in rs)
   assert rs[0]['nativeUartBytes']==131922 and rs[0]['nativeTxBytes']==131867 and rs[0]['terminalCycles']=='342693770'
   assert rs[0]['nativeLaterPhases']=={'friendship':7,'result':4,'canBreed':True,'localChoice':True,'sync1':True,'sync2':True}
   assert rs[1]['nativeLaterPhases']=={'friendship':7,'result':0,'canBreed':True,'localChoice':False,'sync1':True,'sync2':False}
   assert rs[2]['nativeLaterPhases']=={'friendship':7,'result':0,'canBreed':False,'localChoice':None,'sync1':False,'sync2':False}
   assert all(r['nativeTxAcknowledgedChunks']==33 and r['label'] for r in rs[3:7])
   assert rs[7]['nativeLaterPhases']=={'friendship':7,'result':0,'canBreed':True,'localChoice':True,'sync1':True,'sync2':False}
   print(engine,'actual native generated playdate phases 1–4 friendship/result/BREED/SYNC, wrong command, cancellation, exact rollback 8/8',flush=True)
  finally:browser.close()
  with tempfile.TemporaryDirectory(prefix='paradise-generated-playdate-cold-') as directory:
   first=getattr(p,engine).launch_persistent_context(directory,**opts)
   try:
    page=first.new_page();page.goto(url)
    assert page.evaluate("""async()=>{const {input,m}=await ("""+BOOT+""")();const db=await new Promise((res,rej)=>{const q=indexedDB.open('generated-paradise-playdate-phases-cold-v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('states');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});const s=await m.generatedParadisePlaydatePhasesCold(input);await new Promise((res,rej)=>{const t=db.transaction('states','readwrite');t.objectStore('states').add(s,'phase1');t.oncomplete=res;t.onabort=rej;});db.close();return true;}""")
   finally:first.close()
   second=getattr(p,engine).launch_persistent_context(directory,**opts)
   try:
    page=second.new_page();page.goto(url)
    r=page.evaluate("""async()=>{const {input,m}=await ("""+BOOT+""")();const db=await new Promise((res,rej)=>{const q=indexedDB.open('generated-paradise-playdate-phases-cold-v1',1);q.onupgradeneeded=()=>rej(Error('cold DB missing'));q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});const saved=await new Promise((res,rej)=>{const q=db.transaction('states').objectStore('states').get('phase1');q.onsuccess=()=>res(q.result);q.onerror=rej;});db.close();const r=await m.verifyGeneratedParadisePlaydatePhasesCold(input,saved);
    const corrupt=structuredClone(saved);corrupt.displaced[corrupt.displaced.length-1]^=1;for(const bad of [corrupt,{baseline:saved.displaced,displaced:saved.baseline}]){let refused=false;try{await m.verifyGeneratedParadisePlaydatePhasesCold(input,bad);}catch{refused=true;}if(!refused)throw Error('Invalid cold state admitted');}return r;}""")
    assert r['coldVerified'] and r['rollbackExact'] and not r['unlocks']
    print(engine,'true persistent process cold baseline/displaced 1/1, corrupt/swapped rejection 2/2',flush=True)
   finally:second.close()
 server.shutdown()
