"""Actual independent Party generated ARM CAP read/copy, not original Pix or QR."""
import os,threading
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated native Pix Party ARM camera</title>')}
for n in ('pix-party-tamacube-candidate.mjs','native-byte-length.mjs','pix-party-tamacube-cpu-generated.wasm'):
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
   results=page.evaluate("""async()=>{const {proveGeneratedPartyCpuCapture:prove}=await import('/pix-party-tamacube-candidate.mjs');const binary=new Uint8Array(await(await fetch('/pix-party-tamacube-cpu-generated.wasm')).arrayBuffer()),out=[];for(const caseId of ['normal','corrupt','null-sensor','cancel'])out.push(await prove({binary,caseId}));return out;}""")
   for r,witness in zip(results[:3],[256,255,1]):
    assert r['actualGuestCpuCopiedBytes']==256 and r['actualNativeCaptureLines']==8 and r['terminalCycles']=='2560000'
    assert r['nativeTerminalWitness']==[256,256] and r['originalWitness']==[witness,witness]
    assert all(r[k] for k in ('pendingCheckpointRejected','freshNativeStateExact','freshNativeLcdExact','rollbackExact','displacedRetained','fullFlashExact'))
    assert not r['originalPixDmaUsed'] and not r['cameraConsentRequested']
   assert results[3]['partialLines']==7 and results[3]['canceledCycles']=='1280000' and results[3]['pendingCheckpointRejected'] and results[3]['rollbackExact'] and results[3]['rollbackLcdExact']
   assert all(r['stamp']=='SYNTHETIC TEST ONLY' and not r['stockScanVerified'] and not r['opticalScanStateConfirmed'] and not r['unlocks'] for r in results)
   print(engine+' independent Party ARM generated CPU actual CAP 8 lines/256 YUYV bytes read/copied to disjoint guest RAM, canonical PXS1/full flash/LCD fresh rollback, corruption/null/cancel (4/4).',flush=True)
  finally:b.close()
 server.shutdown()
