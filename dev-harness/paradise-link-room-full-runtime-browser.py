"""Full compiled private native diagnostic: unloaded only, no firmware or keys."""
import json, os, threading
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
candidate=Path(os.environ['PARADISE_LINK_ROOM_CANDIDATE_DIST'])
routes={
 '/':('text/html',b'<!doctype html><title>Private unloaded native diagnostic</title>'),
 '/paradise-link-room-full-runtime.mjs':('text/javascript',(root/'paradise-link-room-full-runtime.mjs').read_bytes()),
 '/paradise-link-quiet.mjs':('text/javascript',(root/'paradise-link-quiet.mjs').read_bytes()),
 '/candidate.js':('text/javascript',(candidate/'pocketpet_wasm.js').read_bytes()),
 '/candidate.wasm':('application/wasm',(candidate/'normalized.wasm').read_bytes())
}
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  if self.path not in routes:self.send_error(404);return
  mime,body=routes[self.path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_): pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in ['chromium','webkit']:
  browser=getattr(p,engine).launch(**({'executable_path':os.environ.get('CHROMIUM_RUN','/tmp/chromium'),'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=browser.new_page();page.goto('http://127.0.0.1:'+str(server.server_port)+'/')
   result=page.evaluate("""async()=>{const {smokeCompiledLinkRoom:smoke}=await import('/paradise-link-room-full-runtime.mjs');
    const [js,wasm]=await Promise.all(['/candidate.js','/candidate.wasm'].map(async u=>new Uint8Array(await(await fetch(u)).arrayBuffer())));
    const r=await smoke({js,wasm});const bad=wasm.slice();bad[bad.length-1]^=1;
    let refused=false;try{await smoke({js,wasm:bad});}catch(e){refused=/pin mismatch/.test(String(e));}
    return {...r,tamperedRefused:refused};}""")
   assert result==dict(stamp='UNLOADED FULL NATIVE DIAGNOSTIC ONLY',twoIndependentEmptyGuests=True,diagnosticAbi=True,wireRefused=True,firmwareLoaded=False,guestVerified=False,losslessVerified=False,unlocks=False,tamperedRefused=True),result
   print(engine,json.dumps(result),flush=True)
  finally:browser.close()
 server.shutdown()
