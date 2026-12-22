"""Real desktop browser native generated Paradise TCP Lab/Gift and true cold restore."""
import os,threading,tempfile
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
candidate=Path(os.environ['PARADISE_FULL_CANDIDATE'])
routes={'/':('text/html',b'<title>Generated native Paradise TCP diagnostics</title>'),
'/candidate.js':('text/javascript',(candidate/'pocketpet_wasm.js').read_bytes()),'/candidate.wasm':('application/wasm',(candidate/'normalized.wasm').read_bytes())}
for n in ('paradise-tcp-native.mjs','paradise-tcp-reference.mjs','paradise-link-room-full-runtime.mjs','paradise-link-quiet.mjs','native-byte-length.mjs','paradise-tcp-generated-cpu.bin','paradise-tcp-gift-generated-cpu.bin'):
 routes['/'+n]=('application/octet-stream' if n.endswith('.bin') else 'text/javascript',(root/n).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,body=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
BOOT="""async()=>{const m=await import('/paradise-tcp-native.mjs'),get=async u=>new Uint8Array(await(await fetch(u)).arrayBuffer()),[js,wasm,lab,gift]=await Promise.all(['/candidate.js','/candidate.wasm','/paradise-tcp-generated-cpu.bin','/paradise-tcp-gift-generated-cpu.bin'].map(get));return {js,wasm,lab,gift,m};}"""
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  opts={'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}
  url='http://127.0.0.1:'+str(server.server_port)
  browser=getattr(p,engine).launch(**opts)
  try:
   page=browser.new_page();page.goto(url)
   rs=page.evaluate("""async()=>{const {js,wasm,lab,gift,m}=await ("""+BOOT+""")(),out=[];
    for(const fault of ['none','crc-retry','sequence-retry','session-retry','cancel-partial','cancel-reviewed'])out.push(await m.proveGeneratedParadiseTcp({js,wasm,program:lab,fault}));
    for(const fault of ['none','session-retry','wrong-echo','cancel-before-b'])out.push(await m.proveGeneratedParadiseGiftTcp({js,wasm,program:gift,fault}));return out;}""")
   assert len(rs)==10 and all(r['rollbackExact'] and not r['stockVerified'] and not r['unlocks'] for r in rs)
   for r in rs[:4]:assert r['actualNativeSha256'] and r['actualNativeCrc16']==3189 and r['nativeProgrammedBytes']==36 and r['nativeReadbackSha256']=='17ecd9ded177883157661bedf68e4dfc94ec5967a0606a3c42320c0d6cd2dc2e'
   assert rs[0]['actualNativeUartBytes']==85 and rs[1]['nativeNak']==1 and rs[2]['nativeEnq']==1 and rs[3]['nativeNak']==1
   assert all(r['flashUnchanged'] for r in rs[4:])
   for r in rs[6:8]:assert r['actualNativeSha256BothDirections'] and r['actualNativeCrc16BothDirections'] and r['peerCapabilities']==2 and r['localCapabilities']==2 and r['peerItemDiagnostic']==123 and r['localItemDiagnostic']==456 and 'ECHO REP' in r['nativeOps']
   assert rs[6]['actualGuestRxBytes']==107 and rs[6]['actualGuestTxBytes']==92 and rs[7]['nativeNak']==1
   print(engine,'actual native generated TCP Lab/Gift SHA256, CRC16, native ACK/NAK/ENQ/echo, explicit B and exact rollback: 10/10',flush=True)
  finally:browser.close()
  with tempfile.TemporaryDirectory(prefix='paradise-generated-tcp-cold-') as directory:
   first=getattr(p,engine).launch_persistent_context(directory,**opts)
   try:
    page=first.new_page();page.goto(url)
    assert page.evaluate("""async()=>{const {js,wasm,lab,gift,m}=await ("""+BOOT+""")();const db=await new Promise((res,rej)=>{const q=indexedDB.open('generated-paradise-tcp-cold-v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('states');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});for(const [profile,program] of [['generated-lab-tcp',lab],['generated-gift-tcp',gift]]){const s=await m.generatedParadiseTcpColdFixture({js,wasm,program,profile});await new Promise((res,rej)=>{const t=db.transaction('states','readwrite');t.objectStore('states').add(s,profile);t.oncomplete=res;t.onabort=rej;});}db.close();return true;}""")
   finally:first.close()
   second=getattr(p,engine).launch_persistent_context(directory,**opts)
   try:
    page=second.new_page();page.goto(url)
    rs=page.evaluate("""async()=>{const {js,wasm,lab,gift,m}=await ("""+BOOT+""")();const db=await new Promise((res,rej)=>{const q=indexedDB.open('generated-paradise-tcp-cold-v1',1);q.onupgradeneeded=()=>rej(Error('cold DB missing'));q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});const read=profile=>new Promise((res,rej)=>{const q=db.transaction('states').objectStore('states').get(profile);q.onsuccess=()=>res(q.result);q.onerror=rej;});const out=[];for(const [profile,program,other] of [['generated-lab-tcp',lab,'generated-gift-tcp'],['generated-gift-tcp',gift,'generated-lab-tcp']]){const saved=await read(profile);out.push(await m.verifyGeneratedParadiseTcpCold({js,wasm,program,profile,saved}));let refused=false;try{await m.verifyGeneratedParadiseTcpCold({js,wasm,program,profile,saved:await read(other)});}catch{refused=true;}if(!refused)throw Error('Wrong flow checkpoint admitted');const dirty=structuredClone(saved);dirty.displaced[dirty.displaced.length-1]^=1;let bad=false;try{await m.verifyGeneratedParadiseTcpCold({js,wasm,program,profile,saved:dirty});}catch{bad=true;}if(!bad)throw Error('Corrupt cold state admitted');}db.close();return out;}""")
    assert len(rs)==2 and all(r['coldBaseline'] and r['coldDisplaced'] and not r['stockVerified'] and not r['unlocks'] for r in rs)
    print(engine,'generated Lab/Gift actual native persistent process cold baseline/displaced 2/2, cross-flow and corrupted state rejected 4/4',flush=True)
   finally:second.close()
 server.shutdown()
