"""Actual separate native 4U/4U+ S1C33 CPU drives generated DEP phone state machine."""
import os,threading
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated native NFC DEP CPU</title>')}
for n in ('nfc-generated-dep-cpu.mjs','nfc-pane-dep-session.mjs','nfc-dep-phone.mjs','native-byte-length.mjs','fouru-dep-session-generated.wasm','fouruplus-dep-session-generated.wasm','fouru-pn512-paced-disposable.wasm','fouruplus-pn512-paced-disposable.wasm','nfc-dep-phone-generated.wasm'):
 routes['/'+n]=('application/wasm' if n.endswith('.wasm') else 'text/javascript',(root/n).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,body=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
transport=os.getenv('NFC_DEP_CPU_TRANSPORT','generated-mode5');paced=transport=='paced-mode6'
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=b.new_page();page.goto('http://127.0.0.1:'+str(server.server_port))
   results=page.evaluate("""async transport=>{const {proveGeneratedNfcDepCpu:prove}=await import('/nfc-generated-dep-cpu.mjs');const get=async u=>new Uint8Array(await(await fetch(u)).arrayBuffer()),phoneBinary=await get('/nfc-dep-phone-generated.wasm'),out=[];for(const model of ['fouru','fouruplus']){const hostBinary=await get('/'+model+(transport==='paced-mode6'?'-pn512-paced-disposable.wasm':'-dep-session-generated.wasm'));for(const fault of ['none','corrupt','cancel'])out.push(await prove({model,hostBinary,phoneBinary,fault,transport}));}return out;}""",transport)
   for off,fmt in ((0,'4UQ1'),(3,'CCP1')):
    for r,valid in zip(results[off:off+2],[True,False]):
     assert r['format']==fmt and r['protocolTurns']==9 and r['nativeRxBytes']==445 and r['nativeFull134ByteFrames']==2 and r['generatedContentBytes']==300 and r['acceptedDiagnostic']==valid
     assert r['nativeContentSha256']==('ac719499ce0478fd0b3c3ad1f9fc2603caa3bbbc654f80d432c212057bf1f832' if valid else '86baf5493dfca652df4909c944badfdf930f397f6cdf301b2ef15b1a9835fee5')
     assert r['nativeIrq']==[96]*9 and r['terminalCycles']=='617404' and r['terminalPC']==33558572 and r['maxDeliveryOvershoot']==0 and r['steps']==1028
     if paced:assert r['nativeCounters']=={'completedTurns':9,'receiveBytes':445}
     assert all(r[k] for k in ('actualGuestCpu','nativePhoneStateMachine','internalNorUnchanged','freshNativeExact','rollbackExact','displacedRetained'))
    r=results[off+2];assert r['format']==fmt and r['minimumNativeReads']==7 and r['minimumScheduledBytes']==71 and r['partialTurn']==6 and r['canceledCycles']=='217804' and r['refused'] and r['rollbackExact']
    if paced:assert r['nativeConsumedAtCancel']==129
   assert all(q['stamp']=='SYNTHETIC TEST ONLY' and not q['stockVerified'] and not q['unlocks'] for q in results)
   print(engine+' '+transport+' actual separate 4U/4U+ S1C33 CPU native nine-turn NFC-DEP session, 445 SRAM bytes, two 134-byte frames, 300 generated payload, native IRQ/CRC, exact rollback and corrupt/cancel (6/6).',flush=True)
  finally:b.close()
 server.shutdown()
