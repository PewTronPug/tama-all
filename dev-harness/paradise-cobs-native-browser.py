"""Actual desktop Chromium and WebKit for generated-only native COBS."""
import os,tempfile,threading
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
candidate=Path(os.environ['PARADISE_FULL_CANDIDATE'])
routes={'/':('text/html',b'<title>Generated native COBS diagnostics</title>'),'/candidate.js':('text/javascript',(candidate/'pocketpet_wasm.js').read_bytes()),'/candidate.wasm':('application/wasm',(candidate/'normalized.wasm').read_bytes())}
for name in ['paradise-cobs-native.mjs','paradise-cobs-generated-cpu.bin','paradise-link-room-full-runtime.mjs','paradise-link-quiet.mjs','native-byte-length.mjs']:
 routes['/'+name]=('application/octet-stream' if name.endswith('.bin') else 'text/javascript',(root/name).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  if self.path not in routes:self.send_error(404);return
  mime,body=routes[self.path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
BOOT="""async()=>{const m=await import('/paradise-cobs-native.mjs'),get=async u=>new Uint8Array(await(await fetch(u)).arrayBuffer()),[js,wasm,program]=await Promise.all(['/candidate.js','/candidate.wasm','/paradise-cobs-generated-cpu.bin'].map(get));return {m,x:{js,wasm,program}};}"""
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  opts={'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}
  url='http://127.0.0.1:'+str(server.server_port);browser=getattr(p,engine).launch(**opts)
  try:
   page=browser.new_page();page.goto(url)
   rs=page.evaluate("""async()=>{const {m,x}=await ("""+BOOT+""")(),out=[];for(const fault of ['none','checksum','session','padding','malformed','oversize','wrong-body','cancel-partial','cancel-reviewed'])out.push(await m.proveGeneratedParadiseCobs({...x,fault}));return out;}""")
   assert len(rs)==9 and all(r['rollbackExact'] and not r['stockVerified'] and not r['unlocks'] for r in rs)
   assert all(r['actualNativePayloadBytes']==247 and r['actualNativeEcho'] and r['localBRequired'] and r['nativePayloadSha256']=='936c3b9bd7122ab3682e076a9bb296976a6f4bd2631b284d884db6f6395e466b' for r in rs[:7])
   assert rs[0]['actualRx']==273 and rs[0]['actualTx']==33
   print(engine,'actual native COBS diagnostics 9/9',flush=True)
  finally:browser.close()
  with tempfile.TemporaryDirectory(prefix='paradise-cobs-cold-') as directory:
   first=getattr(p,engine).launch_persistent_context(directory,**opts)
   try:
    page=first.new_page();page.goto(url)
    assert page.evaluate("""async()=>{const {m,x}=await ("""+BOOT+""")();const s=await m.generatedParadiseCobsColdFixture(x),db=await new Promise((res,rej)=>{const q=indexedDB.open('generated-cobs-v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('states');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});await new Promise((res,rej)=>{const t=db.transaction('states','readwrite');t.objectStore('states').add(s,'fixture');t.oncomplete=res;t.onabort=rej;});db.close();return true;}""")
   finally:first.close()
   second=getattr(p,engine).launch_persistent_context(directory,**opts)
   try:
    page=second.new_page();page.goto(url)
    r=page.evaluate("""async()=>{const {m,x}=await ("""+BOOT+""")();const db=await new Promise((res,rej)=>{const q=indexedDB.open('generated-cobs-v1',1);q.onupgradeneeded=()=>rej(Error('missing DB'));q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});const s=await new Promise((res,rej)=>{const q=db.transaction('states').objectStore('states').get('fixture');q.onsuccess=()=>res(q.result);q.onerror=rej;});const r=await m.verifyGeneratedParadiseCobsCold({...x,saved:s});const bad=structuredClone(s);bad.displaced[bad.displaced.length-1]^=1;for(const saved of [bad,{baseline:s.displaced,displaced:s.baseline}]){let refused=false;try{await m.verifyGeneratedParadiseCobsCold({...x,saved});}catch{refused=true;}if(!refused)throw Error('Bad checkpoint admitted');}db.close();return r;}""")
    assert r['coldBaseline'] and r['coldDisplaced'] and not r['stockVerified'] and not r['unlocks']
    print(engine,'native COBS persistent cold1/1 and corrupt/swap rejects2/2',flush=True)
   finally:second.close()
 server.shutdown()
