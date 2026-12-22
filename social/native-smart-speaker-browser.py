"""Cloud Chromium/Linux WebKit actual generated native Smart SPU output."""
import hashlib,os,pathlib,sys,threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
HERE=pathlib.Path(__file__).resolve().parent
wasm=pathlib.Path(sys.argv[1]).read_bytes();pin=hashlib.sha256(wasm).hexdigest()
routes={'/':('text/html',b'<title>Generated native Smart speaker output review</title>'),'/candidate.wasm':('application/wasm',wasm),'/review.mjs':('text/javascript',(HERE/'native-smart-speaker-browser.mjs').read_bytes())}
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,data=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 previous=None
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=b.new_page();page.goto('http://127.0.0.1:'+str(server.server_port));result=page.evaluate("async pin=>{const {run}=await import('/review.mjs');return run(pin);}",pin)
   assert result['stamp']=='SYNTHETIC TEST ONLY' and result['foreignRejected']==6 and not result['microphoneIngress'] and not result['unlocks']
   assert all(x['pcmCount']==39 and x['exactNativeContinuation'] and x['rollbackExact'] and x['nativeRAM']==[0x7000,1,0,0x7000] and not x['lcdCompared'] for x in result['reports']),result
   if previous is not None:assert previous==result
   previous=result
   print(engine,result,flush=True)
  finally:b.close()
 server.shutdown()
