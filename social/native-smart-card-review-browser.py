"""Independent actual-browser Smart generated read-only CPU card review.

No network card upload, stock firmware, save or active-pet proof. This extends
negative fault coverage to all three pinned synthetic media geometries.
"""
import os,sys,threading
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]).resolve()
names=('smart-generated-cpu-card.mjs','smart-stock-card-readonly.mjs','smart-card-browser-runtime.mjs','native-byte-length.mjs','smart-stock-card-readonly.wasm')
routes={'/':('text/html',b'<title>Generated Smart independent card review</title><h1>Generated local native card reader test only</h1>')}
for n in names:routes['/'+n]=('application/wasm' if n.endswith('.wasm') else 'text/javascript',(root/n).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,data=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=b.new_page();page.goto('http://127.0.0.1:'+str(server.server_port))
   results=page.evaluate("""async()=>{const {proveGeneratedSmartCpuCard:prove}=await import('/smart-generated-cpu-card.mjs');const binary=new Uint8Array(await(await fetch('/smart-stock-card-readonly.wasm')).arrayBuffer()),out=[];
    for(const geometry of [0x20000,0x100000,0x200000])for(const fault of ['none','cancel','write'])out.push(await prove({binary,geometry,fault}));
    const invalid=[];for(const opts of [{binary,geometry:0x40000},{binary,card:Uint8Array.of(1)},{binary,firmware:Uint8Array.of(1)}]){try{await prove(opts);invalid.push(false);}catch{invalid.push(true);}}
    const altered=binary.slice();altered[altered.length-1]^=1;try{await prove({binary:altered});invalid.push(false);}catch{invalid.push(true);}
    let read=0;try{await prove({binary,get geometry(){read++;return 0x20000;}});invalid.push(false);}catch{invalid.push(read===0);}
    return {out,invalid};}""")
   for i,(geometry,cap) in enumerate([(0x20000,17),(0x100000,20),(0x200000,21)]):
    good,cancel,write=results['out'][3*i:3*i+3]
    # Independent derivation from the generated synthetic card formula,
    # not the D1 hard-coded witness. JEDEC/status are distinct from data.
    expected=[0xc8,0x40,cap,0]+[(x*37+19)&255 for x in range(4,12)]+[(x*37+19)&255 for x in range(0xffc,0x1004)]
    assert good['geometry']==geometry and good['reads']==16 and good['decoded']==expected,good
    assert good['baselineCycles']=='12023' and good['terminalCycles']=='36023'
    assert all(good[k] for k in ('actualCpuCardRead','norUnchanged','exactFreshRestore','rollbackExact','displacedRetained','noRemount')) and good['lcdCompared'] is False
    assert cancel['fault']=='cancel' and write['fault']=='write' and all(r['refused'] and r['baselineRollbackExact'] for r in (cancel,write))
    assert all(r['stamp']=='SYNTHETIC TEST ONLY' and not r['stockVerified'] and not r['unlocks'] for r in (good,cancel,write))
   assert results['invalid']==[True]*5,results['invalid']
   print(engine+" independent actual native Smart CPU: all 3 generated geometry positives + cancel + write-enable (9/9), JEDEC/status/exact 16 bytes at 3/4-byte addresses incl page crossing, native RTC+NOR exact rollback/no remount; 5/5 invalid input negatives. No LCD claim, no native DLC installation or hardware proof.",flush=True)
  finally:b.close()
 server.shutdown()
