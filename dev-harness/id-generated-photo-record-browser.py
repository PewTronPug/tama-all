"""Actual 4MiB original iD S1C33 native UART raw record diagnostics."""
import os,threading
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated original iD photo record native UART</title>')}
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
   results=page.evaluate("""async()=>{const {proveGeneratedOriginalIdPhotoRecord:prove}=await import('/id-stock-native.mjs');const binary=new Uint8Array(await(await fetch('/id-stock-native.wasm')).arrayBuffer()),out=[];for(const category of ['photo-dress','photo-background'])for(const fault of ['none','wrong-category','foreign-layout','bad-length','checksum','cancel','truncated'])out.push(await prove({binary,category,fault}));return out;}""")
   for off,flag,sum in ((0,1,19867),(7,2,20742)):
    r=results[off];assert r['actualNativeCpuChecksum']==r['receivedChecksum']==sum and r['nativeResult']==161 and r['receivedFlag']==flag and r['acceptedDiagnostic']
    assert r['nativePc']==12584326 and r['cycles']=='462848' and r['steps']==902 and r['stats']==dict(offered=256,consumed=256,drained=2,waiting=0)
    for q,marker in zip(results[off+1:off+5],[226,226,226,225]):
     assert q['nativeResult']==marker and not q['acceptedDiagnostic'] and q['nativeReceivedExact'] and q['rollbackExact']
     assert (q['actualNativeCpuChecksum']==q['receivedChecksum'])==(marker==226)
    assert results[off+5]['quarantined'] and results[off+5]['payloadBytesOffered']==129 and results[off+6]['electricalQuiet'] and results[off+6]['payloadBytesOffered']==128
    assert all(q['rollbackExact'] for q in results[off:off+7])
   assert all(q['stamp']=='SYNTHETIC TEST ONLY' and not q['stockVerified'] and not q['unlocks'] for q in results)
   print(engine+' actual original iD native CPU separate 256-byte outfit/backdrop raw record checksum/category result, wrong flag/layout/length/corrupt, cancel/truncated rollback (14/14).',flush=True)
  finally:b.close()
 server.shutdown()
