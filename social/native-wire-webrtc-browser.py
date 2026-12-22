"""Generated-only actual original native peripheral endpoints over real WebRTC.

Arguments: D1 interactive generated endpoint module and exact compiled software WASM.
No stock firmware, saves, user account, Internet endpoint, or transfer promotion.
"""
import json,os,socket,struct,sys,threading,uuid
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
module=Path(sys.argv[1]).resolve();wasm=Path(sys.argv[2]).resolve()
model=sys.argv[3] if len(sys.argv)>3 else 'ps'
assert model in ('ps','idl','paradise','mylab','fouru','fouruplus','on','id','pluscolor')
plus=model=='pluscolor';nfc=model in ('fouru','fouruplus');rounds=3 if model in ('paradise','mylab') else 2 if model=='id' else 1;total_rounds=1315 if plus else rounds+(0 if nfc else 1)
cross=os.getenv('TAMA_TEST_CROSS')=='1'
signed=os.getenv('TAMA_TEST_SIGNED')=='1';tamper=os.getenv('TAMA_TEST_TAMPER')=='1'
overrun=os.getenv('TAMA_TEST_OVERRUN')=='1'
mismatch=os.getenv('TAMA_TEST_MISMATCH')=='1';labpair=os.getenv('TAMA_TEST_LAB_PAIR')=='1';room=str(uuid.uuid4());assert not labpair or model=='mylab' and not mismatch
assert not overrun or signed and model in ('ps','idl') and not mismatch and not tamper and not labpair
files={'/qa/endpoint.mjs':module,'/qa/endpoint.wasm':wasm}
other_wasm=os.getenv('TAMA_TEST_REMOTE_WASM');other_module=os.getenv('TAMA_TEST_REMOTE_MODULE')
if other_wasm:files['/qa/endpoint-other.wasm']=Path(other_wasm).resolve()
if other_module:files['/qa/endpoint-other.mjs']=Path(other_module).resolve()
if plus and mismatch:assert other_module and other_wasm, 'Plus Color mismatch requires the independent iD L module and WASM'
# Explicit relative test dependencies only; no arbitrary local file serving.
for name in ('native-byte-length.mjs',):
 path=module.parent/name
 if path.is_file():files['/qa/'+name]=path
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/qa/':
   raw=b'<!doctype html><meta charset=utf-8><title>Generated native link QA</title>'
   self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw);return
  if self.path in files:
   path=files[self.path];raw=path.read_bytes();self.send_response(200);self.send_header('Content-Type','application/wasm' if path.suffix=='.wasm' else 'text/javascript');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw);return
  if self.path in ('/labs/paradise-browser-link/net-wire.mjs','/labs/native-link-diagnostic/session.mjs','/social/peer-proof.mjs'):
   return super().do_GET()
  self.send_error(404)
with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as stun,ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 stun.bind(('127.0.0.1',0));stun.settimeout(.2);stop=threading.Event();requests=[]
 def respond():
  while not stop.is_set():
   try:msg,addr=stun.recvfrom(2048)
   except socket.timeout:continue
   except OSError:return
   if len(msg)<20 or msg[:2]!=b'\x00\x01' or msg[4:8]!=b'\x21\x12\xa4\x42':continue
   requests.append(addr);port=addr[1]^0x2112;ip=int.from_bytes(socket.inet_aton(addr[0]),'big')^0x2112a442
   attr=struct.pack('!HHBBHI',0x20,8,0,1,port,ip)
   stun.sendto(struct.pack('!HHI',0x0101,len(attr),0x2112a442)+msg[8:20]+attr,addr)
 threading.Thread(target=respond,daemon=True).start();threading.Thread(target=server.serve_forever,daemon=True).start()
 origin='http://127.0.0.1:'+str(server.server_port);url='stun:127.0.0.1:'+str(stun.getsockname()[1])
 b=launch_test_browser(p,args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns','--allow-loopback-in-peer-connection']);other=p.webkit.launch(headless=True) if cross else b
 c1=b.new_context(service_workers='block');c2=other.new_context(service_workers='block');a=c1.new_page();d=c2.new_page()
 for page,offer in ((a,True),(d,False)):
  page.goto(origin+'/qa/')
  page.evaluate("""([url,offer])=>{window.pc=new RTCPeerConnection({iceServers:[{urls:url}]});window.received=0;window.errors=[];window.outbound=[];window.signedSent=[];function bind(c){window.dc=c;c.binaryType='arraybuffer';c.onmessage=e=>{received++;try{wire.receive(e.data);if(wire.closed)c.close();}catch(err){errors.push(err.message);c.close();}};c.onclose=()=>{try{window.wire?.close('peer disconnected');}catch(err){errors.push(err.message);}};}if(offer)bind(pc.createDataChannel('generated-native-wire',{ordered:true}));else pc.ondatachannel=e=>bind(e.channel);}""",[url,offer])
 def gather(page,typ,desc=None):
  page.evaluate("""async ([typ,desc])=>{if(desc)await pc.setRemoteDescription(desc);await pc.setLocalDescription(typ==='offer'?await pc.createOffer():await pc.createAnswer());}""",[typ,desc]);page.wait_for_function("pc.iceGatheringState==='complete'",timeout=20000);return page.evaluate("pc.localDescription.toJSON()")
 offer=gather(a,'offer');assert 'a=candidate:' in offer['sdp'], 'No ICE candidate'
 answer=gather(d,'answer',offer);assert 'a=candidate:' in answer['sdp'];a.evaluate("async desc=>pc.setRemoteDescription(desc)",answer)
 if signed:
  for page in (a,d):
   page.wait_for_function("window.dc?.readyState==='open'",timeout=30000)
   page.evaluate('''async()=>{window.proofModule=await import('/social/peer-proof.mjs');window.localProof=await proofModule.generateLocalProof();window.ownId=crypto.randomUUID();}''')
  ids=[a.evaluate('ownId'),d.evaluate('ownId')];proofs=[a.evaluate('localProof.proof'),d.evaluate('localProof.proof')]
  for index,page in enumerate((a,d)):
   page.evaluate('''async ([room,peerId,peerProof,role])=>{
    window.auth=proofModule.createPinnedSession({room,ownId,peerId,role,transport:'direct',local:localProof,peerProof,peerPublic:await proofModule.verifiedPublic(peerProof),send:raw=>dc.send(raw),owns:()=>dc.readyState==='open'&&(!window.wire||!wire.closed)});
    let startPromise=null,receiveTail=Promise.resolve(),sendTail=Promise.resolve(),early=[];
    const process=raw=>{receiveTail=receiveTail.then(async()=>{await startPromise;if(!auth.ready()){await auth.handshake(raw);return;}const decoded=await auth.unwrap(raw);const bytes=Uint8Array.from(atob(decoded),x=>x.charCodeAt(0));received++;if(!window.wire)throw Error('Native diagnostic not initialized');wire.receive(bytes.buffer);if(wire.closed)dc.close();}).catch(e=>{errors.push(e.message);if(window.wire)wire.close('signed frame refused');else dc.close();});};
    dc.onmessage=e=>{if(!startPromise)early.push(e.data);else process(e.data);};
    window.startAuth=()=>{startPromise=auth.start();for(const raw of early)process(raw);early=[];};
    window.sendSigned=bytes=>{const copy=bytes.slice();sendTail=sendTail.then(async()=>{const raw=await auth.wrap(btoa(String.fromCharCode(...copy)));signedSent.push({kind:copy[5],raw});dc.send(raw);}).catch(e=>{errors.push(e.message);wire.close('signed send failed');});};
   }''',[room,ids[1-index],proofs[1-index],'offer' if index==0 else 'answer'])
  a.evaluate('startAuth()');d.evaluate('startAuth()')
  for page in (a,d):page.wait_for_function('auth.ready()',timeout=10000)
 remote_model='paradise' if labpair else ({'ps':'idl','idl':'ps','paradise':'mylab','mylab':'paradise','fouru':'fouruplus','fouruplus':'fouru','on':'ps','id':'idl','pluscolor':'idl'}[model] if mismatch else model)
 for page,role,chosen,peer_model in ((a,'offer',model,remote_model),(d,'answer',remote_model,model)):
  page.wait_for_function("window.dc?.readyState==='open'",timeout=30000)
  page.evaluate("""async ([model,role,room,peerModel,labpair,otherWasm,otherModule])=>{
   const endpoint=await import(otherModule?'/qa/endpoint-other.mjs':'/qa/endpoint.mjs'),{GeneratedNativeWireSession}=await import('/labs/native-link-diagnostic/session.mjs');const open=endpoint.openGeneratedColorIrEndpoint??endpoint.openGeneratedParadiseUartEndpoint??endpoint.openGeneratedNfcEndpoint??endpoint.openGeneratedMeetsIrEndpoint??endpoint.openGeneratedIdIrEndpoint??endpoint.openGeneratedPlusIrEndpoint;
   const binary=new Uint8Array(await (await fetch(otherWasm?'/qa/endpoint-other.wasm':'/qa/endpoint.wasm')).arrayBuffer());
   window.ep=await open({binary,model});
   let attached=false,localTurn=null;
   window.wire=new GeneratedNativeWireSession({model,role,room,peerModel:labpair?peerModel:model,allowLabPair:labpair,core:{
    wire_clear(){if(!attached){attached=ep.connect();return attached;}const cleared=ep.disconnect();attached=false;return cleared==='clean';},
    tick(n){if(!ep.advance(n))throw Error('Native peripheral advance refused');},
    wire_take(){const got=ep.take();if(got?.bytes){localTurn=got.turn;return got.bytes;}return got??new Uint8Array(0);},
    wire_rx(bytes){if(model==='pluscolor')return bytes.length===4&&ep.offer(bytes);if(bytes.length!==1)return false;return model==='fouru'||model==='fouruplus'?localTurn!==null&&ep.offer(localTurn,bytes):ep.offer(bytes[0])!==false;}
   },send:bytes=>{outbound.push(bytes.slice());if(window.sendSigned)sendSigned(bytes);else dc.send(bytes);},onClose:()=>{if(dc.readyState==='open')dc.close();}});
   window.snapshot=()=>({cycles:Number(ep.cycles()),completed:wire.completed,closed:wire.closed,phase:wire.phase,reason:wire.reason,nativeState:ep.state(),received,errors:[...errors]});
  }""",[chosen,role,room,peer_model,labpair,bool(other_wasm and role=='answer'),bool(other_module and role=='answer')])
 # Model/session/role hello and two explicit ready votes precede native attach.
 basea=a.evaluate('snapshot()')['cycles'];based=d.evaluate('snapshot()')['cycles']
 assert a.evaluate('wire.pulse()') is False and d.evaluate('wire.pulse()') is False
 a.evaluate('wire.start()')
 if mismatch:
  d.wait_for_function('wire.closed');assert d.evaluate('wire.reason')=='wrong diagnostic version, model, peer role or room'
  assert d.evaluate('received')==1
  for page,base in ((a,basea),(d,based)):
   page.wait_for_function('wire.closed');assert page.evaluate('snapshot()')['cycles']==base;assert page.evaluate('snapshot()')['nativeState']=='detached';assert page.evaluate('wire.pulse()') is False
  print('SYNTHETIC TEST ONLY: wrong-model WebRTC peers refused before native attach or any peripheral ticks.',flush=True)
  if cross:other.close()
  b.close();stop.set();raise SystemExit(0)
 d.evaluate('wire.start()')
 for page in (a,d):page.wait_for_function("wire.phase==='reviewed'")
 assert a.evaluate('wire.ready()') is True;d.wait_for_function('received===2')
 assert a.evaluate('wire.pulse()') is False and d.evaluate('wire.pulse()') is False
 assert a.evaluate('snapshot()')['cycles']==basea and d.evaluate('snapshot()')['cycles']==based
 assert d.evaluate('wire.ready()') is True
 for page in (a,d):page.wait_for_function("wire.phase==='both-ready'")
 ra=a.evaluate('received');rd=d.evaluate('received')
 # Both instances contain generated MMIO bytes, never real game data.
 basea=a.evaluate('snapshot()')['cycles'];based=d.evaluate('snapshot()')['cycles']
 if overrun:
  assert a.evaluate('ep.writeGuest(0x31)') is True
  faultRound=None
  for index in range(30):
   if index==1:assert a.evaluate('ep.writeGuest(0x32)') is True
   assert a.evaluate('wire.pulse()') is True
   d.wait_for_function('n=>received===n',arg=rd+index+1)
   result=d.evaluate('wire.pulse()')
   if not result:
    faultRound=index+1;break
   for page in (a,d):page.wait_for_function('n=>wire.completed===n',arg=index+1)
  assert faultRound is not None and 21<=faultRound<=25,faultRound
  for page in (a,d):page.wait_for_function('wire.closed')
  s1=a.evaluate('snapshot()');s2=d.evaluate('snapshot()');assert s2['nativeState']=='discard-required',s2;assert 'native' in s2['reason'],s2
  assert a.evaluate('wire.pulse()') is False and d.evaluate('wire.pulse()') is False
  assert a.evaluate('snapshot()')['cycles']==s1['cycles'] and d.evaluate('snapshot()')['cycles']==s2['cycles']
  print(('Chromium ↔ Linux WebKit' if cross else LABEL)+': '+model+' signed two-peer unread native RX overrun quarantined at round '+str(faultRound)+'; both sessions closed, no further cycles. SYNTHETIC TEST ONLY, no stock acceptance.',flush=True)
  for page in (a,d):page.evaluate('ep.free();pc.close()')
  if cross:other.close()
  b.close();stop.set();raise SystemExit(0)
 if plus:
  for page in (a,d):
   assert page.evaluate('''()=>{window.baseline=ep.readGuest();return (baseline&32)!==0&&ep.writeGuest(true)&&ep.advance(800)&&ep.writeGuest(false);}''')
  basea=a.evaluate('snapshot()')['cycles'];based=d.evaluate('snapshot()')['cycles']
  assert basea==based==800
  assert a.evaluate('wire.pulse()') is True;d.wait_for_function('n=>received===n',arg=rd+1)
  assert a.evaluate('snapshot()')['cycles']==1800 and d.evaluate('snapshot()')['cycles']==800
  assert a.evaluate('wire.pulse()') is False
  for page in (a,d):
   page.evaluate('''target=>{window.pulseSamples={};window.loopDone=false;window.loopError=null;const selected=new Set([1,3,4,1309,1310,1313,1314,1315]);let last=-1;
    function sample(){const n=wire.completed;if(n===last)return;last=n;if(selected.has(n))pulseSamples[n]={cycles:Number(ep.cycles()),gpio:ep.readGuest()};}
    (async()=>{while(!wire.closed&&wire.completed<target){sample();wire.pulse();await new Promise(r=>setTimeout(r,0));}sample();if(wire.closed||wire.completed!==target)throw Error('native pulse rendezvous interrupted');loopDone=true;})().catch(e=>{loopError=e.message;loopDone=true;});}''',total_rounds)
  for page in (a,d):
   page.wait_for_function('loopDone',timeout=120000)
   assert page.evaluate('loopError') is None
   samples=page.evaluate('pulseSamples');baseline=page.evaluate('baseline')
   for step in (1,3,4,1309,1314,1315):assert samples[str(step)]==dict(cycles=800+step*1000,gpio=baseline),samples
   for step in (1310,1313):assert samples[str(step)]==dict(cycles=800+step*1000,gpio=baseline&~32),samples
   assert page.evaluate('''()=>outbound.filter(f=>f[5]===3&&f.length>32).map(f=>[...f.slice(32)])''')==[[255,255,40,0]]
  print('Plus Color exact four-byte native carrier pulse, 1315 synchronized rounds, observed demodulated low/high at modeled cycle windows, no other GPIO bit changes.',flush=True)
 else:
  assert a.evaluate('ep.writeGuest(0x31)') is True;assert d.evaluate('ep.writeGuest(0xa6)') is True
  if nfc:assert a.evaluate('ep.startGuest()') is True and d.evaluate('ep.startGuest()') is True
  for index in range(total_rounds):
   assert a.evaluate('wire.pulse()') is True
   d.wait_for_function('n=>received===n',arg=rd+index+1)
   assert a.evaluate('snapshot()')['cycles']==basea+(index+1)*1000 and d.evaluate('snapshot()')['cycles']==based+index*1000
   assert a.evaluate('wire.pulse()') is False and a.evaluate('snapshot()')['cycles']==basea+(index+1)*1000
   assert d.evaluate('wire.pulse()') is True
   for page in (a,d):page.wait_for_function('n=>wire.completed===n',arg=index+1)
   if index<total_rounds-1:
    assert a.evaluate('ep.readGuest()') is None and d.evaluate('ep.readGuest()') is None
  assert a.evaluate('ep.readGuest()')==0xa6 and d.evaluate('ep.readGuest()')==0x31
  assert a.evaluate('snapshot()')['cycles']==basea+total_rounds*1000 and d.evaluate('snapshot()')['cycles']==based+total_rounds*1000
 # Replay exact prior sequence over actual channel. Receiver closes and peer
 # clears, and no further generated native cycles may be advanced.
 if signed:
  if tamper:a.evaluate('''()=>{const envelope=JSON.parse(signedSent.find(x=>x.kind===3).raw);envelope[2]=(envelope[2][0]==='A'?'B':'A')+envelope[2].slice(1);dc.send(JSON.stringify(envelope));}''')
  else:a.evaluate('dc.send(signedSent.find(x=>x.kind===3).raw)')
 else:a.evaluate('dc.send(outbound.find(frame=>frame[5]===3))')
 for page in (a,d):page.wait_for_function('wire.closed');assert page.evaluate('wire.pulse()') is False
 assert a.evaluate('snapshot()')['cycles']==basea+total_rounds*1000 and d.evaluate('snapshot()')['cycles']==based+total_rounds*1000
 for page in (a,d):
  info=page.evaluate('snapshot()');assert (not info['errors'] if not tamper else all('Signed message refused' in e for e in info['errors'])),info;page.evaluate('ep.free();pc.close()')
 if signed and tamper:print('Generated signed frame tamper rejected before native delivery.',flush=True)
 label='Chromium ↔ Linux WebKit' if cross else LABEL
 print(label,model+' ↔ '+remote_model,('signed pinned' if signed else 'ordered unverified generated-peer'),('SYNTHETIC TEST ONLY: two actual native peripheral endpoints exchanged the same generated four-byte carrier-pulse descriptor both ways over live WebRTC DataChannel; exact model-pair' if plus else 'SYNTHETIC TEST ONLY: two actual native peripheral endpoints exchanged opposite generated bytes over live WebRTC DataChannel; exact model-pair')+' and explicit two-sided readiness gates, exact 1000-cycle rendezvous pause, native RX at its modeled timing, replay closed both, no further ticks. No stock game, transfer gate, Internet NAT or physical phone.',flush=True)
 if cross:other.close()
 b.close();stop.set()
