"""Actual native u'nSP Smart CPU fixed generated mutable card, no stock media."""
import os,threading
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated native Smart mutable card CPU</title>')}
for n in ('smart-generated-mutable-cpu.mjs','smart-card-browser-runtime.mjs','native-byte-length.mjs','smart-card-native-cpu-mutable-generated.wasm'):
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
   results=page.evaluate("""async()=>{const {proveGeneratedSmartMutableCpu:prove}=await import('/smart-generated-mutable-cpu.mjs');const binary=new Uint8Array(await(await fetch('/smart-card-native-cpu-mutable-generated.wasm')).arrayBuffer()),out=[];for(const fault of ['none','cancel'])out.push(await prove({binary,fault}));return out;}""")
   r=results[0]
   assert r['nativeReadback']==[0,255,255,255,255,2,0,60,165,48,5,0,255,5,255] and r['reads']==11 and r['writes']==5 and r['baselineCycles']=='12023' and r['terminalCycles']=='36027'
   assert all(r[k] for k in ('actualCpuProgramErase','noWelIgnored','programBitsOnlyClear','eraseSectorExact','adjacentSectorUnchanged','mediaWipedAfterEject','freshMediaIsolated','internalNorUnchanged','exactFreshRestore','rollbackExact','displacedRetained'))
   assert not r['lcdCompared'] and results[1]['refused'] and results[1]['rollbackExact']
   assert all(q['stamp']=='SYNTHETIC TEST ONLY' and not q['stockVerified'] and not q['unlocks'] for q in results)
   print(engine+' actual Smart u’nSP CPU generated mutable SPI program/erase, WEL, exact 16MiB internal NOR/RTC rollback, native selected/FIFO cancel (2/2).',flush=True)
  finally:b.close()
 server.shutdown()
