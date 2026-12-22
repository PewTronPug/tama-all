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
for n in ('paradise-playdate-tcp-native.mjs','paradise-tcp-reference.mjs','paradise-link-room-full-runtime.mjs','paradise-link-quiet.mjs','native-byte-length.mjs','paradise-tcp-playdate-reciprocal-generated-cpu.bin'):
 routes['/'+n]=('application/octet-stream' if n.endswith('.bin') else 'text/javascript',(root/n).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,body=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
BOOT="""async()=>{const m=await import('/paradise-playdate-tcp-native.mjs'),get=async u=>new Uint8Array(await(await fetch(u)).arrayBuffer()),[js,wasm,program]=await Promise.all(['/candidate.js','/candidate.wasm','/paradise-tcp-playdate-reciprocal-generated-cpu.bin'].map(get));return {input:{js,wasm,program},m};}"""
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  opts={'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}
  url='http://127.0.0.1:'+str(server.server_port)
  browser=getattr(p,engine).launch(**opts)
  try:
   page=browser.new_page();page.goto(url)
   rs=page.evaluate("""async()=>{const {input,m}=await ("""+BOOT+""")(),out=[];for(const fault of ['none','tx-retry','cancel-transmit','cancel-reviewed'])out.push(await m.proveGeneratedParadisePlaydateReciprocal({...input,fault}));return out;}""")
   assert len(rs)==4 and all(r['rollbackExact'] and r['flashUnchanged'] and not r['stockVerified'] and not r['unlocks'] for r in rs)
   assert rs[0]['nativeUartBytes']==131827 and rs[0]['nativeTxBytes']==131812 and rs[0]['terminalCycles']=='343091222'
   assert all(r['validBytes']==131092 and r['txPayloadBytes']==131092 and r['txFold']==1008987076 and r['explicitNativeB'] for r in rs[:2])
   assert rs[1]['nativeTxRetry']==1
   assert [r['validChunks'] for r in rs[2:]]==[33,33]
   print(engine,'actual native generated reciprocal TCP phase1 262184 total payload bytes native TX retry and exact rollback: 4/4',flush=True)
  finally:browser.close()
  with tempfile.TemporaryDirectory(prefix='paradise-generated-playdate-cold-') as directory:
   first=getattr(p,engine).launch_persistent_context(directory,**opts)
   try:
    page=first.new_page();page.goto(url)
    assert page.evaluate("""async()=>{const {input,m}=await ("""+BOOT+""")();const db=await new Promise((res,rej)=>{const q=indexedDB.open('generated-paradise-playdate-reciprocal-cold-v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('states');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});const s=await m.generatedParadisePlaydateReciprocalCold(input);await new Promise((res,rej)=>{const t=db.transaction('states','readwrite');t.objectStore('states').add(s,'phase1');t.oncomplete=res;t.onabort=rej;});db.close();return true;}""")
   finally:first.close()
   second=getattr(p,engine).launch_persistent_context(directory,**opts)
   try:
    page=second.new_page();page.goto(url)
    r=page.evaluate("""async()=>{const {input,m}=await ("""+BOOT+""")();const db=await new Promise((res,rej)=>{const q=indexedDB.open('generated-paradise-playdate-reciprocal-cold-v1',1);q.onupgradeneeded=()=>rej(Error('cold DB missing'));q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});const saved=await new Promise((res,rej)=>{const q=db.transaction('states').objectStore('states').get('phase1');q.onsuccess=()=>res(q.result);q.onerror=rej;});db.close();const r=await m.verifyGeneratedParadisePlaydateReciprocalCold(input,saved);
    const corrupt=structuredClone(saved);corrupt.displaced[corrupt.displaced.length-1]^=1;for(const bad of [corrupt,{baseline:saved.displaced,displaced:saved.baseline}]){let refused=false;try{await m.verifyGeneratedParadisePlaydateReciprocalCold(input,bad);}catch{refused=true;}if(!refused)throw Error('Invalid cold state admitted');}return r;}""")
    assert r['coldVerified'] and r['rollbackExact'] and not r['unlocks']
    print(engine,'true persistent process cold baseline/displaced 1/1, corrupt/swapped rejection 2/2',flush=True)
   finally:second.close()
 server.shutdown()
