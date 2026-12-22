"""Actual native Tama-Go generated 6502 figure ID/read/eject in desktop browsers."""
import os,threading
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated native Tama-Go figure</title>')}
for n in ('t7-figure-generated-cpu.mjs','t7-figure-browser-runtime.mjs','native-byte-length.mjs','t7-figure-native-disposable.wasm'):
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
   results=page.evaluate("""async()=>{const {proveGeneratedTamaGoCpuFigure:prove}=await import('/t7-figure-generated-cpu.mjs');const binary=new Uint8Array(await(await fetch('/t7-figure-native-disposable.wasm')).arrayBuffer()),out=[];for(const figureType of [1,2,3])out.push(await prove({binary,figureType}));out.push(await prove({binary,fault:'cancel'}));return out;}""")
   for r,i in zip(results[:3],[1,2,3]):
    assert r['figureType']==i and r['nativeBaselinePc']==49178 and r['nativeTerminalPc']==49537 and r['readBytes']==24
    assert r['nativeReadback']==[i<<5,0,4,127,156,185,214,243,16,45,74,35,64,93,122,151,180,209,238,11,40,69,98,127,156,185,214,i<<5] and all(r[k] for k in ('exactFreshRestore','rollbackExact','displacedRetained','batteryUnchanged','lcdExact'))
   assert results[3]['refused'] and results[3]['rollbackExact']
   assert all(r['stamp']=='SYNTHETIC TEST ONLY' and not r['stockVerified'] and not r['unlocks'] for r in results)
   print(engine+' actual Tama-Go 6502 native figure port ID/power and SPI 24 ROM bytes across 4KiB boundary, all3 generated types, actual exact T7P1/LCD restore rollback; pending native SPI/power cancel rejects (4/4).',flush=True)
  finally:b.close()
 server.shutdown()
