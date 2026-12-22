"""Actual two-browser native Paradise GPIO readiness and signed UART diagnostic.
Fixed generated programs only; stock locks untouched."""
import os,socket,struct,sys,threading,uuid
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1];D1=Path(sys.argv[1]).resolve();CANDIDATE=Path(sys.argv[2]).resolve();room=str(uuid.uuid4());cross=os.getenv('TAMA_TEST_CROSS')=='1';fault=os.getenv('TAMA_GPIO_READY_FAULT','none');assert fault in ('none','cancel-before-start','cancel-mid','wrong-profile','lost-before-attach','lost-before-vote')
# Serve only explicit generated fixture code dependencies and reviewed binary.
files={'/qa/candidate.js':CANDIDATE/'pocketpet_wasm.js','/qa/candidate.wasm':CANDIDATE/'normalized.wasm'}
for n in ['paradise-link-room-full-runtime.mjs','paradise-link-quiet.mjs','native-byte-length.mjs']:
 files['/qa/'+n]=D1/n
files['/qa/native-paradise-gpio-ready.mjs']=ROOT/'social/native-paradise-gpio-ready.mjs'
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/qa/':raw=b'<!doctype html><meta charset=utf-8><title>Generated native packet link QA</title><h1>SYNTHETIC TEST ONLY</h1><button id=nativeA>Press native A to reach generated connection wait</button><button id=review>Ready generated guest</button><button id=start>Start generated connection</button><button id=cancel>Cancel generated link</button><button id=undo>Restore generated baseline</button>';mime='text/html'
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
   const {GeneratedNativeWireSession}=await import('/labs/native-link-diagnostic/session.mjs'),{openGeneratedParadiseGpioReadyGuest}=await import('/qa/native-paradise-gpio-ready.mjs');
   const [js,wasm]=await Promise.all(['/qa/candidate.js','/qa/candidate.wasm'].map(async u=>new Uint8Array(await(await fetch(u)).arrayBuffer())));
   window.guest=await openGeneratedParadiseGpioReadyGuest({js,wasm,lane});window.boot=guest.bootWait();window.received=0;window.errors=[];
   window.auth=proofModule.createPinnedSession({room,ownId,peerId,role,transport:'direct',local,peerProof,peerPublic:await proofModule.verifiedPublic(peerProof),send:raw=>dc.send(raw),owns:()=>dc.readyState==='open'&&(!window.wire||!wire.closed)});
   let startPromise=null,receiveTail=Promise.resolve(),sendTail=Promise.resolve(),early=[];
   const receive=raw=>{receiveTail=receiveTail.then(async()=>{await startPromise;if(!auth.ready()){await auth.handshake(raw);return;}const decoded=await auth.unwrap(raw),bytes=Uint8Array.from(atob(decoded),x=>x.charCodeAt(0));received++;wire.receive(bytes.buffer);if(wire.closed)dc.close();}).catch(e=>{errors.push(e.message);wire.close('signed readiness frame refused');});};
   dc.onmessage=e=>{if(!startPromise)early.push(e.data);else receive(e.data);};dc.onclose=()=>{if(!wire.closed)wire.close('peer disconnected');};window.startAuth=()=>{startPromise=auth.start();for(const raw of early)receive(raw);early=[];};
   const send=bytes=>{const copy=bytes.slice();sendTail=sendTail.then(async()=>dc.send(await auth.wrap(btoa(String.fromCharCode(...copy))))).catch(e=>{errors.push(e.message);wire.close('signed readiness send failed');});};
   window.wire=new GeneratedNativeWireSession({core:guest,profile:fault==='wrong-profile'&&lane===1?'default-1000us':'paradise-gpio-ready-50us',send,model:'paradise',role,room,onClose:()=>{if(dc.readyState==='open')dc.close();}});
   const button=(id,fn)=>document.querySelector('#'+id).onclick=()=>{window[id+'Result']=fn();};
   button('nativeA',()=>{window.readyState=guest.pressReady();window.baseline=guest.checkpoint();window.baselineLCD=guest.lcd();return true;});
   button('review',()=>wire.ready());button('start',()=>wire.startNative());button('cancel',()=>wire.close('explicit native review cancel'));
  }""",[room,ids[1-i],proofs[1-i],'offer' if i==0 else 'answer',i,fault])
 a.evaluate('startAuth()');d.evaluate('startAuth()');pages=(a,d)
 for page in pages:page.wait_for_function('auth.ready()',timeout=10000)
 for page in pages:assert page.evaluate("boot.pc===136&&boot.cycles==='4801'&&boot.mark===0&&boot.pending.every(x=>x===0)")
 a.evaluate('wire.start()')
 if fault=='wrong-profile':
  for page in pages:
   page.wait_for_function('wire.closed',timeout=10000);assert page.evaluate("guest.inspect().cycles==='4801'&&guest.inspect().mark===0&&!wire.pulse()")
  print('Actual signed wrong timing/profile refused before native A or UART attach.',flush=True)
 else:
  d.wait_for_function('received===1');d.evaluate('wire.start()');a.wait_for_function('received===1')
  for page in pages:page.locator('#review').click();assert page.evaluate('reviewResult') is False
  a.locator('#nativeA').click();assert a.evaluate('nativeAResult&&guest.ready()')
  a.locator('#review').click();assert a.evaluate('reviewResult');d.wait_for_function('received===2')
  # Native A marker differs while the other guest is still waiting for its
  # own physical-style input. Actual CPU cycles must not advance while waiting.
  d.locator('#review').click();assert d.evaluate('reviewResult') is False
  assert [page.evaluate('guest.inspect().cycles') for page in pages]==['9602','4801']
  assert [page.evaluate('guest.inspect().mark') for page in pages]==[165,0] and all(page.evaluate('wire.pulse()') is False for page in pages)
  a.wait_for_timeout(750);assert [page.evaluate('guest.inspect().cycles') for page in pages]==['9602','4801']
  if fault=='lost-before-attach':a.evaluate('guest.free()')
  d.locator('#nativeA').click();d.locator('#review').click();assert d.evaluate('reviewResult')
  if fault=='lost-before-vote':
   a.wait_for_function("wire.phase==='both-ready'");a.evaluate('guest.free()');a.locator('#start').click();assert not a.evaluate('startResult')
  if fault in ('lost-before-attach','lost-before-vote'):
   for page in pages:page.wait_for_function('wire.closed',timeout=10000)
   assert d.evaluate("guest.inspect().cycles==='9602'&&guest.inspect().mark===165&&guest.inspect().pending.every(x=>x===0)&&!wire.pulse()")
   for page in pages:
    assert page.evaluate("""()=>{const old=guest;old.free();window.guest=old.rebuild(baseline);const ok=guest.matchesCheckpoint(baseline)&&guest.ready()&&guest.lcd().every((x,i)=>x===baselineLCD[i])&&!wire.pulse();guest.releaseCheckpoint(baseline);guest.free();pc.close();return ok;}""")
   print('Actual generated native witness lost '+fault+'; signed session closed, peer never advanced/B, exact independent baseline rebuilt.',flush=True)
   if cross:other.close()
   b.close();stop.set();sys.exit(0)
  a.wait_for_function("wire.phase==='both-ready'")
  assert all(page.evaluate("guest.inspect().cycles==='9602'&&guest.inspect().mark===165&&guest.ready()&&!wire.pulse()") for page in pages)
  a.locator('#start').click();assert a.evaluate('startResult');d.wait_for_function('received===3')
  assert all(page.evaluate("guest.inspect().cycles==='9602'&&guest.inspect().mark===165&&!wire.pulse()") for page in pages)
  if fault=='cancel-before-start':
   d.locator('#cancel').click()
  else:
   d.locator('#start').click();assert d.evaluate('startResult')
   for page in pages:page.wait_for_function("wire.phase==='both-started'")
   assert all(page.evaluate("guest.inspect().cycles==='9602'&&guest.inspect().mark===165") for page in pages)
   for i in range(7):
    before=[page.evaluate('guest.inspect().cycles') for page in pages];assert a.evaluate('wire.pulse()');d.wait_for_function('x=>received===x',arg=4+i);assert d.evaluate('guest.inspect().cycles')==before[1];after=a.evaluate('guest.inspect().cycles');assert a.evaluate('wire.pulse()') is False and a.evaluate('guest.inspect().cycles')==after
    assert d.evaluate('wire.pulse()')
    for page in pages:page.wait_for_function('x=>wire.completed===x',arg=i+1)
    cycles=[page.evaluate('guest.inspect().cycles') for page in pages];assert cycles[0]==cycles[1]
    if fault=='cancel-mid' and i==1:
     d.locator('#cancel').click();break
   if fault=='none':
    targets=[[ (0x31+i*37)&255 for i in range(12)],[(0xa6-i*29)&255 for i in range(12)]]
    for page,target in zip(pages,targets[::-1]):
     r=page.evaluate('guest.inspect()');assert r['mark']==195 and r['pc']==358 and r['cycles']=='43205' and r['consumed']==12 and r['received']==target and r['pending']==[0,0,0,0],r
    a.locator('#cancel').click()
  for page in pages:
   page.wait_for_function('wire.closed',timeout=10000)
   assert page.evaluate('!wire.pulse()&&guest.inspect().pending.every(x=>x===0)')
   verdict=page.evaluate("""fault=>{let terminal=null,terminalLCD=null,denied=false;try{terminal=guest.checkpoint();terminalLCD=guest.lcd();}catch{denied=true;}const old=guest;old.free();window.guest=old.rebuild(baseline);const baselineExact=guest.matchesCheckpoint(baseline)&&guest.lcd().every((x,i)=>x===baselineLCD[i])&&guest.ready();let terminalExact=false;if(terminal){const retained=guest.rebuild(terminal);terminalExact=retained.matchesCheckpoint(terminal)&&retained.lcd().every((x,i)=>x===terminalLCD[i]);retained.free();guest.releaseCheckpoint(terminal);}guest.releaseCheckpoint(baseline);return {baselineExact,terminalExact,denied,stillClosed:wire.closed&&!wire.pulse(),cycles:guest.inspect().cycles,mark:guest.inspect().mark};}""",fault)
   assert verdict['baselineExact'] and verdict['stillClosed'] and verdict['cycles']=='9602' and verdict['mark']==165 and verdict['terminalExact']==(fault=='none') and verdict['denied']==(fault!='none'),verdict
  print(('Chromium ↔ Linux WebKit' if cross else LABEL)+' actual native GPIO A(9602 cycles) readiness → two signed ready/start → native B gate → '+fault+'; '+('7x50us,43205 cycles, opposite 12 bytes each, exact displaced native checkpoint/LCD; ' if fault=='none' else 'no false complete native token; ')+'exact baseline rollback; generated only.',flush=True)
 for page in pages:page.evaluate('guest.free();pc.close()')
 if cross:other.close()
 b.close();stop.set()
