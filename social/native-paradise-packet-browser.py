"""Actual two-browser signed 36-byte full native Paradise diagnostic.
Fixed generated programs only; stock locks untouched."""
import os,socket,struct,sys,threading,uuid
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1];D1=Path(sys.argv[1]).resolve();CANDIDATE=Path(sys.argv[2]).resolve();room=str(uuid.uuid4());cross=os.getenv('TAMA_TEST_CROSS')=='1';fault=os.getenv('TAMA_PACKET_FAULT','none');assert fault in ('none','cancel','truncate','reorder','tamper','byte-reorder','quantum-mismatch')
# Serve only explicit generated fixture code dependencies and reviewed binary.
files={'/qa/candidate.js':CANDIDATE/'pocketpet_wasm.js','/qa/candidate.wasm':CANDIDATE/'normalized.wasm'}
for n in ['paradise-link-room-full-runtime.mjs','paradise-link-quiet.mjs','native-byte-length.mjs','paradise-full-generated-packet.mjs']:
 files['/qa/'+n]=D1/n
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/qa/':raw=b'<!doctype html><meta charset=utf-8><title>Generated native packet link QA</title><h1>SYNTHETIC TEST ONLY</h1><button id=review disabled>Ready generated packet guest</button><button id=cancel disabled>Cancel generated link</button><button id=undo disabled>Restore generated baseline</button>';mime='text/html'
  elif self.path in files:
   path=files[self.path];raw=path.read_bytes();mime='application/wasm' if path.suffix=='.wasm' else 'text/javascript'
  elif self.path in ('/labs/paradise-browser-link/net-wire.mjs','/labs/native-link-diagnostic/session.mjs','/social/peer-proof.mjs'):return super().do_GET()
  else:return self.send_error(404)
  self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as stun,ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 stun.bind(('127.0.0.1',0));stun.settimeout(.2);stop=threading.Event()
 def respond():
  while not stop.is_set():
   try:msg,addr=stun.recvfrom(2048)
   except socket.timeout:continue
   except OSError:return
   if len(msg)<20 or msg[:2]!=b'\x00\x01' or msg[4:8]!=b'\x21\x12\xa4\x42':continue
   port=addr[1]^0x2112;ip=int.from_bytes(socket.inet_aton(addr[0]),'big')^0x2112a442
   stun.sendto(struct.pack('!HHI',0x0101,12,0x2112a442)+msg[8:20]+struct.pack('!HHBBHI',0x20,8,0,1,port,ip),addr)
 threading.Thread(target=respond,daemon=True).start();threading.Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port);url='stun:127.0.0.1:'+str(stun.getsockname()[1]);b=launch_test_browser(p,args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns','--allow-loopback-in-peer-connection']);other=p.webkit.launch(headless=True) if cross else b
 a=b.new_context(service_workers='block').new_page();d=other.new_context(service_workers='block').new_page()
 for page,offer in ((a,True),(d,False)):
  page.goto(origin+'/qa/');page.evaluate("""([url,offer])=>{window.pc=new RTCPeerConnection({iceServers:[{urls:url}]});function bind(c){window.dc=c;c.binaryType='arraybuffer';}if(offer)bind(pc.createDataChannel('generated-native-cpu',{ordered:true}));else pc.ondatachannel=e=>bind(e.channel);}""",[url,offer])
 def gather(page,typ,desc=None):
  page.evaluate("""async ([typ,desc])=>{if(desc)await pc.setRemoteDescription(desc);await pc.setLocalDescription(typ==='offer'?await pc.createOffer():await pc.createAnswer());}""",[typ,desc]);page.wait_for_function("pc.iceGatheringState==='complete'",timeout=20000);result=page.evaluate("pc.localDescription.toJSON()");assert 'a=candidate:' in result['sdp'];return result
 offer=gather(a,'offer');answer=gather(d,'answer',offer);a.evaluate("async desc=>pc.setRemoteDescription(desc)",answer)
 for page in (a,d):
  page.wait_for_function("window.dc?.readyState==='open'",timeout=30000);page.evaluate("""async()=>{window.proofModule=await import('/social/peer-proof.mjs');window.local=await proofModule.generateLocalProof();window.ownId=crypto.randomUUID();}""")
 ids=[page.evaluate('ownId') for page in (a,d)];proofs=[page.evaluate('local.proof') for page in (a,d)]
 for i,page in enumerate((a,d)):
  page.evaluate("""async ([room,peerId,peerProof,role,lane,fault])=>{
   const {GeneratedNativeWireSession}=await import('/labs/native-link-diagnostic/session.mjs'),{openGeneratedParadisePacketGuest}=await import('/qa/paradise-full-generated-packet.mjs');
   const [js,wasm]=await Promise.all(['/qa/candidate.js','/qa/candidate.wasm'].map(async u=>new Uint8Array(await(await fetch(u)).arrayBuffer())));
   window.guest=await openGeneratedParadisePacketGuest({js,wasm,lane});window.baselineToken=guest.checkpoint();window.baselineLCD=guest.lcd();
   window.signedSent=[];window.outbound=[];window.errors=[];window.received=0;window.faulted=false;
   window.auth=proofModule.createPinnedSession({room,ownId,peerId,role,transport:'direct',local,peerProof,peerPublic:await proofModule.verifiedPublic(peerProof),send:raw=>dc.send(raw),owns:()=>dc.readyState==='open'&&(!window.wire||!wire.closed)});
   let startPromise=null,receiveTail=Promise.resolve(),sendTail=Promise.resolve(),early=[];
   const receive=raw=>{receiveTail=receiveTail.then(async()=>{await startPromise;if(!auth.ready()){await auth.handshake(raw);return;}const decoded=await auth.unwrap(raw);const bytes=Uint8Array.from(atob(decoded),x=>x.charCodeAt(0));received++;wire.receive(bytes.buffer);if(wire.closed)dc.close();}).catch(e=>{errors.push(e.message);wire.close('signed native packet frame refused');});};
   dc.onmessage=e=>{if(!startPromise)early.push(e.data);else receive(e.data);};dc.onclose=()=>{if(!wire.closed)wire.close('peer disconnected');};
   window.startAuth=()=>{startPromise=auth.start();for(const raw of early)receive(raw);early=[];};
   const send=bytes=>{const copy=bytes.slice();let outgoing=copy;let attacked=false;
    if(copy[5]===3){outbound.push([...copy.subarray(32)]);
     if(lane===0&&!faulted&&copy.length>33&&['truncate','reorder','tamper','byte-reorder'].includes(fault)){
      faulted=true;attacked=true;
      if(fault==='truncate')outgoing=copy.slice(0,-1);
      else if(fault==='reorder'){outgoing=copy.slice();const dv=new DataView(outgoing.buffer);dv.setUint32(24,dv.getUint32(24)+1);}
      else if(fault==='byte-reorder'){outgoing=copy.slice();[outgoing[32],outgoing[33]]=[outgoing[33],outgoing[32]];}
     }}
    sendTail=sendTail.then(async()=>{let raw=await auth.wrap(btoa(String.fromCharCode(...outgoing)));if(attacked&&fault==='tamper'){const env=JSON.parse(raw);env[2]=(env[2][0]==='A'?'B':'A')+env[2].slice(1);raw=JSON.stringify(env);}signedSent.push({kind:copy[5],raw});dc.send(raw);}).catch(e=>{errors.push(e.message);wire.close('signed native packet send failed');});};
   // Only this generated fixture intentionally fixes native UART cadence to
   // 50 us per pulse; no change to the normal NetWire 1000-us caller.
   window.wire=new GeneratedNativeWireSession({core:guest,profile:fault==='quantum-mismatch'&&lane===1?'default-1000us':'paradise-packet-50us',send,model:'paradise',role,room,onClose:()=>{if(dc.readyState==='open')dc.close();}});
   window.snapshot=()=>({native:guest.inspect(),wireStatus:[...guest.wire_status()],pending:[...guest.wire_pending()],discard:[...guest.wire_discard_status()].map(String),epoch:[...guest.wire_session_epoch()].map(String),phase:wire.phase,completed:wire.completed,closed:wire.closed,reason:wire.reason,received,errors:[...errors]});
  }""",[room,ids[1-i],proofs[1-i],'offer' if i==0 else 'answer',i,fault])
 a.evaluate('startAuth()');d.evaluate('startAuth()');pages=(a,d)
 for page in pages:page.wait_for_function('auth.ready()',timeout=10000)
 baseline=[page.evaluate('snapshot()') for page in pages]
 assert all(page.evaluate('wire.pulse()') is False for page in pages)
 if fault=='quantum-mismatch':
  a.evaluate('wire.start()')
  for page,base in zip(pages,baseline):
   page.wait_for_function('wire.closed',timeout=10000);assert page.evaluate('snapshot().epoch')==base['epoch'] and page.evaluate('guest.matchesCheckpoint(baselineToken)') and page.evaluate('wire.pulse()') is False
   page.evaluate('guest.releaseCheckpoint(baselineToken);guest.free();pc.close()')
  print('Actual signed mismatched generated 50/1000us profile refused before native attach or tick.',flush=True)
  if cross:other.close()
  b.close();stop.set();sys.exit(0)
 a.evaluate('wire.start()');d.wait_for_function('received===1');d.evaluate('wire.start()');a.wait_for_function('received===1')
 for page in pages:
  page.evaluate("""()=>{const b=document.querySelector('#review');b.disabled=false;b.onclick=()=>{window.readyVote=wire.ready();b.disabled=true;};const c=document.querySelector('#cancel');c.disabled=false;c.onclick=()=>wire.close('explicit generated packet cancellation');}""")
 a.locator('#review').click();assert a.evaluate('readyVote') is True;d.wait_for_function('received===2');assert all(page.evaluate('wire.pulse()') is False for page in pages)
 assert [page.evaluate('guest.cpu().cycles') for page in pages]==['0','0']
 d.locator('#review').click();assert d.evaluate('readyVote') is True
 for page in pages:page.wait_for_function("wire.phase==='both-ready'")
 attached=[page.evaluate('snapshot()') for page in pages]
 targets=[[ (0x31+i*37)&255 for i in range(36)],[(0xa6-i*29)&255 for i in range(36)]]
 pre=[p.evaluate('received') for p in pages];expected_steps=19;ran=0
 def stop_and_verify(stage):
  for page in pages:page.wait_for_function('wire.closed',timeout=10000)
  stopped=[page.evaluate('snapshot()') for page in pages]
  for page,row in zip(pages,stopped):
   assert row['pending']==[0,0,0,0] and row['closed'],row
   assert page.evaluate('wire.pulse()') is False and page.evaluate('guest.cpu().cycles')==row['native']['cycles']
  # Restore exact baseline through a fresh native instance. Incomplete packet
  # states may not become displaced checkpoints; only valid complete terminal can.
  for page,base in zip(pages,baseline):
   verdict=page.evaluate("""()=>{const btn=document.querySelector('#undo');btn.disabled=false;btn.onclick=()=>{btn.disabled=true;const previous=guest,terminal=previous.cpu().pc===previous.cpu().terminal;let displacedToken=window.completeToken??null,displacedLCD=window.completeLCD??null;if(!displacedToken){try{displacedToken=previous.checkpoint();displacedLCD=previous.lcd();}catch{}}previous.free();window.guest=previous.rebuild(baselineToken);const restored=guest.inspect(),exact=guest.matchesCheckpoint(baselineToken)&&guest.lcd().every((x,i)=>x===baselineLCD[i]);let displaced=null;if(displacedToken){const redo=guest.rebuild(displacedToken);displaced={native:redo.inspect(),exact:redo.matchesCheckpoint(displacedToken)&&redo.lcd().every((x,i)=>x===displacedLCD[i])};redo.free();guest.releaseCheckpoint(displacedToken);}guest.releaseCheckpoint(baselineToken);window.verdict={exact,restored,terminal,displaced,closed:wire.closed,pulse:wire.pulse()};};}""")
   page.locator('#undo').click();verdict=page.evaluate('verdict')
   assert verdict['exact'] and verdict['restored']==base['native'] and verdict['closed'] and not verdict['pulse'],verdict
   if stage=='none':assert verdict['displaced'] and verdict['displaced']['exact'] and verdict['displaced']['native']['cycles']=='91213',verdict
   else:
    # The still-unadvanced waiting peer may have the unchanged baseline;
    # a partial native packet or corrupt terminal must never be retained.
    if verdict['displaced']:assert verdict['displaced']['exact'] and verdict['displaced']['native']['cycles']=='0',verdict
  return stopped
 for i in range(expected_steps):
  prior=[page.evaluate('guest.cpu().cycles') for page in pages]
  assert a.evaluate('wire.pulse()') is True
  if fault in ('truncate','reorder','tamper'):
   d.wait_for_function('wire.closed',timeout=10000);a.wait_for_function('wire.closed',timeout=10000)
   assert a.evaluate('faulted') and d.evaluate('guest.cpu().cycles')==prior[1]
   stopped=stop_and_verify(fault);assert stopped[1]['native']['cycles']=='0' and stopped[0]['native']['cycles']!='0'
   print('Actual cross-engine signed native packet '+fault+' refused before receiver CPU tick; clean detach and exact baseline rebuild.',flush=True);break
  d.wait_for_function('n=>received===n',arg=pre[1]+i+1);assert d.evaluate('guest.cpu().cycles')==prior[1]
  after_a=a.evaluate('guest.cpu().cycles');assert a.evaluate('wire.pulse()') is False and a.evaluate('guest.cpu().cycles')==after_a
  assert d.evaluate('wire.pulse()') is True
  for page in pages:page.wait_for_function('n=>wire.completed===n',arg=i+1)
  ran=i+1;cycles=[page.evaluate('guest.cpu().cycles') for page in pages];assert cycles[0]==cycles[1],cycles
  if fault=='cancel' and ran==2:
   d.locator('#cancel').click();stopped=stop_and_verify(fault);assert [x['native']['cycles'] for x in stopped]==cycles
   print('Actual cross-engine explicit mid-packet cancellation after '+str(ran)+' matched slices; no further ticks, clean detach and exact baseline native rebuild.',flush=True);break
  if ran==expected_steps:
   rows=[page.evaluate('snapshot()') for page in pages];outbound=[page.evaluate('outbound.flat()') for page in pages]
   assert outbound==targets and all(x['native']['pc']==x['native']['terminal'] and x['native']['cycles']=='91213' and x['native']['consumed']==36 and x['native']['rxAddress']==0x18004000+36 for x in rows),rows
   if fault=='byte-reorder':
    corrupted=targets[0].copy();corrupted[0],corrupted[1]=corrupted[1],corrupted[0]
    assert rows[0]['native']['received']==targets[1] and rows[1]['native']['received']==corrupted and rows[1]['native']['received']!=targets[0],rows
    # A successfully authenticated but semantically corrupt peer cannot count
    # as transfer acceptance. Detach and rebuild; corrupted receiver checkpoint must refuse.
    admissions=[page.evaluate("()=>{try{const token=guest.checkpoint();guest.releaseCheckpoint(token);return true;}catch{return false;}}") for page in pages];assert admissions==[True,False],admissions
    a.locator('#cancel').click()
    # Honest lane reached its exact terminal; unlike the corrupted lane its
    # own native checkpoint can be valid, but neither should be accepted as a pair.
    for page,row in zip(pages,rows):
     page.wait_for_function('wire.closed',timeout=10000);assert page.evaluate('wire.pulse()') is False;closed=page.evaluate('snapshot()');assert closed['pending']==[0,0,0,0] and closed['native']['cycles']==row['native']['cycles'],closed
    for page,base in zip(pages,baseline):
     verdict=page.evaluate("""()=>{const previous=guest;let admitted=false;try{const t=previous.checkpoint();previous.releaseCheckpoint(t);admitted=true;}catch{}previous.free();window.guest=previous.rebuild(baselineToken);const restored=guest.inspect(),exact=guest.matchesCheckpoint(baselineToken)&&guest.lcd().every((x,i)=>x===baselineLCD[i]);guest.releaseCheckpoint(baselineToken);return {admitted,exact,restored};}""")
     assert verdict['exact'] and verdict['restored']==base['native'];assert not verdict['admitted'],verdict
    print('Valid signed byte-reorder reached native SRAM mismatch, pair refused, corrupt checkpoint refused and both baselines restored.',flush=True);break
   assert rows[0]['native']['received']==targets[1] and rows[1]['native']['received']==targets[0],rows
   for before,after in zip(attached,rows):assert after['pending']==[0,0,0,0] and after['wireStatus'][4]==before['wireStatus'][4]+36 and after['wireStatus'][5:]==before['wireStatus'][5:] and after['discard']==before['discard'] and after['epoch'][:2]==before['epoch'][:2],(before,after)
   for page in pages:page.evaluate('window.completeToken=guest.checkpoint();window.completeLCD=guest.lcd()')
   a.locator('#cancel').click();stopped=stop_and_verify('none')
   assert all(x['native']['cycles']=='91213' for x in stopped)
   print('Actual Chromium ↔ Linux WebKit 36-byte signed native packets; 19x50us equal slices, 91213 CPU cycles each, opposite exact SRAM, zero loss/discard and clean queues; exact baseline/displaced native rebuild. Synthetic only.',flush=True);break
 else:raise AssertionError('Packet did not complete bounded run')
 for page in pages:page.evaluate('guest.free();pc.close()')
 if cross:other.close()
 b.close();stop.set()
