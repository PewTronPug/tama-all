"""Generated original Friends native CPU PA7 digital-envelope test. No stock input."""
import hashlib, os,pathlib,sys,threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
HERE=pathlib.Path(__file__).resolve().parent;wasm=pathlib.Path(sys.argv[1]).read_bytes();pin=hashlib.sha256(wasm).hexdigest();assert pin=='2e88cc9a508d94907390ead474b97803d6bb770fc955258f6c0247d25e8a6545'
routes={'/':('text/html',b'<title>Generated native Friends PA7</title>'),'/candidate.wasm':('application/wasm',wasm),'/codec.mjs':('text/javascript',(HERE/'friends-bff-envelope.mjs').read_bytes())}
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  typ,data=routes[path];self.send_response(200);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  browser=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=browser.new_page();page.goto('http://127.0.0.1:'+str(server.server_port));r=page.evaluate('''async pin=>{
    const {encodeFriendsBffEnvelope:encode}=await import('/codec.mjs'),binary=new Uint8Array(await(await fetch('/candidate.wasm')).arrayBuffer());
    const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join(''),hash=async b=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',b))),eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
    if(await hash(binary)!==pin)throw Error('wrong generated binary');const mod=await WebAssembly.compile(binary);if(WebAssembly.Module.imports(mod).length)throw Error('imports');
    const open=async()=>{const e=(await WebAssembly.instantiate(mod)).exports;e._initialize();if(e.friends_bff_open()!==1)throw Error('open');return e;};
    const view=(e,p,n)=>new Uint8Array(e.memory.buffer,p,n),slice=e=>view(e,e.t7_checkpoint_buffer(),2398),battery=e=>view(e,e.t7_checkpoint_eeprom_buffer(),4098),frame=e=>view(e,e.t7_lcd_rgba(),48*31*4).slice();
    const snap=e=>{if(e.friends_bff_capture()!==1)throw Error('capture gate '+new DataView(e.memory.buffer,e.t7_checkpoint_buffer(),2398).getUint16(44,true));return {s:slice(e).slice(),b:battery(e).slice(),f:frame(e)};};
    const same=(a,b)=>eq(a.s,b.s)&&eq(a.b,b.b)&&eq(a.f,b.f),restore=async cp=>{const e=await open();slice(e).set(cp.s);battery(e).set(cp.b);if(e.friends_bff_restore()!==1)throw Error('restore gate');if(!same(snap(e),cp))throw Error('fresh native mismatch');return e;};
    const first=Uint8Array.of(240,1,15,1,1,15,11,0,6,128,2,8,1,8,26,26,26,26,45),second=Uint8Array.of(240,7,5,1,7,15,8,6,49),wave=encode(first,second),reports=[];
    for(const fault of ['none','checksum','truncated','cancel']){
     const e=await open();if(e.friends_bff_pulse(0,1000)!==1)throw Error('baseline tick');const base=snap(e);if(e.friends_bff_pulse(1,99)!==0||!same(snap(e),base))throw Error('invalid pulse');
     const p=structuredClone(wave.packets);if(fault==='checksum'){const n=9*18+1+2*7;p[0][n].us=p[0][n].us===270?650:270;}if(fault==='truncated')p[1]=p[1].slice(0,8*18);
     let count=0,stopped=false;for(let lane=0;lane<2&&!stopped;lane++){for(const q of p[lane]){if(e.friends_bff_pulse(q.level,q.us)!==1)throw Error('pulse');if(++count===18*5&&fault==='cancel'){stopped=true;break;}}if(lane===0&&!stopped){e.friends_bff_pulse(0,50000);e.friends_bff_pulse(0,50000);}}
     e.friends_bff_pulse(0,1000);let state=null;
     if(fault==='truncated'||fault==='cancel'){if(e.friends_bff_capture()!==0)throw Error('partial checkpoint accepted');}
     else{state=snap(e);const wram=64+256,pc=new DataView(state.s.buffer).getUint16(44,true),bytes=state.s.slice(wram+0x90,wram+0x90+28),expected=Uint8Array.from([...first,...second]);if(fault==='checksum')expected[9]^=1;
      if(!eq(bytes,expected)||state.s[wram+0x82]!== (fault==='checksum'?0xe1:0xa1)||pc!==e.friends_bff_terminal()||!eq(base.b,state.b))throw Error('native result');await restore(state);}
     const rolled=await restore(base);if(!same(snap(rolled),base))throw Error('rollback');if(state){const retained=await restore(state);if(!same(snap(retained),state))throw Error('displaced');}
     reports.push({fault,pulses:count,rollback:true,terminal:!!state});
    }
    return {reports,stockVerified:false,unlocks:false};
   }''',pin);assert r['reports']==[{'fault':'none','pulses':504,'rollback':True,'terminal':True},{'fault':'checksum','pulses':504,'rollback':True,'terminal':True},{'fault':'truncated','pulses':486,'rollback':True,'terminal':False},{'fault':'cancel','pulses':90,'rollback':True,'terminal':False}],r
   print(engine,r,flush=True)
  finally:browser.close()
