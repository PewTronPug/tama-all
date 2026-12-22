"""Actual native P's CPU, fixed synthetic mutable card, no stock media."""
import os,threading
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated native Ps mutable slot CPU</title>')}
for n in ('ps-pierce-generated-cpu-mutable.mjs','native-byte-length.mjs','ps-pierce-native-cpu-mutable-generated.wasm'):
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
   results=page.evaluate("""async()=>{const {proveGeneratedPsMutableCpu:prove}=await import('/ps-pierce-generated-cpu-mutable.mjs');const binary=new Uint8Array(await(await fetch('/ps-pierce-native-cpu-mutable-generated.wasm')).arrayBuffer()),out=[];for(const fault of ['none','cancel','no-wel'])out.push(await prove({binary,fault}));return out;}""")
   r=results[0]
   assert r['nativeReadback']==[0,173,82,81,2,1,1,0,0,2,81,1,0,0,1,1,0,255,255,67] and r['baselineCycles']=='368' and r['terminalCycles']=='10690' and r['terminalPC']==33556794
   assert all(r[k] for k in ('actualCpuProgramErase','pageWrapExact','programBitsOnlyClear','eraseSectorExact','adjacentSectorUnchanged','volatileSameInstanceReseat','freshMediaIsolated','internalNorUnchanged','exactFreshRestore','lcdExact','rollbackExact','displacedRetained'))
   assert all(q['refused'] and q['rollbackExact'] for q in results[1:])
   assert all(q['stamp']=='SYNTHETIC TEST ONLY' and not q['stockVerified'] and not q['unlocks'] for q in results)
   print(engine+' actual P’s generated CPU standard page program/erase, WEL/WIP/edge readback, volatile media isolate, exact native CCP1/LCD rollback, cancel/no-WEL reject (3/3).',flush=True)
  finally:b.close()
 server.shutdown()
