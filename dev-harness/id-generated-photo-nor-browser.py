"""Actual 4MiB original iD S1C33 native UART photo NOR diagnostics."""
import os,threading
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated original iD photo NOR native UART</title>')}
for n in ('id-stock-native.mjs','native-byte-length.mjs','id-stock-native.wasm'):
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
   results=page.evaluate("""async()=>{const {proveGeneratedOriginalIdPhotoNor:prove}=await import('/id-stock-native.mjs');const binary=new Uint8Array(await(await fetch('/id-stock-native.wasm')).arrayBuffer()),out=[];for(const category of ['photo-dress','photo-background'])for(const fault of ['none','body','wrong-category','cancel-program','cancel-validated'])out.push(await prove({binary,category,fault}));return out;}""")
   for off,offset in ((0,0x3f0000),(5,0x3ee000)):
    r=results[off];assert r['nativeProgrammedBytes']==256 and r['nativeReadbackBytes']==256 and r['nativeFlashOffset']==offset and r['nativeReadbackSha256']==r['nativeRecordSha256'] and r['terminalCycles']=='470531' and r['terminalPC']==4180 and r['busyBlocked']==7 and r['freshNativeExact'] and r['displacedRetained']
    for q,marker in zip(results[off+1:off+3],[227,226]):
     assert q['nativeValidationMarker']==marker and q['nativeProgrammedBytes']==0 and q['flashUnchanged'] and not q['acceptedDiagnostic']
    q=results[off+3];assert q['partialChangedBytes']==25 and q['partialCycles']=='465189' and q['busyBlocked']==9 and q['flashUnchangedAfterRollback']
    q=results[off+4];assert q['nativeValidationMarker']==161 and q['nativeProgrammedBytes']==0 and q['flashUnchanged']
   assert all(q['stamp']=='SYNTHETIC TEST ONLY' and q['rollbackExact'] and not q['stockVerified'] and not q['unlocks'] for q in results)
   print(engine+' actual separate original 4MiB iD native photo UART -> exact CPU validation -> RAM NOR, 256 byte readback and corrupt/wrong/cancel rollback (10/10)',flush=True)
  finally:b.close()
 server.shutdown()
