"""Original 4MiB iD actual native generated packet proof in desktop browsers."""
import os,threading
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated original iD native packets</title>')}
for n in ('id-stock-native.mjs','native-byte-length.mjs','id-stock-native.wasm'):
 routes['/'+n]=('application/wasm' if n.endswith('.wasm') else 'text/javascript',(root/n).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  if self.path not in routes:self.send_error(404);return
  mime,body=routes[self.path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=b.new_page();page.goto('http://127.0.0.1:'+str(server.server_port))
   results=page.evaluate("""async()=>{const {proveGeneratedOriginalIdPacket:prove}=await import('/id-stock-native.mjs');const bin=new Uint8Array(await(await fetch('/id-stock-native.wasm')).arrayBuffer()),out=[];for(const fault of ['none','cancel','corrupt'])out.push(await prove({binary:bin,fault}));return out;}""")
   good,canceled,bad=results
   assert good['profile']=='original-id-4MiB' and good['packetBytes']==24 and good['barriers']==98 and good['nativeBaselineCycles']==['1024','1024']
   assert all(c==[1]*24 for c in good['chunks']) and all(s==dict(offered=24,consumed=24,drained=24,waiting=0) for s in good['stats'])
   assert all(x['cycles']=='51200' and x['ramWitnessOffset']==2452 and x['nativePc']==12584590 for x in good['witnesses'])
   assert good['witnesses'][0]['received']==[(0xd2-i*31)&255 for i in range(24)] and good['witnesses'][1]['received']==[(0x19+i*53)&255 for i in range(24)]
   assert all(good[k] for k in ('freshExactNativeRestore','rollbackExact','displacedRetained','flashUnchanged'))
   assert canceled['quarantined'] and canceled['freshBaselineExact'] and canceled['cycles']==['3072','3072'] and bad['nativeRamMismatch']
   assert all(r['stamp']=='SYNTHETIC TEST ONLY' and not r['stockVerified'] and not r['unlocks'] for r in results)
   print(engine+' original 4MiB native iD 24-byte paired S1C33 UART, 98×512-cycle barriers, 1024→51200 CPU cycles, exact native state/NOR/LCD fresh rollback and retained displaced; cancellation and corruption rejected (3/3).',flush=True)
  finally:b.close()
 server.shutdown()
