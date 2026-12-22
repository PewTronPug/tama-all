"""Original 4MiB generated iD photo NOR: real browser process close/reopen."""
import os,threading,tempfile
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<title>Generated original iD photo NOR cold fixture</title>')}
for n in ('id-stock-native.mjs','native-byte-length.mjs','id-stock-native.wasm'):
 routes['/'+n]=('application/wasm' if n.endswith('.wasm') else 'text/javascript',(root/n).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,b=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  opts={'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}
  url='http://127.0.0.1:'+str(server.server_port)
  with tempfile.TemporaryDirectory(prefix='generated-id-photo-nor-cold-') as directory:
   first=getattr(p,engine).launch_persistent_context(directory,**opts)
   try:
    page=first.new_page();page.goto(url)
    assert page.evaluate("""async()=>{const {generatedOriginalIdPhotoNorColdFixture:make}=await import('/id-stock-native.mjs'),binary=new Uint8Array(await(await fetch('/id-stock-native.wasm')).arrayBuffer());
    const db=await new Promise((res,rej)=>{const q=indexedDB.open('generated-original-id-photo-cold',1);q.onupgradeneeded=()=>q.result.createObjectStore('states');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});
    for(const category of ['photo-dress','photo-background']){const {baseline,displaced}=await make({binary,category});await new Promise((res,rej)=>{const t=db.transaction('states','readwrite');t.objectStore('states').add({baseline,displaced},category);t.oncomplete=res;t.onabort=()=>rej(t.error);});}db.close();return true;}""")
   finally:first.close()
   second=getattr(p,engine).launch_persistent_context(directory,**opts)
   try:
    page=second.new_page();page.goto(url)
    r=page.evaluate("""async()=>{const {verifyGeneratedOriginalIdPhotoNorCold:verify}=await import('/id-stock-native.mjs'),binary=new Uint8Array(await(await fetch('/id-stock-native.wasm')).arrayBuffer());
    const db=await new Promise((res,rej)=>{const q=indexedDB.open('generated-original-id-photo-cold',1);q.onupgradeneeded=()=>rej(Error('cold database missing'));q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});
    const read=category=>new Promise((res,rej)=>{const q=db.transaction('states').objectStore('states').get(category);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});
    const out=[];for(const category of ['photo-dress','photo-background']){const saved=await read(category);
    out.push(await verify({category,binary,saved}));const other=await read(category==='photo-dress'?'photo-background':'photo-dress');let wrong=false;try{await verify({category,binary,saved:other});}catch{wrong=true;}if(!wrong)throw Error('foreign photo category admitted');
    const dirty=structuredClone(saved);dirty.displaced.flash[dirty.displaced.flash.length-1]^=1;let bad=false;try{await verify({category,binary,saved:dirty});}catch{bad=true;}if(!bad)throw Error('tampered cold flash admitted');
    }db.close();return out;}""")
    assert len(r)==2 and all(x['coldBaseline'] and x['coldDisplaced'] and not x['stockVerified'] and not x['unlocks'] for x in r),r
    print(engine,'actual browser process closed/reopened independent original 4MiB iD photo NOR 2/2, wrong category + corrupted flash negatives 4/4',flush=True)
   finally:second.close()
 server.shutdown()
