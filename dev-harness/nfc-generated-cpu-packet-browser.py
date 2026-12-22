"""Actual pinned separate 4U/4U+ native CPU PN512 modeled receive fixture."""
import os,threading
from urllib.parse import urlsplit
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated native PN512 CPU receiver</title>')}
for n in ('nfc-generated-cpu-packet.mjs','nfc-pane-paced-stock.mjs','native-byte-length.mjs','fouru-pn512-paced-disposable.wasm','fouruplus-pn512-paced-disposable.wasm'):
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
   results=page.evaluate("""async()=>{const {proveGeneratedNfcCpuPacket:prove}=await import('/nfc-generated-cpu-packet.mjs'),out=[];for(const model of ['fouru','fouruplus']){const binary=new Uint8Array(await(await fetch('/'+model+'-pn512-paced-disposable.wasm')).arrayBuffer());for(const fault of ['none','cancel','corrupt'])out.push(await prove({binary,model,fault}));}return out;}""")
   for model,off,fmt,ram in [('fouru',0,'4UQ1',8620),('fouruplus',3,'CCP1',8648)]:
    ok,cancel,bad=results[off:off+3]
    assert ok['model']==model and ok['format']==fmt and ok['ramWitnessOffset']==ram and ok['baselineCycles']=='600' and ok['terminalCycles']=='44401' and ok['nativePc']==33556602 and ok['steps']==73
    assert ok['requests']==[[49,82,167,0],[130,68,254,101]] and ok['received']==[22,53,152,34,1,97,144,253,69,195,115,132,225,100,209,140,242,14,87,154,104,123,192,23,105,47,59,194]
    assert ok['rxIrqWitness']==[96,96] and ok['consumption']==dict(completedTurns=2,receiveBytes=28)
    assert all(ok[k] for k in ('freshNativeExact','rollbackExact','displacedRetained')) and cancel['partialConsumed']==1 and cancel['quarantined'] and cancel['rollbackExact'] and bad['nativeRamMismatch'] and bad['rollbackExact']
    assert all(r['stamp']=='SYNTHETIC TEST ONLY' and not r['stockVerified'] and not r['unlocks'] for r in (ok,cancel,bad))
   print(engine+' actual distinct 4UQ1/CCP1 native S1C33 CPU PN512 register TX, two paced 12+CRC-byte responses, native IRQ and SRAM witness; exact fresh rollback and cancel/corrupt rejection (6/6 generated-only cases).',flush=True)
  finally:b.close()
 server.shutdown()
