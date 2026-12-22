"""Generated paced modeled RF into actual archived host UART, no retail game."""
import os, threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
routes={'/':('text/html',b'<!doctype html><title>Generated paced RF diagnostic</title>')}
for name,mime in [('nfc-pane-rf-paced.mjs','text/javascript'),('native-byte-length.mjs','text/javascript'),('fouru-rf-paced-generated.wasm','application/wasm'),('fouruplus-rf-paced-generated.wasm','application/wasm')]:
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
   result=page.evaluate("""async()=>{const {openGeneratedRfPacedEndpoint:open}=await import('/nfc-pane-rf-paced.mjs');
    const expect=(x,y)=>{if(x!==y)throw Error(JSON.stringify({x,y}));};const out=[];
    for(const model of ['fouru','fouruplus']){const binary=new Uint8Array(await(await fetch('/'+model+'-rf-paced-generated.wasm')).arrayBuffer());
      const p=await open({binary,model});try{
       expect(p.connect()&&p.writeGuest(0x41)&&p.startGuest()&&p.advance(1),true);
       const tx=p.take();expect(String(tx.bytes),'65');expect(p.offer(tx.turn,Uint8Array.of(0,49,254)),true);
       const c=p.rfByteCycles();expect(c,1132);expect(p.readGuest(),null);expect(p.advance(1),true);expect(p.readGuest(),0);
       expect(p.advance(c-2),true);expect(p.readGuest(),null);expect(p.advance(1),true);expect(p.readGuest(),49);
       for(const item of [254,139]){expect(p.advance(c),true);expect(p.readGuest(),item);expect(p.rfIrq(),false);}
       expect(p.advance(c),true);expect(p.readGuest(),177);expect(p.rfIrq(),true);expect(p.finish(),true);
       expect(p.guestVerified,false);expect(p.rfVerified,false);expect(p.unlocks,false);
       out.push({model,family:p.checkpointFamily,cycles:c,stamp:p.stamp,rfVerified:p.rfVerified});
      }finally{p.free();}
    }
    return out;}""")
   assert len(result)==2
   print(engine,result,flush=True)
  finally:browser.close()
 server.shutdown()
