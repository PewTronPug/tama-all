"""Actual generated PN512 RF diagnostic in cloud browsers, no stock ROM."""
import os, threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<!doctype html><title>Generated RF diagnostic</title>')}
for name,mime in [('nfc-rf-native-generated.mjs','text/javascript'),('native-byte-length.mjs','text/javascript'),('nfc-rf-native-generated.wasm','application/wasm')]:
 routes['/'+name]=(mime,(root/name).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  if self.path not in routes:self.send_error(404);return
  mime,body=routes[self.path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in ['chromium','webkit']:
  browser=getattr(p,engine).launch(**({'executable_path':os.environ.get('CHROMIUM_RUN','/tmp/chromium'),'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=browser.new_page();page.goto('http://127.0.0.1:'+str(server.server_port)+'/')
   result=page.evaluate("""async()=>{const {runGeneratedNativeRf:run}=await import('/nfc-rf-native-generated.mjs');
    const binary=new Uint8Array(await(await fetch('/nfc-rf-native-generated.wasm')).arrayBuffer());
    const a=await run({binary,model:'fouru'}),b=await run({binary,model:'fouruplus'}),bad=binary.slice();bad[bad.length-1]^=1;
    let refused=false;try{await run({binary:bad,model:'fouru'});}catch(e){refused=/pin mismatch/.test(String(e));}
    return {a,b,refused};}""")
   assert result['a']['twoDirections'] and result['b']['twoDirections'] and result['refused']
   assert not result['a']['guestVerified'] and not result['b']['guestVerified']
   print(engine,result,flush=True)
  finally:browser.close()
 server.shutdown()
