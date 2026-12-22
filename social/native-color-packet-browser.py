"""Actual signed cross-engine 24-byte native generated Color IR diagnostics.
Fixed separate P’s/iD L programs only; stock locks untouched."""
import os,socket,struct,sys,threading,uuid
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1];D1=Path(sys.argv[1]).resolve();room=str(uuid.uuid4());cross=os.getenv('TAMA_TEST_CROSS')=='1';model=os.getenv('TAMA_COLOR_MODEL','ps');fault=os.getenv('TAMA_COLOR_FAULT','none');initialized=os.getenv('TAMA_COLOR_INITIALIZED')=='1';baseCycles='368' if initialized else '0';steps=55 if initialized else 54;terminalCycles='20643' if initialized else '19906';label='Chromium ↔ Linux WebKit' if cross else LABEL;assert model in ('ps','idl') and fault in ('none','cancel','corrupt','model-mismatch','quantum-mismatch')
# Serve only explicit generated fixture code dependencies and reviewed binary.
files={'/qa/color-ir-native-disposable.wasm':D1/'color-ir-native-disposable.wasm'}
for n in ['color-ir-generated-packet.mjs','color-ir-browser-runtime.mjs','native-byte-length.mjs','native-byte-length.mjs?v=native-companion-owned-2']:
 files['/qa/'+n]=D1/n.split('?')[0]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/qa/':raw=b'<!doctype html><meta charset=utf-8><title>Generated native Color IR packet link QA</title><h1>SYNTHETIC TEST ONLY</h1><button id=review disabled>Ready generated packet guest</button><button id=nativeStart disabled>Start native packet guest</button><button id=cancel disabled>Cancel generated link</button><button id=undo disabled>Restore generated baseline</button>';mime='text/html'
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
  laneModel=('ps' if model=='idl' else 'idl') if fault=='model-mismatch' and i==1 else model
  page.evaluate("""async ([room,peerId,peerProof,role,lane,fault,model,initialized])=>{
   const {GeneratedNativeWireSession}=await import('/labs/native-link-diagnostic/session.mjs'),{openGeneratedColorIrPeer,openGeneratedColorIrInitializedPeer}=await import('/qa/color-ir-generated-packet.mjs');
   const binary=new Uint8Array(await(await fetch('/qa/color-ir-native-disposable.wasm')).arrayBuffer());
   window.guest=await (initialized?openGeneratedColorIrInitializedPeer:openGeneratedColorIrPeer)({binary,model,lane});window.baseline={cycles:String(guest.cycles()),pc:guest.pc(),frame:guest.frame(),token:initialized?guest.checkpoint():null,inspect:initialized?guest.inspect():null};
   window.outbound=[];window.errors=[];window.received=0;window.faulted=false;
   window.auth=proofModule.createPinnedSession({room,ownId,peerId,role,transport:'direct',local,peerProof,peerPublic:await proofModule.verifiedPublic(peerProof),send:raw=>dc.send(raw),owns:()=>dc.readyState==='open'&&(!window.wire||!wire.closed)});
   let startPromise=null,receiveTail=Promise.resolve(),sendTail=Promise.resolve(),early=[];
   const receive=raw=>{receiveTail=receiveTail.then(async()=>{await startPromise;if(!auth.ready()){await auth.handshake(raw);return;}const decoded=await auth.unwrap(raw);const bytes=Uint8Array.from(atob(decoded),x=>x.charCodeAt(0));received++;wire.receive(bytes.buffer);if(wire.closed)dc.close();}).catch(e=>{errors.push(e.message);wire.close('signed native Color IR frame refused');});};
   dc.onmessage=e=>{if(!startPromise)early.push(e.data);else receive(e.data);};dc.onclose=()=>{if(!wire.closed)wire.close('peer disconnected');};
   window.startAuth=()=>{startPromise=auth.start();for(const raw of early)receive(raw);early=[];};
   const send=bytes=>{const copy=bytes.slice();let outgoing=copy;
    if(copy[5]===3){outbound.push([...copy.subarray(32)]);if(lane===0&&!faulted&&copy.length>32&&fault==='corrupt'){faulted=true;outgoing=copy.slice();outgoing[32]^=1;}}
    sendTail=sendTail.then(async()=>{const raw=await auth.wrap(btoa(String.fromCharCode(...outgoing)));dc.send(raw);}).catch(e=>{errors.push(e.message);wire.close('signed native Color IR send failed');});};
   window.wire=new GeneratedNativeWireSession({core:guest,profile:fault==='quantum-mismatch'&&lane===1?(initialized?'color-ir-packet-20us':'default-1000us'):(initialized?'color-ir-initialized-20us':'color-ir-packet-20us'),send,model,role,room,onClose:()=>{if(dc.readyState==='open')dc.close();}});
   window.snapshot=()=>({model,cycles:String(guest.cycles()),pc:guest.pc(),terminal:guest.terminal,state:guest.state(),phase:wire.phase,completed:wire.completed,closed:wire.closed,reason:wire.reason,received,errors:[...errors]});
  }""",[room,ids[1-i],proofs[1-i],'offer' if i==0 else 'answer',i,fault,laneModel,initialized])
 a.evaluate('startAuth()');d.evaluate('startAuth()');pages=(a,d)
 for page in pages:page.wait_for_function('auth.ready()',timeout=10000)
 if fault in ('model-mismatch','quantum-mismatch'):
  a.evaluate('wire.start()')
  for page in pages:
   page.wait_for_function('wire.closed',timeout=10000);row=page.evaluate('snapshot()');assert row['cycles']==baseCycles and row['state']=='detached' and page.evaluate('wire.pulse()') is False,row
   if initialized:assert page.evaluate('guest.matchesCheckpoint(baseline.token)')
   page.evaluate('if(baseline.token)guest.releaseCheckpoint(baseline.token);guest.free();pc.close()')
  print(label+' actual signed Color IR '+fault+' refused before model-specific native attach or CPU tick.',flush=True)
  if cross:other.close()
  b.close();stop.set();sys.exit(0)
 assert all(page.evaluate('wire.pulse()') is False for page in pages)
 a.evaluate('wire.start()');d.wait_for_function('received===1');d.evaluate('wire.start()');a.wait_for_function('received===1')
 for page in pages:page.evaluate("""()=>{const b=document.querySelector('#review');b.disabled=false;b.onclick=()=>{window.readyVote=wire.ready();b.disabled=true;};const c=document.querySelector('#cancel');c.disabled=false;c.onclick=()=>wire.close('explicit generated Color IR cancellation');}""")
 a.locator('#review').click();assert a.evaluate('readyVote') is True;d.wait_for_function('received===2');assert all(page.evaluate('wire.pulse()') is False for page in pages)
 assert all(page.evaluate("base=>String(guest.cycles())===base&&guest.state()==='detached'",baseCycles) for page in pages)
 if initialized:assert all(page.evaluate("baseline.inspect.kind==='baseline'&&guest.matchesCheckpoint(baseline.token)") for page in pages)
 d.locator('#review').click();assert d.evaluate('readyVote') is True
 for page in pages:page.wait_for_function("wire.phase==='both-ready'")
 if initialized:
  for page in pages:
   assert page.evaluate('wire.pulse()') is False and page.evaluate('String(guest.cycles())')==baseCycles
   page.evaluate("()=>{const b=document.querySelector('#nativeStart');b.disabled=false;b.onclick=()=>{window.nativeVote=wire.startNative();b.disabled=true;};}")
  a.locator('#nativeStart').click();assert a.evaluate('nativeVote') is True;d.wait_for_function('received===3')
  assert all(page.evaluate('wire.pulse()') is False and page.evaluate('String(guest.cycles())')==baseCycles for page in pages)
  d.locator('#nativeStart').click();assert d.evaluate('nativeVote') is True
  for page in pages:page.wait_for_function("wire.phase==='both-started'");assert page.evaluate('String(guest.cycles())')==baseCycles
 targets=[[(0x31+i*37)&255 for i in range(24)],[(0xa6-i*29)&255 for i in range(24)]]
 pre=[p.evaluate('received') for p in pages]
 def restore_baselines():
  for page in pages:
   page.evaluate("""()=>{const btn=document.querySelector('#undo');btn.disabled=false;btn.onclick=async()=>{btn.disabled=true;const original=guest;original.free();window.guest=await (baseline.token?original.rebuild(baseline.token):original.rebuildBaseline());const frame=guest.frame();window.undoResult=(!baseline.token||guest.matchesCheckpoint(baseline.token)&&JSON.stringify(guest.inspect())===JSON.stringify(baseline.inspect))&&String(guest.cycles())===baseline.cycles&&guest.pc()===baseline.pc&&guest.state()==='detached'&&frame.length===baseline.frame.length&&frame.every((v,i)=>v===baseline.frame[i])&&wire.closed&&wire.pulse()===false;};}""")
   page.locator('#undo').click();page.wait_for_function("typeof undoResult==='boolean'");assert page.evaluate('undoResult')
   if initialized and fault=='none':assert page.evaluate("""async()=>{const displaced=await guest.rebuild(displacedToken);try{const frame=displaced.frame();return displaced.matchesCheckpoint(displacedToken)&&displaced.inspect().kind==='terminal'&&String(displaced.cycles())==='20643'&&frame.length===displacedLCD.length&&frame.every((v,i)=>v===displacedLCD[i])&&guest.matchesCheckpoint(baseline.token);}finally{displaced.free();guest.releaseCheckpoint(displacedToken);}}""")
 for i in range(steps):
  previous=[page.evaluate('String(guest.cycles())') for page in pages];assert a.evaluate('wire.pulse()') is True
  d.wait_for_function('n=>received===n',arg=pre[1]+i+1);assert d.evaluate('String(guest.cycles())')==previous[1]
  after=a.evaluate('String(guest.cycles())');assert a.evaluate('wire.pulse()') is False and a.evaluate('String(guest.cycles())')==after
  assert d.evaluate('wire.pulse()') is True
  for page in pages:page.wait_for_function('n=>wire.completed===n',arg=i+1)
  cycles=[page.evaluate('String(guest.cycles())') for page in pages];assert cycles[0]==cycles[1],cycles
  if fault=='cancel' and all(page.evaluate('outbound.flat().length>0') for page in pages):
   d.locator('#cancel').click()
   for page,cycle in zip(pages,cycles):
    page.wait_for_function('wire.closed',timeout=10000);row=page.evaluate('snapshot()');assert row['cycles']==cycle and row['state']=='discard-required' and page.evaluate('wire.pulse()') is False,row
    assert page.evaluate("()=>{try{guest.checkpoint();return false;}catch{return true;}}")
   restore_baselines();print(label+' actual '+model+' native Color IR signed cancellation at '+str(i+1)+' matched 20us rounds, '+cycles[0]+ ' cycles; interrupted native save quarantined and '+('serialized initialized baseline CCP1+LCD restored.' if initialized else 'fresh generated zero-cycle boot PC/LCD matched (not initial CCP1).'),flush=True);break
  if i==steps-1:
   rows=[page.evaluate('snapshot()') for page in pages];outbound=[page.evaluate('outbound.flat()') for page in pages];chunks=[page.evaluate('outbound.filter(x=>x.length).map(x=>x.length)') for page in pages]
   assert outbound==targets and chunks==[[1]*24,[1]*24] and all(x['pc']==x['terminal'] and x['cycles']==terminalCycles for x in rows),(rows,outbound,chunks)
   a.locator('#cancel').click()
   for page in pages:page.wait_for_function('wire.closed',timeout=10000);assert page.evaluate("terminal=>guest.state()==='detached'&&wire.pulse()===false&&String(guest.cycles())===terminal",terminalCycles)
   if fault=='corrupt':
    received=a.evaluate('guest.inspect()');assert received['received']==targets[1],received
    mismatch=d.evaluate("()=>{try{guest.inspect();return null;}catch(e){return e.message;}}");assert mismatch and ('native SRAM checkpoint mismatch' in mismatch or initialized and 'complete native packet' in mismatch),mismatch
    assert d.evaluate("()=>{try{guest.checkpoint();return false;}catch{return true;}}")
    restore_baselines();print(label+' actual '+model+' signed corrupt payload reached native SRAM witness, rejected terminal checkpoint and '+('restored exact initialized baseline CCP1+LCD.' if initialized else 'recreated fresh generated zero-cycle PC/LCD baseline (not initial CCP1).'),flush=True);break
   received=[page.evaluate('guest.inspect()') for page in pages]
   assert received[0]['received']==targets[1] and received[1]['received']==targets[0],received
   for page in pages:
    verdict=page.evaluate("""async()=>{const previous=guest,t=previous.checkpoint(),lcd=guest.frame();previous.free();window.guest=await previous.rebuild(t);const fresh=guest.frame(),exact=guest.matchesCheckpoint(t)&&fresh.length===lcd.length&&fresh.every((v,i)=>v===lcd[i]),terminal=guest.pc()===guest.terminal,cycles=String(guest.cycles());if(baseline.token){window.displacedToken=t;window.displacedLCD=lcd;}else guest.releaseCheckpoint(t);return {exact,terminal,cycles};}""")
    assert verdict=={'exact':True,'terminal':True,'cycles':terminalCycles},verdict
   restore_baselines();print(label+' actual '+model+' 24-byte native Color IR signed exchange, '+str(steps)+'×20us matched barriers, '+terminalCycles+' CPU cycles each, exact opposite native SRAM and fresh terminal CCP1/LCD; '+('exact serialized initialized CCP1 baseline at 368 cycles and LCD restored after explicit start votes.' if initialized else 'fresh zero-cycle generated boot with matching PC/LCD recreated (not initial CCP1).')+' Synthetic only.',flush=True);break
 else:raise AssertionError('No complete packet or fault proof')
 for page in pages:page.evaluate('if(baseline.token)guest.releaseCheckpoint(baseline.token);guest.free();pc.close()')
 if cross:other.close()
 b.close();stop.set()
