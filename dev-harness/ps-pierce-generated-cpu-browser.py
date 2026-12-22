"""Actual original P's generated native S1C33 removable SPI diagnostic."""
import os,threading
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated native Ps slot CPU</title>')}
for n in ('ps-pierce-generated-cpu.mjs','ps-pierce-stock-readonly.mjs','native-byte-length.mjs','ps-pierce-stock-readonly.wasm'):
 routes['/'+n]=('application/wasm' if n.endswith('.wasm') else 'text/javascript',(root/n).read_bytes())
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
   results=page.evaluate("""async()=>{const {proveGeneratedPsPierceCpu:prove}=await import('/ps-pierce-generated-cpu.mjs');const binary=new Uint8Array(await(await fetch('/ps-pierce-stock-readonly.wasm')).arrayBuffer()),out=[];for(const fault of ['none','cancel','write','bounds'])out.push(await prove({binary,fault}));return out;}""")
   r=results[0]
   assert r['dataReads']==48 and r['offered']==52 and r['consumed']==52 and r['mediaWrites']==0 and r['baselineCycles']=='368' and r['terminalCycles']=='37601' and r['idlePC']==33555526 and r['terminalPC']==33556358
   assert r['nativeReadback']==[18,52,18,28,235,16,53,90,127,164,201,238,32,69,106,143,180,217,254,35,174,211,248,29,66,103,140,177,234,15,52,89,126,163,200,237,111,148,185,222,3,40,77,114,151,188,225,6,43,80,117,154]
   assert all(r[k] for k in ('actualCpuCardRead','internalNorUnchanged','cardBytesUnchanged','mediaWipedAfterEject','exactFreshRestore','lcdExact','rollbackExact','displacedRetained'))
   for q,f in zip(results[1:],[23,27,27]):assert q['nativeFaultFlags']==f and q['refused'] and q['rollbackExact']
   assert all(q['stamp']=='SYNTHETIC TEST ONLY' and not q['stockVerified'] and not q['unlocks'] for q in results)
   print(engine+' actual P’s native S1C33 CPU SPI JEDEC/status +48 data bytes across 256B/4KiB boundaries and last capacity, exact CCP1/LCD rollback; native pending/WREN/out-of-range faults reject (4/4).',flush=True)
  finally:b.close()
 server.shutdown()
