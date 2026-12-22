"""Actual signed generated Paradise two native Cortex-M COBS roles.
No retail payload or inventory."""
import hashlib,os,socket,tempfile,struct,sys,threading,uuid
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1];D1=Path(sys.argv[1]).resolve();room=str(uuid.uuid4());cross=os.getenv('TAMA_TEST_CROSS')=='1';fault=os.getenv('TAMA_COBS_FAULT','none');label='Chromium ↔ Linux WebKit' if cross else LABEL


candidate=Path(os.environ['PARADISE_FULL_CANDIDATE']);cold=os.getenv('TAMA_COBS_COLD')=='1';reverse=os.getenv('TAMA_COBS_REVERSE')=='1';assert not cold or (cross and fault=='none')
files={'/qa/'+n:D1/n for n in ('paradise-cobs-native.mjs','paradise-link-room-full-runtime.mjs','paradise-link-quiet.mjs','native-byte-length.mjs','paradise-cobs-initiator-generated-cpu.bin','paradise-cobs-generated-cpu.bin')}
files.update({'/qa/candidate.js':candidate/'pocketpet_wasm.js','/qa/candidate.wasm':candidate/'normalized.wasm','/qa/native-paradise-cobs-pair-signed.mjs':ROOT/'social/native-paradise-cobs-pair-signed.mjs'})
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/qa/':raw=b'<!doctype html><meta charset=utf-8><title>Generated COBS QA</title><h1>SYNTHETIC TEST ONLY</h1><button id=review>Ready native guest</button><button id=nativeStart>Start</button><button id=send>Send actual native frame / local B</button><button id=deliver>Receive signed native bytes</button><button id=cancel>Cancel</button>';mime='text/html'
  elif self.path in files:
   path=files[self.path];raw=path.read_bytes();mime='application/wasm' if path.suffix=='.wasm' else 'application/octet-stream' if path.suffix=='.bin' else 'text/javascript'
  elif self.path=='/social/peer-proof.mjs':return super().do_GET()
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
 profiles=[tempfile.TemporaryDirectory(),tempfile.TemporaryDirectory()] if cold else []
 def cold_context(i):
  if (i==1)!=reverse:return p.webkit.launch_persistent_context(profiles[i].name,headless=True,service_workers='block')
  return p.chromium.launch_persistent_context(profiles[i].name,headless=True,executable_path=os.environ['CHROMIUM_RUN'],args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns','--allow-loopback-in-peer-connection'],service_workers='block')
 contexts=[cold_context(0),cold_context(1)] if cold else [(other if reverse else b).new_context(service_workers='block'),(b if reverse else other).new_context(service_workers='block')]
 a,d=[ctx.new_page() for ctx in contexts]
 for page,offer in ((a,True),(d,False)):
  page.goto(origin+'/qa/');page.evaluate("""([url,offer])=>{window.pc=new RTCPeerConnection({iceServers:[{urls:url}]});function bind(c){window.dc=c;c.binaryType='arraybuffer';}if(offer)bind(pc.createDataChannel('generated-native-cpu',{ordered:true}));else pc.ondatachannel=e=>bind(e.channel);}""",[url,offer])
 def gather(page,typ,desc=None):
  page.evaluate("""async ([typ,desc])=>{if(desc)await pc.setRemoteDescription(desc);await pc.setLocalDescription(typ==='offer'?await pc.createOffer():await pc.createAnswer());}""",[typ,desc]);page.wait_for_function("pc.iceGatheringState==='complete'",timeout=20000);result=page.evaluate("pc.localDescription.toJSON()");assert 'a=candidate:' in result['sdp'];return result
 offer=gather(a,'offer');answer=gather(d,'answer',offer);a.evaluate("async desc=>pc.setRemoteDescription(desc)",answer)
 for page in (a,d):
  page.wait_for_function("window.dc?.readyState==='open'",timeout=30000);page.evaluate("""async()=>{window.proofModule=await import('/social/peer-proof.mjs');window.local=await proofModule.generateLocalProof();window.ownId=crypto.randomUUID();}""")
 ids=[page.evaluate('ownId') for page in (a,d)];proofs=[page.evaluate('local.proof') for page in (a,d)]
 for lane,page in enumerate((a,d)):
  page.evaluate("""async ([room,peerId,peerProof,role,lane,fault])=>{
   const {nativeLane,createCobsPeer}=await import('/qa/native-paradise-cobs-pair-signed.mjs'),get=async n=>new Uint8Array(await(await fetch('/qa/'+n)).arrayBuffer());
   window.guest=await nativeLane({js:await get('candidate.js'),wasm:await get('candidate.wasm'),program:await get(lane===0?'paradise-cobs-initiator-generated-cpu.bin':'paradise-cobs-generated-cpu.bin'),lane});
   window.errors=[];window.outgoing=[];window.received=0;window.lastFrame=null;
   window.auth=proofModule.createPinnedSession({room,ownId,peerId,role,transport:'direct',local,peerProof,peerPublic:await proofModule.verifiedPublic(peerProof),send:raw=>dc.send(raw),owns:()=>dc.readyState==='open'&&(!window.wire||!wire.closed)});
   let startPromise=null,receiveTail=Promise.resolve(),sendTail=Promise.resolve(),early=[];
   const receive=raw=>{receiveTail=receiveTail.then(async()=>{await startPromise;if(!auth.ready()){await auth.handshake(raw);return;}const decoded=await auth.unwrap(raw);received++;wire.receive(decoded);}).catch(e=>{errors.push(e.message);wire.cancel();dc.close();});};
   dc.onmessage=e=>{if(!startPromise)early.push(e.data);else receive(e.data);};dc.onclose=()=>wire.cancel();window.startAuth=()=>{startPromise=auth.start();for(const raw of early)receive(raw);early=[];};
   const send=raw=>{const m=JSON.parse(raw);outgoing.push(structuredClone(m));if(['corrupt','bad-frame'].includes(fault)&&lane===0&&m.kind==='frame'&&m.turn===2)m.bytes[31]^=1;if(fault==='profile-mismatch'&&lane===0&&m.kind==='ready')m.profile='wrong';if(fault==='wrong-ack'&&lane===1&&m.kind==='ack'&&m.turn===0)m.cycle=String(Number(m.cycle)+1);
    sendTail=sendTail.then(async()=>{const signed=await auth.wrap(JSON.stringify(m));if(m.kind==='frame')lastFrame=signed;dc.send(signed);}).catch(e=>{errors.push(e.message);wire.cancel();dc.close();});};
   window.wire=createCobsPeer({lane,room,send,guest,variant:fault==='corrupt'?'corrupt-test':'normal',close:()=>{if(dc.readyState==='open')dc.close();}});
   const button=(id,fn)=>document.querySelector('#'+id).onclick=()=>{try{window[id+'Result']=fn()}catch(e){window.errors.push(e.message);throw e;}};
   button('review',()=>wire.ready());button('nativeStart',()=>wire.start());button('send',()=>wire.sendTurn());button('deliver',()=>wire.deliver(fault==='corrupt'&&lane===1&&wire.step===2));button('cancel',()=>wire.cancel());
  }""",[room,ids[1-lane],proofs[1-lane],'offer' if lane==0 else 'answer',lane,fault])
 a.evaluate('startAuth()');d.evaluate('startAuth()');pages=(a,d)
 for page in pages:page.wait_for_function('auth.ready()',timeout=10000);assert page.evaluate('guest.ready()')
 a.locator('#review').click()
 if fault=='profile-mismatch':
  for page in pages:page.wait_for_function('wire.closed')
  assert all(page.evaluate('guest.ready()') for page in pages)
 else:
  d.wait_for_function('received===1');d.locator('#review').click()
  for page in pages:page.wait_for_function('wire.readyBoth');assert page.evaluate('guest.ready()')
  a.locator('#nativeStart').click();d.wait_for_function('received===2');assert a.evaluate('!wire.active&&guest.ready()');d.locator('#nativeStart').click()
  for page in pages:page.wait_for_function('wire.active');assert page.evaluate('guest.ready()')
  for turn in range(4):
   sender=pages[turn%2];receiver=pages[1-turn%2]
   if (fault=='cancel-start' and turn==2) or (fault=='cancel-reply' and turn==3):
    sender.locator('#cancel').click();break
   sender.locator('#send').click()
   receiver.wait_for_function('wire.pending||wire.closed')
   if fault=='bad-frame' and turn==2:
    assert receiver.evaluate('wire.closed&&guest.state().offered===16');break
   cycles=[page.evaluate('guest.cycle()') for page in pages];sender.wait_for_timeout(150);assert cycles==[page.evaluate('guest.cycle()') for page in pages]
   if fault=='cancel-inflight' and turn==2:
    assert receiver.evaluate('guest.state().offered===16');receiver.locator('#cancel').click();break
   receiver.locator('#deliver').click()
   if fault=='wrong-ack' and turn==0:break
   sender.wait_for_function('!wire.pending')
   assert all(page.evaluate('wire.step')==turn+1 for page in pages)
   if fault=='replay' and turn==0:sender.evaluate('dc.send(lastFrame)');break
   if fault=='corrupt' and turn==2:
    assert receiver.evaluate('deliverResult.flags[0]===16&&deliverResult.flags[5]===0');receiver.locator('#cancel').click();break
  if fault!='none':
   for page in pages:page.wait_for_function('wire.closed',timeout=25000)
 results=[page.evaluate('success=>{window.finished=guest.finish(success);const {capture,...r}=finished;return r;}',fault=='none') for page in pages]
 assert all(r['baseline'] and r['displaced']==(fault=='none') and r['state']['zeroFlash'] for r in results),results
 if fault=='none':
  assert [r['state']['flags'][0] for r in results]==[0xa3,0xa2] and [r['state']['out'] for r in results]==[273,33] and [r['state']['offered'] for r in results]==[33,273]
 if fault=='none':print('actual signed native timing',[[{k:m[k] for k in m if k in ('kind','turn','cycle','receivedCycle')} for m in q.evaluate('outgoing') if m['kind'] in ('frame','ack')] for q in pages],flush=True)
 print(label,'COBS native pair',fault,[{k:r['state'][k] for k in ('flags','cycles','pc','out','offered')} for r in results],'exact fresh rollback both roles',flush=True)
 if cold:
  for page in pages:
   page.evaluate("""async()=>{const db=await new Promise((res,rej)=>{const q=indexedDB.open('generated-native-cobs-pair-v14',1);q.onupgradeneeded=()=>q.result.createObjectStore('snapshots');q.onsuccess=()=>res(q.result);q.onerror=rej;});await new Promise((res,rej)=>{const t=db.transaction('snapshots','readwrite');t.objectStore('snapshots').add(finished.capture,'native');t.oncomplete=res;t.onabort=rej;});db.close();}""")
  for ctx in contexts:ctx.close()
  contexts=[cold_context(0),cold_context(1)]
  for lane,ctx in enumerate(contexts):
   page=ctx.new_page();page.goto(origin+'/qa/')
   report=page.evaluate("""async lane=>{const {verifyGeneratedCobsSignedCold}=await import('/qa/native-paradise-cobs-pair-signed.mjs'),get=async n=>new Uint8Array(await(await fetch('/qa/'+n)).arrayBuffer()),input={js:await get('candidate.js'),wasm:await get('candidate.wasm'),programs:[await get('paradise-cobs-initiator-generated-cpu.bin'),await get('paradise-cobs-generated-cpu.bin')],lane};const db=await new Promise((res,rej)=>{const q=indexedDB.open('generated-native-cobs-pair-v14',1);q.onupgradeneeded=()=>rej(Error('Missing cold native snapshot'));q.onsuccess=()=>res(q.result);q.onerror=rej;});const saved=await new Promise((res,rej)=>{const q=db.transaction('snapshots').objectStore('snapshots').get('native');q.onsuccess=()=>res(q.result);q.onerror=rej;});db.close();const ok=await verifyGeneratedCobsSignedCold({...input,saved});let rejected=0;for(const bad of [{baseline:saved.displaced,displaced:saved.baseline},structuredClone(saved)]){if(bad.baseline!==saved.displaced)bad.displaced.raw[bad.displaced.raw.length-1]^=1;try{await verifyGeneratedCobsSignedCold({...input,saved:bad});}catch{rejected++;}}try{await verifyGeneratedCobsSignedCold({...input,lane:1-lane,saved});}catch{rejected++;}return {ok,rejected};}""",lane)
   assert report['ok']['baseline'] and report['ok']['displaced'] and report['rejected']==3,report
   print('cold actual native signed role',lane,'WebKit' if ((lane==1)!=reverse) else 'Chromium','exact baseline/displaced/LCD, corruption/swap/cross-role rejected',flush=True)
  for ctx in contexts:ctx.close()
  for tmp in profiles:tmp.cleanup()

 if cross and other is not b:other.close()
 b.close();stop.set()
