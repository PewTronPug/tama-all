"""Actual signed cross-engine original 4MiB iD native packet diagnostics.
Fixed generated program only; stock locks untouched."""
import os,socket,struct,sys,threading,uuid
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1];D1=Path(sys.argv[1]).resolve();room=str(uuid.uuid4());cross=os.getenv('TAMA_TEST_CROSS')=='1';fault=os.getenv('TAMA_ID_FAULT','none');label='Chromium ↔ Linux WebKit' if cross else LABEL;assert fault in ('none','cancel','corrupt','model-mismatch','quantum-mismatch')
# Serve only explicit generated fixture code dependencies and reviewed binary.
files={'/qa/'+n:D1/n for n in ('id-stock-native.mjs','id-stock-native.wasm','native-byte-length.mjs')}
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/qa/':raw=b'<!doctype html><meta charset=utf-8><title>Generated original iD packet link QA</title><h1>SYNTHETIC TEST ONLY</h1><button id=review disabled>Ready generated packet guest</button><button id=nativeStart disabled>Start native packet guest</button><button id=cancel disabled>Cancel generated link</button><button id=undo disabled>Restore generated baseline</button>';mime='text/html'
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
   const {GeneratedNativeWireSession}=await import('/labs/native-link-diagnostic/session.mjs'),{openGeneratedOriginalIdPeer}=await import('/qa/id-stock-native.mjs');
   const binary=new Uint8Array(await(await fetch('/qa/id-stock-native.wasm')).arrayBuffer());
   window.guest=await openGeneratedOriginalIdPeer({binary,lane});window.baseline={cycles:String(guest.cycles()),frame:guest.frame(),token:await guest.checkpoint(),inspect:await guest.inspect()};
   window.outbound=[];window.errors=[];window.received=0;window.faulted=false;
   window.auth=proofModule.createPinnedSession({room,ownId,peerId,role,transport:'direct',local,peerProof,peerPublic:await proofModule.verifiedPublic(peerProof),send:raw=>dc.send(raw),owns:()=>dc.readyState==='open'&&(!window.wire||!wire.closed)});
   let startPromise=null,receiveTail=Promise.resolve(),sendTail=Promise.resolve(),early=[];
   const receive=raw=>{receiveTail=receiveTail.then(async()=>{await startPromise;if(!auth.ready()){await auth.handshake(raw);return;}const decoded=await auth.unwrap(raw);const bytes=Uint8Array.from(atob(decoded),x=>x.charCodeAt(0));received++;wire.receive(bytes.buffer);if(wire.closed)dc.close();}).catch(e=>{errors.push(e.message);wire.close('signed original iD frame refused');});};
   dc.onmessage=e=>{if(!startPromise)early.push(e.data);else receive(e.data);};dc.onclose=()=>{if(!wire.closed)wire.close('peer disconnected');};
   window.startAuth=()=>{startPromise=auth.start();for(const raw of early)receive(raw);early=[];};
   const send=bytes=>{const copy=bytes.slice();let outgoing=copy;
    if(lane===0&&fault==='model-mismatch'&&copy[5]===1){outgoing=copy.slice();outgoing[6]=12;faulted=true;}
    if(copy[5]===3){outbound.push([...copy.subarray(32)]);if(lane===0&&!faulted&&copy.length>32&&fault==='corrupt'){faulted=true;outgoing=copy.slice();outgoing[32]^=1;}}
    sendTail=sendTail.then(async()=>{const raw=await auth.wrap(btoa(String.fromCharCode(...outgoing)));dc.send(raw);}).catch(e=>{errors.push(e.message);wire.close('signed original iD send failed');});};
   window.wire=new GeneratedNativeWireSession({core:guest,profile:fault==='quantum-mismatch'&&lane===1?'default-1000us':'original-id-packet-512cycles',send,model:'id',role,room,onClose:()=>{if(dc.readyState==='open')dc.close();}});
   window.snapshot=()=>({model:guest.model,cycles:String(guest.cycles()),stats:guest.stats(),state:guest.state(),phase:wire.phase,completed:wire.completed,closed:wire.closed,reason:wire.reason,received,errors:[...errors]});
  }""",[room,ids[1-i],proofs[1-i],'offer' if i==0 else 'answer',i,fault])
 a.evaluate('startAuth()');d.evaluate('startAuth()');pages=(a,d)
 for page in pages:page.wait_for_function('auth.ready()',timeout=10000)
 if fault in ('model-mismatch','quantum-mismatch'):
  a.evaluate('wire.start()')
  for page in pages:
   page.wait_for_function('wire.closed',timeout=10000);row=page.evaluate('snapshot()');assert row['cycles']=='1024' and row['state']=='detached' and page.evaluate('wire.pulse()') is False,row
   assert page.evaluate('guest.matchesCheckpoint(baseline.token)')
   page.evaluate('guest.releaseCheckpoint(baseline.token);guest.free();pc.close()')
  print(label+' actual signed original iD '+fault+' refused before native attach or CPU tick; 1024-cycle baseline exact.',flush=True)
  if cross:other.close()
  b.close();stop.set();sys.exit(0)
 assert all(page.evaluate('wire.pulse()') is False for page in pages)
 a.evaluate('wire.start()');d.wait_for_function('received===1');d.evaluate('wire.start()');a.wait_for_function('received===1')
 for page in pages:page.evaluate("""()=>{const b=document.querySelector('#review');b.disabled=false;b.onclick=()=>{window.readyVote=wire.ready();b.disabled=true;};const c=document.querySelector('#cancel');c.disabled=false;c.onclick=()=>wire.close('explicit generated original iD cancellation');}""")
 a.locator('#review').click();assert a.evaluate('readyVote') is True;d.wait_for_function('received===2');assert all(page.evaluate('wire.pulse()') is False for page in pages)
 assert all(page.evaluate("String(guest.cycles())==='1024'&&guest.state()==='detached'") and page.evaluate('guest.matchesCheckpoint(baseline.token)') for page in pages)
 d.locator('#review').click();assert d.evaluate('readyVote') is True
 for page in pages:
  page.wait_for_function("wire.phase==='both-ready'");assert page.evaluate('wire.pulse()') is False and page.evaluate("String(guest.cycles())==='1024'")
  page.evaluate("()=>{const b=document.querySelector('#nativeStart');b.disabled=false;b.onclick=()=>{window.nativeVote=wire.startNative();b.disabled=true;};}")
 a.locator('#nativeStart').click();assert a.evaluate('nativeVote') is True;d.wait_for_function('received===3')
 assert all(page.evaluate('wire.pulse()') is False and page.evaluate("String(guest.cycles())==='1024'") for page in pages)
 d.locator('#nativeStart').click();assert d.evaluate('nativeVote') is True
 for page in pages:page.wait_for_function("wire.phase==='both-started'");assert page.evaluate("String(guest.cycles())==='1024'")
 targets=[[(0x19+i*53)&255 for i in range(24)],[(0xd2-i*31)&255 for i in range(24)]]
 pre=[p.evaluate('received') for p in pages]
 def restore_baselines(success=False):
  for page in pages:
   page.evaluate("""()=>{const btn=document.querySelector('#undo');btn.disabled=false;btn.onclick=async()=>{btn.disabled=true;try{const original=guest;original.free();window.guest=await original.rebuild(baseline.token);const frame=guest.frame(),inspect=await guest.inspect();window.undoResult=await guest.matchesCheckpoint(baseline.token)&&JSON.stringify(inspect)===JSON.stringify(baseline.inspect)&&String(guest.cycles())==='1024'&&guest.state()==='detached'&&frame.length===baseline.frame.length&&frame.every((v,i)=>v===baseline.frame[i])&&wire.closed&&wire.pulse()===false;}catch(e){window.undoError=e.message;window.undoResult=false;}};}""")
   page.locator('#undo').click();page.wait_for_function("typeof undoResult==='boolean'");assert page.evaluate('undoResult'),page.evaluate('window.undoError??null')
   if success:assert page.evaluate("""async()=>{const displaced=await guest.rebuild(displacedToken);try{const frame=displaced.frame();return await displaced.matchesCheckpoint(displacedToken)&&JSON.stringify(await displaced.inspect())===JSON.stringify(displacedInspect)&&String(displaced.cycles())==='51200'&&frame.length===displacedLCD.length&&frame.every((v,i)=>v===displacedLCD[i])&&await guest.matchesCheckpoint(baseline.token);}finally{displaced.free();guest.releaseCheckpoint(displacedToken);}}""")
 for i in range(98):
  previous=[page.evaluate('String(guest.cycles())') for page in pages];assert a.evaluate('wire.pulse()') is True
  d.wait_for_function('n=>received===n',arg=pre[1]+i+1);assert d.evaluate('String(guest.cycles())')==previous[1]
  after=a.evaluate('String(guest.cycles())');assert a.evaluate('wire.pulse()') is False and a.evaluate('String(guest.cycles())')==after
  assert d.evaluate('wire.pulse()') is True
  for page in pages:page.wait_for_function('n=>wire.completed===n',arg=i+1)
  cycles=[page.evaluate('String(guest.cycles())') for page in pages];assert cycles[0]==cycles[1]==str(1024+512*(i+1)),cycles
  if fault=='cancel' and all(page.evaluate('outbound.flat().length>0') for page in pages):
   d.locator('#cancel').click()
   for page,cycle in zip(pages,cycles):
    page.wait_for_function('wire.closed',timeout=10000);row=page.evaluate('snapshot()');assert row['cycles']==cycle and row['state']=='discard-required' and page.evaluate('wire.pulse()') is False,row
    assert page.evaluate("async()=>{try{await guest.checkpoint();return false;}catch{return true;}}")
   restore_baselines();print(label+' actual original iD signed cancellation at '+str(i+1)+' matched 512-cycle rounds, '+cycles[0]+' cycles; native partial checkpoint refused, exact serialized native+NOR+LCD baseline restored.',flush=True);break
  if i==97:
   rows=[page.evaluate('snapshot()') for page in pages];outbound=[page.evaluate('outbound.flat()') for page in pages];chunks=[page.evaluate('outbound.filter(x=>x.length).map(x=>x.length)') for page in pages]
   assert outbound==targets and chunks==[[1]*24,[1]*24] and all(x['cycles']=='51200' and x['stats']==dict(offered=24,consumed=24,drained=24,waiting=0) for x in rows),(rows,outbound,chunks)
   a.locator('#cancel').click()
   for page in pages:page.wait_for_function('wire.closed',timeout=10000);assert page.evaluate("guest.state()==='detached'&&wire.pulse()===false&&String(guest.cycles())==='51200'")
   if fault=='corrupt':
    received=a.evaluate('guest.inspect()');assert received['received']==targets[1],received
    mismatch=d.evaluate("async()=>{try{await guest.checkpoint();return null;}catch(e){return e.message;}}");assert mismatch and 'ordered terminal native SRAM/NOR' in mismatch,mismatch
    restore_baselines();print(label+' actual original iD signed corrupt payload rejected by native SRAM gate, both serialized 1024-cycle baselines restored.',flush=True);break
   received=[page.evaluate('guest.inspect()') for page in pages]
   assert received[0]['received']==targets[1] and received[1]['received']==targets[0] and all(r['pc']==12584590 and r['kind']=='terminal' for r in received),received
   for page in pages:
    verdict=page.evaluate("""async()=>{const previous=guest,t=await previous.checkpoint(),lcd=guest.frame(),inspect=await guest.inspect();previous.free();window.guest=await previous.rebuild(t);const fresh=guest.frame(),exact=await guest.matchesCheckpoint(t)&&fresh.length===lcd.length&&fresh.every((v,i)=>v===lcd[i]),cycles=String(guest.cycles());window.displacedToken=t;window.displacedLCD=lcd;window.displacedInspect=inspect;return {exact,cycles,inspect:JSON.stringify(await guest.inspect())===JSON.stringify(inspect),flash:inspect.flashSha256===baseline.inspect.flashSha256};}""")
    assert verdict=={'exact':True,'cycles':'51200','inspect':True,'flash':True},verdict
   restore_baselines(True);print(label+' actual original iD-4MiB 24-byte signed native exchange, 98×512 CPU cycles, 51200 each, exact opposite SRAM/PC; detached baseline+displaced native checkpoint, full NOR and LCD exact reconstruction. Synthetic only.',flush=True);break
 else:raise AssertionError('No complete packet or fault proof')
 for page in pages:page.evaluate('guest.releaseCheckpoint(baseline.token);guest.free();pc.close()')
 if cross:other.close()
 b.close();stop.set()
