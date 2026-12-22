"""Actual pinned signed T18 generated toy UART v8 WebRTC cross-engine."""
import hashlib,os,pathlib,runpy,socket,struct,subprocess,tempfile,threading,uuid
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from browser_test_engine import launch_test_browser
HERE=pathlib.Path(__file__).resolve().parent
h=runpy.run_path(str(HERE/'native-meets-toy-cpu-review.py'))
source_tree,ROM,TERMINAL=h['source_tree'],h['ROM'],h['TERMINAL']
ZIG=os.environ.get('ZIG','/tmp/tama-zig/ziglang/zig')
assert subprocess.check_output([ZIG,'version'],text=True).strip()=='0.15.2'
with tempfile.TemporaryDirectory() as d:
 tmp=pathlib.Path(d);src=source_tree(tmp);binary=tmp/'candidate.wasm'
 names=('pp_web_on_save_size','pp_web_on_save','pp_web_on_frame','pp_d2_toy_open','pp_d2_toy_start','pp_d2_toy_tick','pp_d2_toy_cycles','pp_d2_toy_tx_deadline','pp_d2_toy_byte_cycles','pp_d2_toy_rx_cycle','pp_d2_toy_txn','pp_d2_toy_waiting','pp_d2_toy_consumed','pp_d2_toy_native_rx_count','pp_d2_toy_take','pp_d2_toy_offer','pp_d2_toy_checkpoint_size','pp_d2_toy_capture','pp_d2_toy_restore','pp_d2_toy_alloc','pp_d2_toy_free','tg18_d2_toy_register_offset','tg18_d2_toy_register_count_offset')
 subprocess.run([ZIG,'cc','-target','wasm32-wasi','-mexec-model=reactor','-O2','-DT18_HOLE_IX','-DT18_LINK','-Wl,-z,stack-size=1048576','-Wl,--strip-all',*['-Wl,--export='+n for n in names],*src,'-o',str(binary)],check=True,env={**os.environ,'ZIG_GLOBAL_CACHE_DIR':str(tmp/'global'),'ZIG_LOCAL_CACHE_DIR':str(tmp/'local')})
 payload=binary.read_bytes();params={'firmwareSha':hashlib.sha256(ROM).hexdigest(),'wasmSha':hashlib.sha256(payload).hexdigest(),'terminal':TERMINAL}
 routes={'/':('text/html',b'<meta charset=utf-8><title>Generated native T18 signed toy cable</title><button id=ready disabled>Review and Ready</button><button id=start disabled>Start native diagnostic</button><button id=cancel disabled>Cancel link</button><button id=undo disabled>Restore baseline</button>'),'/candidate.wasm':('application/wasm',payload),'/generated.bin':('application/octet-stream',ROM),'/v8.mjs':('text/javascript',(HERE/'native-meets-toy-signed-v8.mjs').read_bytes()),'/peer-proof.mjs':('text/javascript',(HERE/'peer-proof.mjs').read_bytes())}
 class Handler(BaseHTTPRequestHandler):
  def do_GET(self):
   path=urlsplit(self.path).path
   if path not in routes:self.send_error(404);return
   mime,data=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
  def log_message(self,*_):pass
 with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as stun,ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
  stun.bind(('127.0.0.1',0));stun.settimeout(.2);stop=threading.Event()
  def respond():
   while not stop.is_set():
    try:msg,addr=stun.recvfrom(2048)
    except socket.timeout:continue
    except OSError:return
    if len(msg)<20 or msg[:2]!=b'\x00\x01' or msg[4:8]!=b'\x21\x12\xa4\x42':continue
    port=addr[1]^0x2112;ip=int.from_bytes(socket.inet_aton(addr[0]),'big')^0x2112a442
    stun.sendto(struct.pack('!HHI',0x0101,12,0x2112a442)+msg[8:20]+struct.pack('!HHBBHI',0x20,8,0,1,port,ip),addr)
  threading.Thread(target=respond,daemon=True).start();threading.Thread(target=server.serve_forever,daemon=True).start()
  origin='http://127.0.0.1:'+str(server.server_port);url='stun:127.0.0.1:'+str(stun.getsockname()[1])
  chromium=launch_test_browser(p,args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns','--allow-loopback-in-peer-connection']);webkit=p.webkit.launch(headless=True)
  for fault in os.getenv('TAMA_T18_V8_CASES','none,cancel,profile-mismatch,corrupt,timing-mismatch').split(','):
   room=str(uuid.uuid4());contexts=[chromium.new_context(service_workers='block'),webkit.new_context(service_workers='block')];pages=[ctx.new_page() for ctx in contexts];a,b=pages
   try:
    for lane,page in enumerate(pages):
     page.goto(origin+'/');page.evaluate("""([url,lane])=>{window.pc=new RTCPeerConnection({iceServers:[{urls:url}]});const bind=c=>{window.dc=c;c.binaryType='arraybuffer';};if(lane===0)bind(pc.createDataChannel('generated-t18-v8',{ordered:true}));else pc.ondatachannel=e=>bind(e.channel);}""",[url,lane])
    def gather(page,typ,desc=None):
     page.evaluate("""async ([typ,desc])=>{if(desc)await pc.setRemoteDescription(desc);await pc.setLocalDescription(typ==='offer'?await pc.createOffer():await pc.createAnswer());}""",[typ,desc]);page.wait_for_function("pc.iceGatheringState==='complete'",timeout=20000);return page.evaluate("pc.localDescription.toJSON()")
    offer=gather(a,'offer');answer=gather(b,'answer',offer);a.evaluate("async desc=>pc.setRemoteDescription(desc)",answer)
    for page in pages:
     page.wait_for_function("window.dc?.readyState==='open'",timeout=30000)
     page.evaluate("""async()=>{window.proof=await import('/peer-proof.mjs');window.local=await proof.generateLocalProof();window.id=crypto.randomUUID();}""")
    ids=[q.evaluate('id') for q in pages];proofs=[q.evaluate('local.proof') for q in pages]
    for lane,page in enumerate(pages):
     page.evaluate("""async ([params,room,peerId,peerProof,lane,fault])=>{
      const {generatedFactory,createV8}=await import('/v8.mjs');window.factory=await generatedFactory(params);window.guest=await factory(lane);guest.tick(50);window.base={data:await guest.checkpoint(),state:guest.capture(),cycles:String(guest.cycles())};
      window.auth=proof.createPinnedSession({room,ownId:id,peerId,role:lane===0?'offer':'answer',transport:'direct',local,peerProof,peerPublic:await proof.verifiedPublic(peerProof),send:raw=>dc.send(raw),owns:()=>dc.readyState==='open'});
      let startPromise=null,receiveTail=Promise.resolve(),sendTail=Promise.resolve(),early=[];window.received=[];window.errors=[];
      const receive=raw=>{receiveTail=receiveTail.then(async()=>{await startPromise;if(!auth.ready()){await auth.handshake(raw);return;}const decoded=await auth.unwrap(raw);received.push(JSON.parse(decoded).kind);wire.receive(decoded);}).catch(e=>{errors.push(e.message);wire.cancel();});};
      dc.onmessage=e=>{if(!startPromise)early.push(e.data);else receive(e.data);};
      window.startAuth=()=>{startPromise=auth.start();for(const raw of early)receive(raw);early=[];};
      const send=raw=>{sendTail=sendTail.then(async()=>{if(fault==='profile-mismatch'&&lane===0&&JSON.parse(raw).kind==='hello')raw=JSON.stringify({...JSON.parse(raw),profile:'wrong'});if(['corrupt','timing-mismatch'].includes(fault)&&lane===0&&JSON.parse(raw).kind==='packet'){const f=JSON.parse(raw);if(fault==='corrupt')f.bytes[0]^=1;else f.barrier=String(Number(f.barrier)+8);raw=JSON.stringify(f);}const out=await auth.wrap(raw);dc.send(out);}).catch(e=>{errors.push(e.message);});};
      window.wire=createV8({guest,room,lane,send});
      window.snapshot=()=>({phase:wire.phase,closed:wire.closed,cycle:String(guest.cycles()),barrier:wire.barrier,reason:wire.reason,info:guest.inspect(),received:[...received],errors:[...errors]});
      for(const [id,func] of [['ready',()=>wire.ready()],['start',()=>wire.startNative()],['cancel',()=>wire.cancel()]]){const button=document.getElementById(id);button.disabled=false;button.onclick=()=>{window[id+'Result']=func();button.disabled=true;};}
      document.getElementById('undo').onclick=async()=>{try{const fresh=await factory(lane);await fresh.restore(base.data);window.undoOK=fresh.compare(fresh.capture(),base.state)&&String(fresh.cycles())===base.cycles;fresh.free();}catch(e){window.undoError=e.message;window.undoOK=false;}};
     }""",[params,room,ids[1-lane],proofs[1-lane],lane,fault])
    a.evaluate('startAuth()');b.evaluate('startAuth()')
    for q in pages:q.wait_for_function('auth.ready()',timeout=10000)
    a.evaluate('wire.hello()');b.evaluate('wire.hello()')
    basecycles=[q.evaluate('base.cycles') for q in pages]
    if fault=='profile-mismatch':
     for q in pages:q.wait_for_function('wire.closed');assert q.evaluate('wire.pulse()') is False
     assert [q.evaluate('String(guest.cycles())') for q in pages]==basecycles
     assert all(q.evaluate('guest.inspect().quiet&&guest.inspect().consumed===0') for q in pages)
     for q in pages:
      q.evaluate("document.getElementById('undo').disabled=false");q.locator('#undo').click();q.wait_for_function('typeof undoOK==="boolean"');assert q.evaluate('undoOK')
     print('Chromium↔Linux WebKit signed v8 incompatible profile rejected before either native CPU advanced; same-lane baseline restored.',flush=True)
     continue
    for q in pages:q.wait_for_function('received.includes("hello")')
    a.locator('#ready').click();b.wait_for_function('received.includes("ready")')
    assert all(q.evaluate('wire.pulse()') is False for q in pages)
    b.locator('#ready').click()
    for q in pages:q.wait_for_function('wire.phase==="ready"');assert q.evaluate('wire.pulse()') is False
    assert [q.evaluate('String(guest.cycles())') for q in pages]==basecycles
    a.locator('#start').click();b.wait_for_function('received.includes("start")')
    assert all(q.evaluate('wire.pulse()') is False for q in pages)
    assert [q.evaluate('String(guest.cycles())') for q in pages]==basecycles
    b.locator('#start').click()
    for q in pages:q.wait_for_function('wire.phase==="tx"')
    held_b=b.evaluate('String(guest.cycles())')
    for i in range(20):
     a.evaluate('wire.pulse()')
     if a.evaluate('wire.barrier!==null'):break
    else:raise AssertionError('A TX ready')
    b.wait_for_function('received.includes("packet")')
    if fault in ('corrupt','timing-mismatch'):
     for q in pages:q.wait_for_function('wire.closed');assert q.evaluate('wire.pulse()') is False
     assert b.evaluate('String(guest.cycles())')==held_b and all(q.evaluate('guest.inspect().consumed===0') for q in pages)
     assert all(q.evaluate('async()=>{try{await guest.checkpoint();return false;}catch{return true;}}') for q in pages)
     for q in pages:
      q.evaluate("document.getElementById('undo').disabled=false");q.locator('#undo').click();q.wait_for_function('typeof undoOK==="boolean"');assert q.evaluate('undoOK')
     print('Chromium↔Linux WebKit signed v8 '+fault+' native packet rejected before either receiver consumed any byte; pending native checkpoint refused; same-lane baseline restored.',flush=True)
     continue
    held_a=a.evaluate('String(guest.cycles())');assert b.evaluate('String(guest.cycles())')==held_b and a.evaluate('wire.pulse()') is False and a.evaluate('String(guest.cycles())')==held_a
    for i in range(20):
     b.evaluate('wire.pulse()')
     if b.evaluate('wire.barrier!==null'):break
    else:raise AssertionError('B TX ready')
    for q in pages:q.wait_for_function('wire.phase==="rx"');assert q.evaluate('String(guest.cycles())===wire.barrier')
    for q in pages:q.evaluate('wire.pulse()');assert q.evaluate('guest.inspect().consumed')==1
    if fault=='cancel':
     before=[q.evaluate('String(guest.cycles())') for q in pages];b.locator('#cancel').click()
     for q in pages:
      q.wait_for_function('wire.closed');assert q.evaluate('wire.pulse()') is False
      assert q.evaluate('async()=>{try{await guest.checkpoint();return false;}catch{return true;}}')
     assert [q.evaluate('String(guest.cycles())') for q in pages]==before
    else:
     for i in range(30):
      for q in pages:q.evaluate('wire.pulse()')
      if all(q.evaluate('wire.phase==="complete"') for q in pages):break
     else:raise AssertionError('native complete')
     rows=[q.evaluate('snapshot()') for q in pages]
     expected=[[0x47,0xd2,0x95,0xb0],[0xa5,0x3c,0x81,0x6e]]
     for lane,r in enumerate(rows):
      z=r['info'];assert z['received']==expected[lane] and z['pc']==TERMINAL and z['quiet'] and z['waiting']==z['nativeRx']==0 and z['consumed']==4 and not r['errors'],r
      ticks=list(map(int,z['ticks']));assert all(y-x>=5120 for x,y in zip(ticks,ticks[1:]))
     for q in pages:
      assert q.evaluate("""async()=>{window.displaced={data:await guest.checkpoint(),state:guest.capture()};const fresh=await factory(guest.lane);try{await fresh.restore(displaced.data);return fresh.compare(fresh.capture(),displaced.state);}finally{fresh.free();}}""")
     a.locator('#cancel').click()
     for q in pages:q.wait_for_function('wire.closed')
    for q in pages:
     q.evaluate("document.getElementById('undo').disabled=false");q.locator('#undo').click();q.wait_for_function('typeof undoOK==="boolean"');assert q.evaluate('undoOK'),q.evaluate('window.undoError??null')
     if fault=='none':assert q.evaluate("async()=>{const fresh=await factory(guest.lane);try{await fresh.restore(displaced.data);return fresh.compare(fresh.capture(),displaced.state);}finally{fresh.free();}}")
    print('Chromium↔Linux WebKit signed v8',fault,'actual generated T18 UART two distinct 4-byte packets; Ready+Start votes, native pause, RX pace, exact canonical native rollback',('partial cancel' if fault=='cancel' else rows),flush=True)
   finally:
    for ctx in contexts:ctx.close()
  chromium.close();webkit.close();stop.set();server.shutdown()
