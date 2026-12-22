"""Actual archived T18 ARM7 radio SPI execution in isolated browser WASM; no retail."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
import os,threading
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated Meets CPU app-radio SPI</title>')}
for name in ('meets-generated-cpu-radio.mjs','meets-generated-cpu-radio.wasm','native-byte-length.mjs'):
 routes['/'+name]=('application/wasm' if name.endswith('.wasm') else 'text/javascript',(root/name).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  if self.path not in routes:self.send_error(404);return
  mime,data=routes[self.path];self.send_response(200);self.send_header('Content-Type',mime);self.end_headers();self.wfile.write(data)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  browser=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=browser.new_page();page.goto('http://127.0.0.1:'+str(server.server_port))
   results=page.evaluate("""async()=>{const {proveGeneratedMeetsCpuRadio:prove}=await import('/meets-generated-cpu-radio.mjs'),binary=new Uint8Array(await(await fetch('/meets-generated-cpu-radio.wasm')).arrayBuffer()),out=[];for(const fault of ['none','corrupt','truncate','cancel'])out.push(await prove({binary,model:'on',fault}));for(const extra of [{model:'Wonder Garden v063'},{firmware:new Uint8Array(1)},{checkpoint:new Uint8Array(1)},{fault:'other'}]){try{await prove({binary,model:'on',...extra});throw Error('Unexpected accept')}catch(e){if(!/Fixed generated/.test(e.message))throw e;}}return out;}""")
   for r,tx,rx,cycle,raw in zip(results,(24,24,24,0),(24,24,12,0),(6880,6880,29672,0),(162,163,0,0)):
    assert r['baselineCycles']==416 and r['partialUploadCycles']==2440 and r['partialUploadBytes']==13
    assert r['nativePhoneCallbackBytes']==tx and r['nativePhoneCallbacks']==(1 if tx else 0) and r['nativeGuestPayloadBytes']==rx and r['terminalOrWaitCycles']==cycle and r['designatedNativeSramByte']==raw
    assert r['pendingIncomingBytes']==rx+rx//6 and r['capacityRefusal']==bool(rx) and r['rollbackExact'] and r['actualGuestCpu'] and r['nativeModeledAppRadioSpi'] and r['nativeToyUartBytes']==0
    assert r['diagnosticAccepted']==(r['fault']=='none') and r['freshDetachedNativeExact']==r['displacedRetained']==(rx==24)
    assert not r['activeRadioStateRestored'] and not r['stockVerified'] and not r['stationVerified'] and not r['unlocks'] and r['stamp']=='SYNTHETIC TEST ONLY'
   print(engine+' actual T18 ARM7 archived native app-radio SPI 24-byte outgoing callback, 24-byte SRAM inbound, detached reload/rollback and distinct corruption/truncation/cancel + invalid rejects (4/4 + 4 invalid)',flush=True)
  finally:browser.close()
 server.shutdown()
