"""Actual independent native My Lab source and full Paradise candidate CPU."""
import os,threading
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
candidate=Path(os.environ['PARADISE_FULL_CANDIDATE'])
routes={'/':('text/html',b'<title>Generated native My Lab Paradise link</title>'),
 '/candidate.js':('text/javascript',(candidate/'pocketpet_wasm.js').read_bytes()),
 '/candidate.wasm':('application/wasm',(candidate/'normalized.wasm').read_bytes()),
 '/lab.wasm':('application/wasm',(root/'mylab-native-generated-cpu.wasm').read_bytes())}
for n in ('mylab-native-generated-cpu.mjs','paradise-link-room-full-runtime.mjs','paradise-link-quiet.mjs','native-byte-length.mjs'):
 routes['/'+n]=('text/javascript',(root/n).read_bytes())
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
   results=page.evaluate("""async()=>{const {proveGeneratedNativeMyLabParadise:prove}=await import('/mylab-native-generated-cpu.mjs');const [js,wasm,labWasm]=await Promise.all(['/candidate.js','/candidate.wasm','/lab.wasm'].map(async u=>new Uint8Array(await(await fetch(u)).arrayBuffer()))),out=[];for(const fault of ['none','cancel','corrupt','truncate'])out.push(await prove({js,wasm,labWasm,fault}));return out;}""")
   r=results[0]
   assert r['actualNativeMyLabSource'] and r['actualNativeParadiseCandidate'] and r['nativePanelSizes']==[[128,128],[160,128]] and r['bytesEachDirection']==24
   assert r['received']==[[(0xa6-i*29)&255 for i in range(24)],[(0x31+i*37)&255 for i in range(24)]]
   assert r['nativeCycles']==['62408','62400'] and r['terminalPC']==[520,520] and r['steps']==13 and r['maxNativeCycleSkew']==8
   assert r['labNativeCounters']==[0,0,0,0,24,24,0,0,0] and r['paradiseNativeConsumed']==24 and r['freshNativeExact'] and r['rollbackExact'] and r['displacedRetained']
   assert results[1]['cycles']==['9600','9600'] and results[2]['nativeRamMismatch'] and results[3]['steps']==90
   assert all(q['refused'] and q['rollbackExact'] for q in results[1:])
   rejected=page.evaluate("""async()=>{const {instance:{exports:e}}=await WebAssembly.instantiate(await(await fetch('/lab.wasm')).arrayBuffer(),{});const view=(p,n)=>new Uint8Array(e.memory.buffer,p,n);if(e.lab_native_open()!==1)return 0;const n=e.lab_native_save(),original=view(e.lab_native_buffer(),n).slice();let count=0;for(const mutate of [s=>s.machine.pram[128]^=1,s=>s.machine.sram[0x4000]=23,s=>s.machine.regs.pc+=2,s=>s.offered=1,s=>s.machine.periph.display.vram[0]=1]){const s=JSON.parse(new TextDecoder().decode(original));mutate(s);const b=new TextEncoder().encode(JSON.stringify(s));if(!e.lab_native_reserve(b.length))return 0;view(e.lab_native_buffer(),b.length).set(b);if(e.lab_native_restore()!==0||e.lab_native_save()!==n||!view(e.lab_native_buffer(),n).every((v,i)=>v===original[i]))return 0;count++;}e.lab_native_close();return count;}""")
   assert rejected==5
   assert all(q['stamp']=='SYNTHETIC TEST ONLY' and not q['stockVerified'] and not q['unlocks'] for q in results)
   print(engine+' actual separate native My Lab 160x128 and Paradise 128x128 Cortex-M UART CPU 24 opposite bytes each, exact native checkpoint/LCD rollback, cancel/corrupt/truncate (4/4) plus native pre-restore mutation rejects (5/5).',flush=True)
  finally:b.close()
 server.shutdown()
