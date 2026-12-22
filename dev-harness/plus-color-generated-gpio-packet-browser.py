"""Actual native generated Plus Color GPIO receiver-only synthetic waveform."""
import os,threading
from urllib.parse import urlsplit
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated Plus Color native GPIO</title>')}
for n in ('plus-color-generated-gpio-packet.mjs','plus-color-gpio-browser-runtime.mjs','native-byte-length.mjs','plus-color-gpio-native-disposable.wasm'):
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
   ok,cancel,bad,missed=page.evaluate("""async()=>{const {proveGeneratedPlusColorGpioPacket:prove}=await import('/plus-color-generated-gpio-packet.mjs');const binary=new Uint8Array(await(await fetch('/plus-color-gpio-native-disposable.wasm')).arrayBuffer()),out=[];for(const fault of ['none','cancel','corrupt','unsampled'])out.push(await prove({binary,fault}));return out;}""")
   assert ok['decoded']==[0xa5,0x3c,0x81,0x6e] and ok['baselineCycles']=='400' and ok['terminalCycles']=='99200' and ok['nativePc']==12585102 and ok['baselinePc']==12583992
   assert ok['stats']==[dict(edges=32,slices=126,cycles='50800'),dict(edges=32,slices=121,cycles='99200')]
   assert all(ok[k] for k in ('freshExactNativeRestore','rollbackExact','displacedRetained'))
   assert cancel['partialObserved']==1 and cancel['quarantined'] and cancel['rollbackExact'] and bad['nativeRamMismatch'] and bad['rollbackExact'] and missed['quarantined'] and missed['rollbackExact']
   assert all(r['stamp']=='SYNTHETIC TEST ONLY' and not r['stockVerified'] and not r['unlocks'] for r in (ok,cancel,bad,missed))
   print(engine+' actual Plus Color native CPU reconstructs 4 synthetic pulse-width bytes (64 observed edges), exact native checkpoint/LCD rollback and retained displaced, corruption/partial cancel/unsampled edge quarantine (4/4), receiver only.',flush=True)
  finally:b.close()
 server.shutdown()
