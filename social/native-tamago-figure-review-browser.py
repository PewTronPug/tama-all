"""Independent native generated Tama-Go figure CPU verification.

Local synthetic figure media only. No network, stock firmware, inventory,
Friends Bump or actual figure compatibility claim.
"""
import os,sys,threading
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]).resolve()
names=('t7-figure-generated-cpu.mjs','t7-figure-browser-runtime.mjs','native-byte-length.mjs','t7-figure-native-disposable.wasm')
routes={'/':('text/html',b'<title>Generated Tama-Go independent figure review</title>')}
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
   results=page.evaluate("""async()=>{const {proveGeneratedTamaGoCpuFigure:prove}=await import('/t7-figure-generated-cpu.mjs');const binary=new Uint8Array(await(await fetch('/t7-figure-native-disposable.wasm')).arrayBuffer()),out=[];
    for(const figureType of [1,2,3])for(const fault of ['none','cancel'])out.push(await prove({binary,figureType,fault}));
    const invalid=[];for(const opts of [{binary,figureType:0},{binary,figureType:4},{binary,model:'friends'},{binary,media:Uint8Array.of(1)},{binary,firmware:Uint8Array.of(1)}]){try{await prove(opts);invalid.push(false);}catch{invalid.push(true);}}
    const altered=binary.slice();altered[altered.length-1]^=1;try{await prove({binary:altered});invalid.push(false);}catch{invalid.push(true);}
    let read=0;try{await prove({binary,get figureType(){read++;return 1;}});invalid.push(false);}catch{invalid.push(read===0);}
    return {out,invalid};}""")
   for i,figure_type in enumerate((1,2,3)):
    good,cancel=results['out'][2*i:2*i+2]
    expected=[figure_type<<5,0,4]+[(11+x*29)&255 for x in range(4,12)]+[(11+x*29)&255 for x in range(0xff8,0x1008)]+[figure_type<<5]
    assert good['figureType']==figure_type and good['readBytes']==24 and good['nativeReadback']==expected,good
    assert good['nativeTerminalPc']!=good['nativeBaselinePc'] and all(good[k] for k in ('exactFreshRestore','rollbackExact','displacedRetained','batteryUnchanged','lcdExact'))
    assert cancel['fault']=='cancel' and cancel['figureType']==figure_type and cancel['refused'] and cancel['rollbackExact']
    assert all(r['stamp']=='SYNTHETIC TEST ONLY' and not r['stockVerified'] and not r['unlocks'] for r in (good,cancel))
   assert results['invalid']==[True]*7,results['invalid']
   print(engine+' independent actual Tama-Go native 6502 GPIO figure IDs 1/2/3 and exact 24 SPI ROM bytes including cross-page reads (3/3), pending cancel/eject/capture refusal across all 3 figure IDs (3/3), exact native T7P1 battery/LCD baseline+terminal rollback; 7/7 invalid fixture negatives. No real figure/stock/Bump proof.',flush=True)
  finally:b.close()
 server.shutdown()
