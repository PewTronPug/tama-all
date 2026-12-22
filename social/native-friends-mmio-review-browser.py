"""Independent generated-only Friends native CPU register readback.

No inferred Bump addresses, radio receive/transmit, arbitrary firmware,
stock retail proof or persistent user state. Actual guest instructions
store GPIO/IRQ register reads in private WRAM; existing address trace
observer remains address-only. Compare shipped runtime byte-for-byte.
"""
import os,sys,threading
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]).resolve()
names=('friends-browser-trace.mjs','native-byte-length.mjs','friends-browser-trace.wasm')
routes={'/':('text/html',b'<title>Generated original Friends register review</title>')}
for n in names:routes['/'+n]=('application/wasm' if n.endswith('.wasm') else 'text/javascript',(root/n).read_bytes())
routes['/shipped.wasm']=('application/wasm',(root.parent/'t7-local/t7-local.wasm').read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,data=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=b.new_page();page.goto('http://127.0.0.1:'+str(server.server_port))
   result=page.evaluate("""async()=>{const {openFriendsBrowserTrace:open}=await import('/friends-browser-trace.mjs');
    const fetchBytes=async u=>new Uint8Array(await(await fetch(u)).arrayBuffer()),binary=await fetchBytes('/friends-browser-trace.wasm'),shipped=await fetchBytes('/shipped.wasm');
    const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join(''),hash=async b=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',b))),eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
    if(await hash(shipped)!=='76fe744b1f016c693c880d9e3596cd7da7d5998366bce067ef4567c90e83f9cf')throw Error('Wrong shipped runtime');
    const firmware=new Uint8Array(786432);firmware.fill(0xea,0x4000);const dv=new DataView(firmware.buffer),code=[0x78];
    const wr=(a,v)=>code.push(0xa9,v,0x8d,a&255,a>>8),rd=(a,dst)=>code.push(0xad,a&255,a>>8,0x85,dst);
    // Actual GPIO direction masks, input readback, IRQ mask/readback, and ACK.
    // No guessed radio addresses, no injected input, no Bump protocol.
    wr(0x3011,0xff);wr(0x3012,0xa5);rd(0x3011,0x80);rd(0x3012,0x81);
    wr(0x3011,0xf0);wr(0x3012,0xa0);rd(0x3012,0x82);
    wr(0x3070,0x00);wr(0x3071,0x00);rd(0x3070,0x83);rd(0x3071,0x84);
    wr(0x3073,0xff);wr(0x3074,0xff);rd(0x3073,0x85);rd(0x3074,0x86);
    rd(0x3011,0x87);rd(0x3112,0x88);rd(0x3016,0x89);
    const terminal=0xc000+code.length;code.push(0x4c,terminal&255,terminal>>8);firmware.set(code,0x4000);
    dv.setUint16(0x7ffc,0xc000,true);
    const review={model:'friends',revision:'GENERATED-REGISTER-READBACK',firmwareSha256:await hash(firmware)},args={binary,firmware,review,authorized:true,fixtureMode:'synthetic'};
    const guests=[],mk=async extra=>{const g=await open({...args,...extra});guests.push(g);return g;},capture=async g=>g.capture();
    const LIVE=36+4098,WRAM=LIVE+64+256,pc=s=>new DataView(s.buffer,s.byteOffset,s.byteLength).getUint16(LIVE+44,true);
    try{
     const a=await mk(),control=await mk();a.input(0);control.input(0);const baseline=await capture(a),lcd0=a.frame();
     if(!a.start(64))throw Error('observer refused');a.tick(500);control.tick(500);const witness=a.finish(),after=await capture(a),lcd=a.frame();
     const expected=[255,165,175,0,0,0,0,240,175,255];const observed=[...after.slice(WRAM+0x80,WRAM+0x8a)];
     if(!eq(observed,expected)||pc(after)!==terminal||!eq(after,await capture(control))||!eq(lcd,control.frame()))throw Error('native CPU mismatch '+JSON.stringify({observed,pc:pc(after),terminal}));
     const {instance:{exports:e}}=await WebAssembly.instantiate(shipped);e._initialize();const v=(ptr,n)=>new Uint8Array(e.memory.buffer,ptr,n);
     v(e.t7_rom_buffer(),firmware.length).set(firmware);v(e.t7_identity_buffer(),32).set(new Uint8Array(await crypto.subtle.digest('SHA-256',firmware)));if(e.t7_open_local(1,firmware.length)!==1)throw Error('shipped Friends boot failed');
     e.t7_buttons(0);if(e.t7_tick_microseconds(500)!==1||e.t7_capture_pair()!==1)throw Error('shipped Friends tick/capture refused');
     if(!eq(after.slice(36,LIVE),v(e.t7_checkpoint_eeprom_buffer(),4098))||!eq(after.slice(LIVE),v(e.t7_checkpoint_buffer(),2398))||!eq(lcd,v(e.t7_lcd_rgba(),48*31*4)))throw Error('instrumented native state differs from shipped');
     const restore=async cp=>mk({checkpoint:cp,checkpointSha256:await hash(cp)}),fresh=await restore(after),rolled=await restore(baseline);
     const exact=eq(await capture(fresh),after)&&eq(await capture(rolled),baseline)&&eq(fresh.frame(),lcd)&&eq(rolled.frame(),lcd0)&&eq(after.slice(36,LIVE),baseline.slice(36,LIVE));
     if(!exact||!witness.actualScheduler||witness.radioFrames||witness.guestVerified||witness.unlocks||witness.truncated||witness.records.some(x=>Object.hasOwn(x,'value')))throw Error('proof or observer scope mismatch');
     return {stamp:witness.stamp,observed,pc:pc(after),terminal,trace:witness.records,cycles:witness.cycles,exact,stockVerified:false,unlocks:false};
    }finally{guests.forEach(g=>g.free());}
   }""")
   assert result['cycles']=='2001' and result['pc']==49243 and len(result['trace'])==18,result
   assert [x['instructionCycle'] for x in result['trace']]==[4,10,14,21,30,36,40,49,55,59,66,75,81,85,92,99,106,113],result
   assert [x['address'] for x in result['trace']]==['0x3011','0x3012','0x3011','0x3012','0x3011','0x3012','0x3012','0x3070','0x3071','0x3070','0x3071','0x3073','0x3074','0x3073','0x3074','0x3011','0x3112','0x3016'],result
   assert ''.join(x['direction'][0] for x in result['trace'])=='wwrrwwrwwrrwwrrrrr',result
   assert result['stamp']=='SYNTHETIC TEST ONLY' and result['exact'] and not result['stockVerified'] and not result['unlocks'],result
   print(engine,result,flush=True)
  finally:b.close()
 server.shutdown()
