"""Full generated Paradise actual native UART pair and flash DMA recipient."""
import os,threading
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
candidate=Path(os.environ['PARADISE_FULL_CANDIDATE'])
routes={'/':('text/html',b'<title>Generated Paradise UART flash recipient</title>'),
 '/candidate.js':('text/javascript',(candidate/'pocketpet_wasm.js').read_bytes()),
 '/candidate.wasm':('application/wasm',(candidate/'normalized.wasm').read_bytes())}
for n in ('paradise-generated-uart-flash.mjs','paradise-link-room-full-runtime.mjs','paradise-link-quiet.mjs','native-byte-length.mjs'):
 routes['/'+n]=('text/javascript',(root/n).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,body=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=b.new_page();page.goto('http://127.0.0.1:'+str(server.server_port))
   results=page.evaluate("""async()=>{const {proveGeneratedParadiseUartFlash:prove}=await import('/paradise-generated-uart-flash.mjs');const [js,wasm]=await Promise.all(['/candidate.js','/candidate.wasm'].map(async u=>new Uint8Array(await(await fetch(u)).arrayBuffer()))),out=[];for(const fault of ['none','checksum','cancel','truncate'])out.push(await prove({js,wasm,fault}));return out;}""")
   for r,valid in zip(results[:2],[True,False]):
    assert r['actualNativeUartBytes']==36 and r['nativeAck']==[6,6,161 if valid else 225] and r['recipientFlashBytes']==(36 if valid else 0) and r['recipientFlashPages']==(2 if valid else 0)
    assert r['receiverChecksum']==(4643 if valid else 4644) and r['transmittedChecksum']==4643 and r['acceptedDiagnostic']==valid
    assert r['nativeCycles']==['105605','105631'] and r['steps']==22 and r['maxNativeCycleSkew']==26 and r['freshNativeExact'] and r['rollbackExact'] and r['displacedRetained']
    assert r['quiet']['queuesEmpty'] and r['quiet']['deliveredBytesConsumed'] and r['quiet']['sessionEpochUnchanged']
   assert all(q['refused'] and q['rollbackExact'] and q['flashUnchanged'] for q in results[2:])
   assert all(q['stamp']=='SYNTHETIC TEST ONLY' and not q['stockVerified'] and not q['unlocks'] for q in results)
   print(engine+' actual generated Paradise two native Cortex-M UART peers, CPU checksum, 36-byte recipient flash DMA across 2 pages and readback, exact fresh rollback, corrupt/cancel/truncate reject (4/4).',flush=True)
  finally:b.close()
 server.shutdown()
