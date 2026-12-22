"""Actual cloud browsers check the isolated source-reference Friends envelope; no ROM or radio."""
import os, pathlib, threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
HERE=pathlib.Path(__file__).resolve().parent
routes={'/':('text/html',b'<meta charset=utf-8><title>Friends source-reference envelope</title>'),'/codec.mjs':('text/javascript',(HERE/'friends-bff-envelope.mjs').read_bytes())}
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,data=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  browser=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=browser.new_page();page.goto('http://127.0.0.1:'+str(server.server_port));r=page.evaluate('''async()=>{
    const {encodeFriendsBffEnvelope:encode,decodeFriendsBffEnvelope:decode}=await import('/codec.mjs');
    const a=Uint8Array.of(240,1,15,1,1,15,11,0,6,128,2,8,1,8,26,26,26,26,45),b=Uint8Array.of(240,7,5,1,7,15,8,6,49);b[8]=b.slice(1,-1).reduce((s,v)=>(s+v)&255,0);
    const eq=(x,y)=>x.length===y.length&&x.every((v,i)=>v===y[i]),w=encode(a,b),reference=decode(w);
    if(!eq(reference.first,a)||!eq(reference.second,b)||reference.pulseCounts.join(',')!=='342,162'||reference.guestVerified||reference.unlocks)throw Error('reference');
    for(let i=0;i<256;i++){const q=b.slice();q[7]=i;q[8]=q.slice(1,-1).reduce((s,v)=>(s+v)&255,0);if(!eq(decode(encode(a,q)).second,q))throw Error('roundtrip');}
    const reject=fn=>{let ok=false;try{fn()}catch{ok=true;}if(!ok)throw Error('unexpected admission');};
    const alter=[q=>q.packets[0].pop(),q=>q.packets.reverse(),q=>q.packets[0][0].level=0,q=>q.packets[0][17].us=150,q=>q.gapUs=100001,q=>q.profile='fouru-pn512',q=>q.packets[0][19].us=650];
    for(const action of alter){const q=structuredClone(w);action(q);reject(()=>decode(q));}
    const jitter=structuredClone(w);jitter.packets[0][1].us+=20;reject(()=>decode(jitter));if(!eq(decode(jitter,{toleranceUs:20}).first,a))throw Error('jitter');
    return {roundtrips:256,negatives:8,pulses:reference.pulseCounts,guestVerified:false,unlocks:false};
   }''');assert r=={'roundtrips':256,'negatives':8,'pulses':[342,162],'guestVerified':False,'unlocks':False},r
   print(engine,r,flush=True)
  finally:browser.close()
