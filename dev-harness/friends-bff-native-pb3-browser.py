"""Actual private generated native PB3 TX -> canonical reference -> PA7 RX.
   No RF, stock firmware, keys, browser radio APIs, or production integration."""
import hashlib,os,pathlib,threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
here=pathlib.Path(__file__).resolve().parent
names=['friends-bff-native-pb3.wasm','friends-bff-native-pa7.wasm','friends-bff-native-pa7-measured.wasm','friends-bff-native-pb3.mjs','friends-bff-envelope.mjs']
files={'/'+n:('application/wasm' if n.endswith('.wasm') else 'text/javascript',(here/n).read_bytes()) for n in names}
files['/']=('text/html',b'<title>Generated Friends PB3 / PA7 test</title>')
# Explicit fixed hashes, no arbitrary input/stock route.
pins=['a4a8b6799fd85a57b1dd59e821227e39c77bbddf93e2b14758b86dcef37b8d21','2e88cc9a508d94907390ead474b97803d6bb770fc955258f6c0247d25e8a6545','62f761cecf2a6f61b1675a97ee24a8e6015f6a10a319ca10b6bd61f81ce5b67e']
assert pins==[hashlib.sha256(files['/'+n][1]).hexdigest() for n in names[:3]]
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in files:self.send_error(404);return
  typ,data=files[path];self.send_response(200);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  browser=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=browser.new_page();page.goto('http://127.0.0.1:'+str(server.server_port))
   result=page.evaluate('''async pins=>{
   const {decodeGeneratedPb3Trace:decode}=await import('/friends-bff-native-pb3.mjs');
   const assert=(x,m)=>{if(!x)throw Error(m)},same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]),view=(e,p,n)=>new Uint8Array(e.memory.buffer,p,n),copy=(e,p,n)=>view(e,p,n).slice();
   const mods=await Promise.all(['pb3','pa7','pa7-measured'].map(async(n,i)=>{let bytes=await(await fetch('/friends-bff-native-'+n+'.wasm')).arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');assert(hash===pins[i],'binary pin');let mod=await WebAssembly.compile(bytes);assert(WebAssembly.Module.imports(mod).length===0,'imports');return mod;}));
   const boot=async i=>{let e=(await WebAssembly.instantiate(mods[i])).exports;e._initialize();assert((i?e.friends_bff_open():e.friends_pb3_open())===1,'boot');return e;};
   const tx=async step=>{const e=await boot(0);assert(e.friends_pb3_state()===1,'baseline state');const initial=copy(e,e.t7_checkpoint_eeprom_buffer(),4098);assert(e.friends_pb3_step(step)===1&&e.friends_pb3_state()===0,'quarantine partial');for(let j=0;j<3000&&!e.friends_pb3_done();j++)assert(e.friends_pb3_step(step)===1,'step');assert(e.friends_pb3_done()===1&&e.friends_pb3_state()===1,'terminal');assert(same(initial,copy(e,e.t7_checkpoint_eeprom_buffer(),4098)),'EEPROM changed');return {edges:new Uint32Array(e.memory.buffer,e.friends_pb3_edges(),e.friends_pb3_count()).slice(),end:e.friends_pb3_end()};};
   const a=await tx(10000),b=await tx(1000);assert(same(a.edges,b.edges)&&a.end===b.end,'scheduler-dependent carrier');
   const d=decode(a.edges,a.end);assert(d.edgeCount===12264&&d.groups===252&&d.carrierHz===125000&&d.measuredInterpacketUs===100110.5&&d.terminalLowUs===204.75,'trace');
   const negatives=[x=>{x[1]++;return x},x=>x.slice(2),x=>{x[2]=x[1];return x},x=>x.slice(0,-2),x=>{for(let i=0;i<x.length;i++)if(x[i]>600000)x[i]+=10000;return x}];let rejects=0;
   for(const fn of negatives){try{decode(fn(a.edges.slice()),a.end);}catch{rejects++;}}try{decode(a.edges,a.edges.at(-1));}catch{rejects++;}assert(rejects===6,'malformed trace accepted');
   const rx=await boot(1);assert(rx.friends_bff_pulse(0,1000)===1,'RX prime');const snap=e=>{assert(e.friends_bff_capture()===1,'capture');return [copy(e,e.t7_checkpoint_buffer(),2398),copy(e,e.t7_checkpoint_eeprom_buffer(),4098),copy(e,e.t7_lcd_rgba(),48*31*4)];};
   const base=snap(rx);let pulses=0;for(let lane=0;lane<2;lane++){for(const q of d.canonical.packets[lane]){assert(rx.friends_bff_pulse(q.level,q.us)===1,'RX canonical pulse');pulses++;}if(lane===0){rx.friends_bff_pulse(0,50000);rx.friends_bff_pulse(0,50000);}}
   rx.friends_bff_pulse(0,1000);const terminal=snap(rx);assert(terminal[0][64+256+0x82]===0xa1&&same(terminal[0].slice(64+256+0x90,64+256+0x90+28),Uint8Array.from([...d.first,...d.second]))&&same(base[1],terminal[1]),'native RX exact result');
   for(const cp of [base,terminal]){const e=await boot(1);view(e,e.t7_checkpoint_buffer(),2398).set(cp[0]);view(e,e.t7_checkpoint_eeprom_buffer(),4098).set(cp[1]);assert(e.friends_bff_restore()===1,'restore');assert(snap(e).every((v,j)=>same(v,cp[j])),'native rollback/displaced mismatch');}
   const measured=await boot(2);assert(measured.friends_bff_measured_pulse(0,4000)===1,'measured prime');const mb=snap(measured);
   assert(measured.friends_bff_measured_pulse(1,2143)===0&&snap(measured).every((v,j)=>same(v,mb[j])),'wrong measured cycle');
   for(let i=0;i<d.measured.length;i++){const q=d.measured[i];assert(measured.friends_bff_measured_pulse(q.carrier,q.cycles)===1,'raw cycle');if(i===9)assert(measured.friends_bff_capture()===0,'mid measured capture');}
   const mt=snap(measured);assert(measured.friends_bff_measured_cycles()===960101&&mt[0][64+256+0x82]===0xa1&&same(mt[0].slice(64+256+0x90,64+256+0x90+28),Uint8Array.from([...d.first,...d.second]))&&same(mt[1],mb[1]),'exact measured native result');
   assert(measured.friends_bff_measured_pulse(0,4000)===0,'terminal mutation');
   for(const cp of [mb,mt]){const e=await boot(2);view(e,e.t7_checkpoint_buffer(),2398).set(cp[0]);view(e,e.t7_checkpoint_eeprom_buffer(),4098).set(cp[1]);assert(e.friends_bff_restore()===1,'measured restore');assert(snap(e).every((v,j)=>same(v,cp[j]))&&e.friends_bff_measured_pulse(1,2144)===0,'measured restore mutation');}
   return {edges:d.edgeCount,carrierHz:d.carrierHz,groups:d.groups,gapUs:d.measuredInterpacketUs,pulses,measuredCycles:measured.friends_bff_measured_cycles(),bytes:d.first.length+d.second.length,negativeRejects:rejects,partialCaptureRejected:true,nativeRollback:true,nativeDisplaced:true,stockVerified:false,unlocks:false};
   }''',pins)
   assert result==dict(edges=12264,carrierHz=125000,groups=252,gapUs=100110.5,pulses=504,measuredCycles=960101,bytes=28,negativeRejects=6,partialCaptureRejected=True,nativeRollback=True,nativeDisplaced=True,stockVerified=False,unlocks=False),result
   print(engine,'SYNTHETIC TEST ONLY',result,flush=True)
  finally:browser.close()
