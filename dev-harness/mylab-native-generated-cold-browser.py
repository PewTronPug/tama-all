"""True browser cold restart for actual generated native My Lab paired checkpoint.
Only dedicated generated profile/IndexedDB, no stock APPDATA or real player save."""
import os,threading,tempfile
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
candidate=Path(os.environ['PARADISE_FULL_CANDIDATE'])
routes={'/':('text/html',b'<title>Generated native My Lab cold fixture</title>'),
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
setup="""async()=>{window.API=await import('/mylab-native-generated-cpu.mjs');window.nativeLab=new Uint8Array(await(await fetch('/lab.wasm')).arrayBuffer());window.DB=await new Promise((ok,fail)=>{const r=indexedDB.open('mylab-generated-native-cold-only',1);r.onupgradeneeded=()=>r.result.createObjectStore('generated');r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error);});window.read=()=>new Promise((ok,fail)=>{const r=DB.transaction('generated').objectStore('generated').get('fixture');r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error);});window.put=value=>new Promise((ok,fail)=>{const tx=DB.transaction('generated','readwrite');tx.objectStore('generated').put(value,'fixture');tx.oncomplete=()=>ok();tx.onabort=()=>fail(tx.error);tx.onerror=()=>fail(tx.error);});}"""
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 origin='http://127.0.0.1:'+str(server.server_port)
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  with tempfile.TemporaryDirectory(prefix='mylab-generated-native-cold-') as profile:
   kw={'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}
   def start():
    c=getattr(p,engine).launch_persistent_context(profile,headless=True,**kw);page=c.pages[0];page.goto(origin);page.evaluate(setup);return c,page
   c,page=start()
   assert page.evaluate('read()') is None
   result=page.evaluate("""async()=>{const [js,wasm]=await Promise.all(['/candidate.js','/candidate.wasm'].map(async u=>new Uint8Array(await(await fetch(u)).arrayBuffer())));const r=await API.proveGeneratedNativeMyLabParadise({js,wasm,labWasm:nativeLab,captureColdFixture:true});await put({baseline:r.coldFixture.baseline,terminal:r.coldFixture.terminal,active:'terminal',displaced:null});return {cycles:r.nativeCycles,received:r.received[1]};}""")
   assert result['cycles']==['62408','62400'] and result['received']==[(0x31+i*37)&255 for i in range(24)]
   c.close()
   c,page=start()
   terminal=page.evaluate("""async()=>{const s=await read();if(s.active!=='terminal')throw Error('wrong active');return API.restoreGeneratedMyLabCold({labWasm:nativeLab,checkpoint:s.terminal,phase:'terminal'});}""")
   assert terminal['checkpointSha256']=='9b2bc5fd0a7d6bd11ab61104533f4ddd8f2c0ce12360da9e1252a21fd4b270fa' and terminal['cycles']=='62400' and terminal['received']==result['received'] and terminal['nativeExact']
   rejected=page.evaluate("""async()=>{const s=await read(),bad=s.terminal.slice();bad[100]^=1;let count=0;for(const [checkpoint,phase] of [[bad,'terminal'],[s.baseline,'terminal']]){try{await API.restoreGeneratedMyLabCold({labWasm:nativeLab,checkpoint,phase});}catch{count++;}}return count;}""")
   assert rejected==2
   page.evaluate("""async()=>{const s=await read();await put({...s,active:'baseline',displaced:s.terminal});}""")
   c.close()
   c,page=start()
   pair=page.evaluate("""async()=>{const s=await read();if(s.active!=='baseline'||!s.displaced)throw Error('rollback state absent');return [await API.restoreGeneratedMyLabCold({labWasm:nativeLab,checkpoint:s.baseline,phase:'baseline'}),await API.restoreGeneratedMyLabCold({labWasm:nativeLab,checkpoint:s.displaced,phase:'terminal'})];}""")
   assert pair[0]['checkpointSha256']=='545189d0d8aed2df3ce8c73a7ba4f258f789c191ce91b7372990de788a3cc1ed' and pair[0]['cycles']=='0' and pair[0]['pc']==128 and pair[0]['received']==[0]*24 and pair[0]['nativeExact']
   assert pair[1]==terminal
   c.close()
   print(engine+' true persistent browser closes/reopens: actual native My Lab generated paired terminal checkpoint, exact rollback baseline and retained displaced checkpoint; native oracle corrupted/wrong phase refused (2/2).',flush=True)
 server.shutdown()
