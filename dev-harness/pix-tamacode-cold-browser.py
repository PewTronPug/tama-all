"""Actual browser process cold recovery of separate generated Pix/Party QR states."""
import os,threading,tempfile
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
paths=['dev-harness/pix-original-generated-cpu-dma.mjs','dev-harness/pix-tamacode-download-reference.mjs','dev-harness/pix-party-tamacube-candidate.mjs','dev-harness/pixparty-tamacode-reference.mjs','dev-harness/native-byte-length.mjs','companion/vendor/qrcode-generator.mjs','tests/pix/pix-virtual-camera.mjs','tests/pix/pix-photo-codec.mjs','tests/pix/jpeg-scan-lab.mjs','tests/pix/locate-album-photo.mjs','tests/pix/pix-save-compat.mjs','tests/pix/pix-sprites.mjs','tests/pix/pkg/pocketpet_wasm.js','tests/pix/pkg/pix_fast_bg.wasm','dev-harness/pix-party-tamacube-qr-generated.wasm']
routes={'/':('text/html',b'<title>Separate generated Pix / Party QR cold fixtures</title>')}
for path in paths:routes['/'+path]=('application/wasm' if path.endswith('.wasm') else 'text/javascript',(root/path).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,body=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
BOOT="""async()=>{
 const original=await import('/dev-harness/pix-original-generated-cpu-dma.mjs'),party=await import('/dev-harness/pix-party-tamacube-candidate.mjs');
 const p=new Uint8Array(await(await fetch('/tests/pix/pkg/pix_fast_bg.wasm')).arrayBuffer()),q=new Uint8Array(await(await fetch('/dev-harness/pix-party-tamacube-qr-generated.wasm')).arrayBuffer());
 return {pix:{binary:p,make:original.generatedOriginalPixQrColdFixture,verify:original.verifyOriginalPixQrCold},pixparty:{binary:q,make:party.generatedPartyQrColdFixture,verify:party.verifyPartyQrCold}};
}"""
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  opts={'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}
  url='http://127.0.0.1:'+str(server.server_port)
  with tempfile.TemporaryDirectory(prefix='pix-generated-qr-cold-') as directory:
   first=getattr(p,engine).launch_persistent_context(directory,**opts)
   try:
    page=first.new_page();page.goto(url)
    assert page.evaluate("""async()=>{const model=await ("""+BOOT+""")();
     const db=await new Promise((res,rej)=>{const q=indexedDB.open('generated-separate-pix-qr-cold',1);q.onupgradeneeded=()=>q.result.createObjectStore('states');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});
     for(const key of ['pix','pixparty']){const {binary,make}=model[key],saved=await make({binary});await new Promise((res,rej)=>{const t=db.transaction('states','readwrite');t.objectStore('states').add(saved,key);t.oncomplete=res;t.onabort=()=>rej(t.error);});}
     db.close();return true;}""")
   finally:first.close()
   second=getattr(p,engine).launch_persistent_context(directory,**opts)
   try:
    page=second.new_page();page.goto(url)
    result=page.evaluate("""async()=>{const model=await ("""+BOOT+""")();
     const db=await new Promise((res,rej)=>{const q=indexedDB.open('generated-separate-pix-qr-cold',1);q.onupgradeneeded=()=>rej(Error('cold database missing'));q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});
     const read=key=>new Promise((res,rej)=>{const q=db.transaction('states').objectStore('states').get(key);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});
     const out=[];for(const key of ['pix','pixparty']){const {binary,verify}=model[key],saved=await read(key),other=await read(key==='pix'?'pixparty':'pix');
      out.push(await verify({binary,saved}));let refused=false;try{await verify({binary,saved:other});}catch{refused=true;}if(!refused)throw Error('Foreign model cold state accepted');
      const dirty=structuredClone(saved);dirty.displaced[dirty.displaced.length-1]^=1;let bad=false;try{await verify({binary,saved:dirty});}catch{bad=true;}if(!bad)throw Error('Tampered cold state accepted');
     }db.close();return out;}""")
    assert len(result)==2 and all(r['coldBaseline'] and r['coldDisplaced'] and not r['stockScanVerified'] and not r['unlocks'] for r in result),result
    assert result[0]['model']=='pix' and result[1]['model']=='pixparty' and result[1]['fullFlashExact']
    print(engine,'actual persistent process closed/reopened: separate generated Pix RGB565 / Party YUYV native baseline and displaced 2/2, foreign model and tampered state rejected 4/4.',flush=True)
   finally:second.close()
 server.shutdown()
