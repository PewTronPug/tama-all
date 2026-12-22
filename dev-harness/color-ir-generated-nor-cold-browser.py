"""Exact pinned isolated generated native S1C33 peer packets in actual desktop browsers."""
import os,threading
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
files=['color-ir-generated-nor.mjs','color-ir-browser-runtime.mjs','native-byte-length.mjs','color-ir-native-disposable.wasm']
routes={'/':('text/html',b'<title>Generated Color IR validated NOR</title>')}
for n in files:routes['/'+n]=('application/wasm' if n.endswith('.wasm') else 'text/javascript',(root/n).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  typ,body=routes[path];self.send_response(200);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  import tempfile
  options={'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}
  url='http://127.0.0.1:'+str(server.server_port)
  with tempfile.TemporaryDirectory(prefix='generated-ir-native-cold-') as directory:
   first=getattr(p,engine).launch_persistent_context(directory,**options)
   try:
    page=first.new_page();page.goto(url)
    assert page.evaluate("""async()=>{const {generatedColorIrNorColdFixture:make}=await import('/color-ir-generated-nor.mjs'),binary=new Uint8Array(await(await fetch('/color-ir-native-disposable.wasm')).arrayBuffer());
      const db=await new Promise((res,rej)=>{let q=indexedDB.open('generated-ir-cold-test',1);q.onupgradeneeded=()=>q.result.createObjectStore('states');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});
      for(const model of ['ps','idl']){const {baseline,displaced}=await make({model,binary});await new Promise((res,rej)=>{let t=db.transaction('states','readwrite');t.objectStore('states').put({baseline,displaced},model);t.oncomplete=res;t.onabort=()=>rej(t.error);});}db.close();return true;
    }""")
   finally:first.close()
   second=getattr(p,engine).launch_persistent_context(directory,**options)
   try:
    page=second.new_page();page.goto(url)
    r=page.evaluate("""async()=>{const {verifyGeneratedColorIrNorCold:verify}=await import('/color-ir-generated-nor.mjs'),binary=new Uint8Array(await(await fetch('/color-ir-native-disposable.wasm')).arrayBuffer());
      const db=await new Promise((res,rej)=>{let q=indexedDB.open('generated-ir-cold-test',1);q.onupgradeneeded=()=>rej(Error('cold database absent'));q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});
      const out=[];for(const model of ['ps','idl']){const saved=await new Promise((res,rej)=>{let q=db.transaction('states').objectStore('states').get(model);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});out.push(await verify({model,binary,saved}));
       const dirty={baseline:saved.baseline.slice(),displaced:saved.displaced.slice()};dirty.displaced[dirty.displaced.length-1]^=1;let refuse=false;try{await verify({model,binary,saved:dirty});}catch{refuse=true;}if(!refuse)throw Error('tampered cold state accepted');
      }db.close();return out;
    }""")
    assert len(r)==2 and all(x['coldBaseline'] and x['coldDisplaced'] and not x['stockVerified'] and not x['unlocks'] for x in r),r
    print(engine,'actual persistent process closed/reopened independent native Color IR→NOR generated checkpoints 2/2 and corruption negatives 2/2',flush=True)
   finally:second.close()
 server.shutdown()
