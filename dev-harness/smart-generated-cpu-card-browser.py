"""Actual pinned original Smart u'nSP CPU native read-only generated card."""
import os,threading
from urllib.parse import urlsplit
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated Smart native CPU card</title>')}
for n in ('smart-generated-cpu-card.mjs','smart-stock-card-readonly.mjs','smart-card-browser-runtime.mjs','native-byte-length.mjs','smart-stock-card-readonly.wasm'):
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
   results=page.evaluate("""async()=>{const {proveGeneratedSmartCpuCard:prove}=await import('/smart-generated-cpu-card.mjs');const binary=new Uint8Array(await(await fetch('/smart-stock-card-readonly.wasm')).arrayBuffer()),out=[];for(const geometry of [0x20000,0x100000,0x200000])out.push(await prove({binary,geometry}));for(const fault of ['cancel','write'])out.push(await prove({binary,fault}));return out;}""")
   for r,geometry,cap in zip(results[:3],[0x20000,0x100000,0x200000],[17,20,21]):
    assert r['geometry']==geometry and r['reads']==16 and r['decoded']==[200,64,cap,0,167,204,241,22,59,96,133,170,127,164,201,238,19,56,93,130]
    assert r['baselineCycles']=='12023' and r['terminalCycles']=='36023' and all(r[k] for k in ('actualCpuCardRead','norUnchanged','exactFreshRestore','rollbackExact','displacedRetained','noRemount'))
   assert all(r['refused'] and r['baselineRollbackExact'] for r in results[3:])
   assert all(r['stamp']=='SYNTHETIC TEST ONLY' and not r['stockVerified'] and not r['unlocks'] for r in results)
   print(engine+" actual original Smart u'nSP CPU JEDEC/status/SPI 3-/4-byte addressed read, all 3 generated card capacities and 16 exact RAM read bytes, immutable NOR and native exact rollback; partial cancel/write-enable rejected (5/5).",flush=True)
  finally:b.close()
 server.shutdown()
