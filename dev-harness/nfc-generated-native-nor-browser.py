"""Fixed synthetic native slot reader using untouched shipped 4U/4U+ WASM."""
import os,pathlib,threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
names=['/dev-harness/nfc-generated-native-slot-read.mjs','/fouru-clock-core.mjs','/color-normal-runtime.mjs','/fouru-clock-local.wasm','/normal-color/fouruplus-core.wasm']
files={n:('application/wasm' if n.endswith('.wasm') else 'text/javascript',(root/n[1:]).read_bytes()) for n in names}
files['/']=('text/html',b'<title>Fixed generated native slot reader</title>')
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in files:self.send_error(404);return
  typ,data=files[path];self.send_response(200);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  browser=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=browser.new_page();page.goto('http://127.0.0.1:'+str(server.server_port))
   r=page.evaluate('''async()=>{
    const {proveGeneratedNativeNorProgram:program}=await import('/dev-harness/nfc-generated-native-slot-read.mjs');
    const get=async u=>new Uint8Array(await(await fetch(u)).arrayBuffer());
    return [await program({model:'fouru',binary:await get('/fouru-clock-local.wasm')}),await program({model:'fouruplus',binary:await get('/normal-color/fouruplus-core.wasm')})];
   }''')
   for i,v in enumerate(r):
    assert v['model']==['fouru','fouruplus'][i] and v['nativeProgrammedBytes']==96 and v['nativeReadbackBytes']==96 and v['nativeLiveOverlayCount']==1 and v['nativeLiveOverlayOffset']==[0x5b0000,0x5c0000][i] and v['terminalPC']==4174 and v['cycles']==21600,v
    assert v['recordSha256']==['7d69c7eef0e50836f47abdaa117d2fb8da3e70447f3382a6b1ad446afdddfbd3','a2842c1492c55ab1d75b83852b72e4e21fb7eea10dd4c22457643af39ea8e78e'][i],v
    assert v['partialProgrammedBytes']==3 and v['partialCycles']==6091 and v['blockedBusySnapshots']==1 and v['partialAbortRollback'] and v['rollbackExact'] and v['displacedExact'] and not v['stockVerified'] and not v['unlocks'],v
   print(engine,'SYNTHETIC TEST ONLY native NOR programming',r,flush=True)
  finally:browser.close()
