"""Actual signed native Friends measured PB3 carrier -> distinct PA7 CPU.
Generated only; no analog RF, stock Bump or bidirectional link."""
import hashlib,os,socket,tempfile,struct,sys,threading,uuid
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1];D1=Path(sys.argv[1]).resolve();room=str(uuid.uuid4());cross=os.getenv('TAMA_TEST_CROSS')=='1';fault=os.getenv('TAMA_FRIENDS_CARRIER_FAULT','none');label='Chromium ↔ Linux WebKit' if cross else LABEL;cold=os.getenv('TAMA_FRIENDS_CARRIER_COLD')=='1';assert not cold or fault=='none';assert fault in ('none','cancel-before-start','cancel-mid-rx','chunk-replay','trace-corrupt','chunk-tamper','model-mismatch','expire','lost-ready','result-replay','chunk-nonmonotonic')
files={'/qa/'+n:D1/n for n in ('friends-bff-native-pb3.wasm','friends-bff-native-pa7-measured.wasm','friends-bff-native-pb3.mjs','friends-bff-envelope.mjs')}
files['/qa/native-friends-carrier-signed.mjs']=ROOT/'social/native-friends-carrier-signed.mjs'
for n,want in {'friends-bff-native-pb3.mjs':'3a7bd7b1c745aa8e4136b1abec4e8b9a067987f80b60960cb5ca1167cedac200','friends-bff-envelope.mjs':'9a2e708518be8f1afe4c0bbd676b05b8016eb1b0a47c4cc82593667d95a07a7e'}.items():assert hashlib.sha256((D1/n).read_bytes()).hexdigest()==want

class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/qa/':raw=b'<!doctype html><meta charset=utf-8><title>Generated Friends native measured carrier QA</title><h1>SYNTHETIC TEST ONLY</h1><button id=review disabled>Ready generated native guest</button><button id=nativeStart disabled>Start generated native connection</button><button id=approve disabled>Approve measured native receive</button><button id=cancel disabled>Cancel generated link</button><button id=undo disabled>Restore generated baseline</button>';mime='text/html'
  elif self.path in files:
   path=files[self.path];raw=path.read_bytes();mime='application/wasm' if path.suffix=='.wasm' else 'text/javascript'
  elif self.path in ('/labs/native-link-diagnostic/friends-carrier-session.mjs','/social/peer-proof.mjs'):return super().do_GET()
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
 threading.Thread(target=respond,daemon=True).start();threading.Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port);url='stun:127.0.0.1:'+str(stun.getsockname()[1]);b=launch_test_browser(p,args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns','--allow-loopback-in-peer-connection']);other=p.webkit.launch(headless=True) if cross and not cold else b
 profile=tempfile.TemporaryDirectory() if cold else None
 def cold_context():
  if cross:return p.webkit.launch_persistent_context(profile.name,headless=True,service_workers='block')
  return p.chromium.launch_persistent_context(profile.name,headless=True,executable_path=os.environ['CHROMIUM_RUN'],args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns','--allow-loopback-in-peer-connection'],service_workers='block')
 receiver_context=cold_context() if cold else other.new_context(service_workers='block')
 a=b.new_context(service_workers='block').new_page();d=receiver_context.new_page()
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
   const {GeneratedFriendsCarrierSession}=await import('/labs/native-link-diagnostic/friends-carrier-session.mjs'),{openGeneratedFriendsCarrierPeer}=await import('/qa/native-friends-carrier-signed.mjs');
   const nativeRole=lane===0?'native-tx':'native-rx',binary=new Uint8Array(await(await fetch('/qa/'+(lane===0?'friends-bff-native-pb3.wasm':'friends-bff-native-pa7-measured.wasm'))).arrayBuffer());
   window.guest=await openGeneratedFriendsCarrierPeer({binary,role:nativeRole});window.baseline=guest.checkpoint();window.baselineView=guest.inspectBaseline();
   window.errors=[];window.received=0;window.sentChunks=[];window.faulted=false;window.lastChunk=null;window.lastResult=null;
   window.auth=proofModule.createPinnedSession({room,ownId,peerId,role,transport:'direct',local,peerProof,peerPublic:await proofModule.verifiedPublic(peerProof),send:raw=>dc.send(raw),owns:()=>dc.readyState==='open'&&(!window.trace||!trace.closed)});
   let startPromise=null,receiveTail=Promise.resolve(),sendTail=Promise.resolve(),early=[];
   const receive=raw=>{receiveTail=receiveTail.then(async()=>{await startPromise;if(!auth.ready()){await auth.handshake(raw);return;}const decoded=await auth.unwrap(raw);const bytes=Uint8Array.from(atob(decoded),x=>x.charCodeAt(0));received++;await trace.receive(bytes.buffer);if(trace.closed)dc.close();}).catch(e=>{errors.push(e.message);trace.close('signed native measured carrier frame refused');});};
   dc.onmessage=e=>{if(!startPromise)early.push(e.data);else receive(e.data);};dc.onclose=()=>{if(!trace.closed)trace.close('peer disconnected');};window.startAuth=()=>{startPromise=auth.start();for(const raw of early)receive(raw);early=[];};
   const send=bytes=>{const copy=bytes.slice();let out=copy,tamper=false;
    if(lane===0&&copy[5]===1&&fault==='model-mismatch'){out=copy.slice();out[6]=11;}
    if(lane===0&&copy[5]===4){sentChunks.push(new DataView(copy.buffer).getUint16(24));if(!faulted&&fault==='trace-corrupt'){out=copy.slice();new DataView(out.buffer).setUint32(32,new DataView(out.buffer).getUint32(32,true)+1,true);faulted=true;}else if(!faulted&&fault==='chunk-nonmonotonic'){out=copy.slice();new DataView(out.buffer).setUint32(32,new DataView(out.buffer).getUint32(36,true),true);faulted=true;}else if(!faulted&&fault==='chunk-tamper'){tamper=true;faulted=true;}}
    sendTail=sendTail.then(async()=>{let raw=await auth.wrap(btoa(String.fromCharCode(...out)));if(copy[5]===4)lastChunk=raw;if(copy[5]===6)lastResult=raw;if(tamper){const env=JSON.parse(raw);env[3]=(env[3][0]==='A'?'B':'A')+env[3].slice(1);raw=JSON.stringify(env);}dc.send(raw);}).catch(e=>{errors.push(e.message);trace.close('signed carrier send failed');});};
   window.trace=new GeneratedFriendsCarrierSession({role:nativeRole,room,core:guest,send,ttlMs:fault==='expire'?4000:60000,onClose:()=>{if(dc.readyState==='open')dc.close();}});
   const button=(id,fn)=>{const b=document.querySelector('#'+id);b.disabled=false;b.onclick=()=>window[id+'Result']=fn();};
   button('review',()=>trace.ready());button('nativeStart',()=>trace.start());button('cancel',()=>trace.close('explicit generated Friends cancellation'));
  }""",[room,ids[1-i],proofs[1-i],'offer' if i==0 else 'answer',i,fault])
 a.evaluate('startAuth()');d.evaluate('startAuth()');pages=(a,d)
 for page in pages:page.wait_for_function('auth.ready()',timeout=10000)
 assert a.evaluate("baselineView.ready&&baselineView.edgeCount===0") and d.evaluate("baselineView.ready&&baselineView.measuredCycles===4000&&baselineView.marker===0&&baselineView.bytes.every(x=>x===0)")
 def rollback(page,success=False):
  r=page.evaluate("""async success=>{const old=guest,token=success?old.checkpoint():null;old.free();window.guest=await old.rebuild(baseline);const exact=guest.matchesCheckpoint(baseline)&&trace.closed&&!(await trace.tickTx())&&!(await trace.tickRx());let displaced=false;if(token){const retained=await guest.rebuild(token);try{displaced=retained.matchesCheckpoint(token);await retained.terminal();}finally{retained.free();guest.releaseCheckpoint(token);}}guest.releaseCheckpoint(baseline);guest.free();pc.close();return {exact,displaced};}""",success)
  assert r=={'exact':True,'displaced':success},r
 def close_both():
  for page in pages:page.wait_for_function('trace.closed',timeout=15000)
 if fault=='model-mismatch':
  a.evaluate('trace.hello()');close_both();assert a.evaluate('guest.matchesCheckpoint(baseline)') and d.evaluate('guest.matchesCheckpoint(baseline)')
  for page in pages:rollback(page)
  print(label+' signed Friends mismatched model refused before native start or carrier output.',flush=True)
 else:
  a.evaluate('trace.hello()');d.wait_for_function('received===1');d.evaluate('trace.hello()');a.wait_for_function('received===1')
  a.locator('#review').click();assert a.evaluate('reviewResult');d.wait_for_function('received===2')
  assert a.evaluate('!trace.start()') and a.evaluate('guest.matchesCheckpoint(baseline)') and d.evaluate('guest.matchesCheckpoint(baseline)')
  d.locator('#review').click();assert d.evaluate('reviewResult')
  for page in pages:page.wait_for_function("trace.phase==='both-ready'")
  if fault=='lost-ready':
   a.evaluate('guest.free()');a.locator('#nativeStart').click();assert not a.evaluate('nativeStartResult');close_both();assert d.evaluate('guest.progress().measuredCycles===4000')
   for page in pages:rollback(page)
   print(label+' actual native Friends witness lost after Ready, no signed Start or native consumption, exact baseline restored.',flush=True)
   if cross and not cold:other.close()
   b.close();stop.set();sys.exit(0)
  a.locator('#nativeStart').click();assert a.evaluate('nativeStartResult');d.wait_for_function('received===3')
  a.wait_for_timeout(750);assert a.evaluate('guest.matchesCheckpoint(baseline)') and d.evaluate('guest.matchesCheckpoint(baseline)') and not a.evaluate('trace.tickTx()') and not d.evaluate('trace.approveRx()')
  if fault in ('cancel-before-start','expire'):
   if fault=='expire':a.wait_for_timeout(4250)
   else:d.locator('#cancel').click()
   close_both();assert a.evaluate('guest.progress().edges===0') and d.evaluate('guest.progress().measuredCycles===4000')
   for page in pages:rollback(page)
   print(label+' actual native Friends '+fault+' readiness, transmitter zero edges and receiver only baseline; exact rollback/recreation.',flush=True)
  else:
   d.locator('#nativeStart').click();assert d.evaluate('nativeStartResult')
   for page in pages:page.wait_for_function("trace.phase==='active'")
   assert a.evaluate('guest.progress().edges===0') and d.evaluate('guest.progress().measuredCycles===4000')
   native=a.evaluate("""async()=>{for(let i=0;i<24;i++){if(!await trace.tickTx())throw Error(trace.reason);}return guest.terminal();}""")
   assert native['edges']==12264 and native['end']==956129 and native['traceHash']=='a6ed8a08752e3c6d86bdeaa585527b82973efc5bc5fdda350cc35b627e443ea5',native
   assert d.evaluate('guest.progress().measuredCycles===4000&&!trace.approveRx()')
   aborted=False
   for i in range(24):
    assert a.evaluate('()=>trace.sendNext()&&!trace.sendNext()')
    if fault in ('chunk-tamper','chunk-nonmonotonic') and i==0 or fault=='trace-corrupt' and i==23:
     close_both();assert d.evaluate('guest.progress().measuredCycles===4000');aborted=True;break
    try:
     for page in pages:page.wait_for_function('x=>trace.part===x',arg=i+1,timeout=15000)
    except Exception:
     print('Carrier chunk wait failed',i,[p.evaluate('()=>({phase:trace.phase,reason:trace.reason,part:trace.part,errors,progress:guest.progress()})') for p in pages],flush=True);raise
    assert d.evaluate('guest.progress().measuredCycles===4000')
    if fault=='chunk-replay' and i==0:
     a.evaluate('dc.send(lastChunk)');close_both();assert d.evaluate('guest.progress().measuredCycles===4000');aborted=True;break
   if aborted:
    for page in pages:rollback(page)
    print(label+' signed Friends '+fault+' refused before PA7 native pulse/advance; exact native rollback/recreation.',flush=True)
   else:
    d.wait_for_function("trace.phase==='awaiting-local-approval'");assert a.evaluate('sentChunks')==list(range(24))
    d.wait_for_timeout(1000);assert d.evaluate('async()=>guest.progress().measuredCycles===4000&&!(await trace.tickRx())')
    d.evaluate("()=>{const b=document.querySelector('#approve');b.disabled=false;b.onclick=()=>{b.disabled=true;window.approveResult=trace.approveRx();};}")
    assert a.locator('#approve').is_disabled();d.locator('#approve').click();assert d.evaluate('approveResult')
    if fault=='cancel-mid-rx':
     assert d.evaluate("""async()=>{for(let i=0;i<10;i++)if(!await trace.tickRx())return false;return guest.progress().index===10&&guest.progress().measuredCycles>4000;}""")
     partial=d.evaluate('guest.progress()');assert d.evaluate("()=>{try{guest.checkpoint();return false;}catch{return true;}}")
     d.locator('#cancel').click();close_both();assert d.evaluate('guest.progress().measuredCycles')==partial['measuredCycles']
     rollback(a,True);rollback(d)
     print(label+' actual Friends measured PA7 partial cancel after10 intervals; no completion checkpoint, exact RX native restore and TX deterministic recreation.',flush=True)
    else:
     rx=d.evaluate("""async()=>{for(let i=0;i<504;i++){if(!await trace.tickRx())throw Error(trace.reason);}return guest.terminal();}""")
     assert rx['marker']==161 and rx['measuredCycles']==960101 and rx['bytes']==[240,1,15,1,1,15,11,0,6,128,2,8,1,8,26,26,26,26,45,240,7,5,1,7,15,8,6,49],rx
     a.wait_for_function("trace.phase==='observed-only'");assert d.evaluate("trace.phase==='observed-only'&&!trace.approveRx()")
     if cold:
      d.evaluate("""async()=>{const end=guest.checkpoint();try{const fixture=guest.exportColdFixture(baseline,end);const db=await new Promise((res,rej)=>{const r=indexedDB.open('generated-friends-signed-cold-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('runs');r.onsuccess=()=>res(r.result);r.onerror=rej;});try{await new Promise((res,rej)=>{const t=db.transaction('runs','readwrite');t.objectStore('runs').put({active:'displaced',fixture},'fixed');t.oncomplete=res;t.onabort=rej;});}finally{db.close();}}finally{guest.releaseCheckpoint(end);}}""")
     if fault=='result-replay':d.evaluate('dc.send(lastResult)')
     else:a.locator('#cancel').click()
     close_both();assert d.evaluate('guest.progress().measuredCycles===960101')
     if cold:
      rollback(a,True);d.evaluate('guest.releaseCheckpoint(baseline);guest.free();pc.close()');receiver_context.close()
      verify_cold="""async expected=>{const m=await import('/qa/native-friends-carrier-signed.mjs'),get=async n=>new Uint8Array(await(await fetch('/qa/'+n)).arrayBuffer()),txBinary=await get('friends-bff-native-pb3.wasm'),rxBinary=await get('friends-bff-native-pa7-measured.wasm'),db=await new Promise((res,rej)=>{const r=indexedDB.open('generated-friends-signed-cold-v1');r.onsuccess=()=>res(r.result);r.onerror=rej;});try{const row=await new Promise((res,rej)=>{const r=db.transaction('runs').objectStore('runs').get('fixed');r.onsuccess=()=>res(r.result);r.onerror=rej;});if(row.active!==expected)throw Error('Persisted active role mismatch');const result=await m.verifyGeneratedFriendsCarrierCold({txBinary,rxBinary,saved:row.fixture});let rejected=false,swapped=false;const bad=structuredClone(row.fixture);bad.displaced.state[100]^=1;try{await m.verifyGeneratedFriendsCarrierCold({txBinary,rxBinary,saved:bad});}catch{rejected=true;}try{await m.verifyGeneratedFriendsCarrierCold({txBinary,rxBinary,saved:{baseline:row.fixture.displaced,displaced:row.fixture.baseline}});}catch{swapped=true;}if(expected==='displaced'){await new Promise((res,rej)=>{const t=db.transaction('runs','readwrite');t.objectStore('runs').put({...row,active:'baseline'},'fixed');t.oncomplete=res;t.onabort=rej;});}return {...result,rejected,swapped,active:expected};}finally{db.close();}}"""
      for active in ('displaced','baseline'):
       receiver_context=cold_context();page=receiver_context.new_page();page.goto(origin+'/qa/');result=page.evaluate(verify_cold,active);assert result['coldBaseline'] and result['coldDisplaced'] and result['rejected'] and result['swapped'] and result['active']==active and result['nativePayloadHash']=='2866ef269ee034ea71621a01cd50913a9a83d6c6a0898e44046f1c8ee7489eb6',result;receiver_context.close()
      profile.cleanup();print(label+' actual signed PA7 receiver persisted separately, two real browser process cold closes/reopens, exact oracle validated native baseline/displaced; corrupted/swapped refuse; rollback active baseline and displaced retained.',flush=True)
     else:
      for page in pages:rollback(page,True)
     print(label+' actual native Friends PB3 12264 edges, 24 signed ordered chunks, RX parked4000 until explicit local approval, measured PA7 504 intervals/960101 cycles actual native28 SRAM bytes markerA1; signed result advisory, exact RX T7/EEPROM/LCD restore and TX deterministic recreation (no TX restore ABI); generated only.',flush=True)
 if cross and not cold:other.close()
 b.close();stop.set()
