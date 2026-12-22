"""Actual signed generated Paradise native Cortex-M TCP -> remote generated host.
No retail payload, inventory, or second native toy peer."""
import hashlib,os,socket,tempfile,struct,sys,threading,uuid
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1];D1=Path(sys.argv[1]).resolve();room=str(uuid.uuid4());cross=os.getenv('TAMA_TEST_CROSS')=='1';profile=os.getenv("TAMA_TCP_PROFILE","lab");fault=os.getenv("TAMA_TCP_FAULT","none");label='Chromium ↔ Linux WebKit' if cross else LABEL

import re
cold=os.getenv('TAMA_TCP_COLD','0')=='1';cold_engine=os.getenv('TAMA_TCP_COLD_ENGINE','chromium');assert not cold or fault=='none' and cold_engine in ('chromium','webkit')
candidate=Path(os.environ['PARADISE_FULL_CANDIDATE'])
pinned=ROOT/'social/fixtures/paradise-tcp-native-be54fdaa.mjs';raw=pinned.read_bytes()
assert hashlib.sha256(raw).hexdigest()=='12b6cf697ada6695adfaa5532cfcaa07c8440164cca19581013645c4a6a7a420','Pinned generated runner differs'
source=raw.decode()
# Fixed diagnostic-only injection of asynchronous UART boundaries. Native CPU
# execution and exact snapshot/validation remain D1 source; no production edits.
def one(old,new):
 global source
 assert source.count(old)==1,old
 source=source.replace(old,new)
one('function send(bytes){','async function send(bytes){bytes=await globalThis.qaHooks.input(bytes,Number(g.execution_cycles()),()=>Number(g.execution_cycles()));')
one('function offer(bytes){','async function offer(bytes){bytes=await globalThis.qaHooks.input(bytes,Number(g.execution_cycles()),()=>Number(g.execution_cycles()));')
one('function reply(word){','async function reply(word){')
one('replies.push(word);','await globalThis.qaHooks.output(Uint8Array.from(sent.slice(consumed)),Number(g.execution_cycles()),()=>Number(g.execution_cycles()));replies.push(word);')
one('function receive(wanted,desc){','async function receive(wanted,desc){')
one('cursor+=wanted.length;ops.push(desc);','await globalThis.qaHooks.output(Uint8Array.from(sent.slice(cursor,cursor+wanted.length)),Number(g.execution_cycles()),()=>Number(g.execution_cycles()));cursor+=wanted.length;ops.push(desc);')
one("const readLine=word=>receive(ascii(word),word);","const readLine=word=>receive(ascii(word),word);")
# Await the existing fixed runner calls, not the function definitions.
source=re.sub(r'(?<!function )(?<!=>)(?<![.\w])(send|offer|reply|readLine|receive)\(',r'await \1(',source)
# preserve readLine simple arrow
source=source.replace('word=>await receive(', 'word=>receive(')
one("if(fault==='cancel-reviewed'){","await globalThis.qaHooks.review(Number(g.execution_cycles()),()=>Number(g.execution_cycles()));if(fault==='cancel-reviewed'){")
one("'partial packet programmed');g.wire_clear();", "'partial packet programmed');await globalThis.qaHooks.review(Number(g.execution_cycles()),()=>Number(g.execution_cycles()));g.wire_clear();")
one("'wrong echo incorrectly admitted');close(g);", "'wrong echo incorrectly admitted');await globalThis.qaHooks.review(Number(g.execution_cycles()),()=>Number(g.execution_cycles()));close(g);")
one("if(fault==='cancel-before-b'){","await globalThis.qaHooks.review(Number(g.execution_cycles()),()=>Number(g.execution_cycles()));if(fault==='cancel-before-b'){")
# The injected hook awaits explicit local B/cancel. Native next tick follows
# only after remote review and local action. No ticks during either await.
assert source.count("if(coldMode==='export')return {baseline:base.bytes.slice(),displaced:end.s.bytes.slice()};")==2
source=source.replace("if(coldMode==='export')return {baseline:base.bytes.slice(),displaced:end.s.bytes.slice()};","globalThis.qaHooks.capture(base.bytes.slice(),end.s.bytes.slice());if(coldMode==='export')return {baseline:base.bytes.slice(),displaced:end.s.bytes.slice()};")
# Network rejection must actually restore the native baseline, not merely free.
one('let offered=0;','let offered=0;try{')
one('let offered=0,cursor=0;','let offered=0,cursor=0;try{')
boundary=' }finally{for(const g of guests)g.free();'
assert source.count(boundary)==2
source=source.replace(boundary,' }catch(e){if(guests.has(g)){g.wire_clear();close(g);}close(fresh(base));globalThis.qaHooks.rejected();throw e;}'+boundary)
files={'/qa/'+n:D1/n for n in ('paradise-tcp-reference.mjs','paradise-link-room-full-runtime.mjs','paradise-link-quiet.mjs','native-byte-length.mjs','paradise-tcp-generated-cpu.bin','paradise-tcp-gift-generated-cpu.bin')}
files.update({'/qa/candidate.js':candidate/'pocketpet_wasm.js','/qa/candidate.wasm':candidate/'normalized.wasm','/qa/native-paradise-tcp-signed.mjs':ROOT/'social/native-paradise-tcp-signed.mjs','/qa/original.mjs':pinned})
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/qa/':raw=b'<!doctype html><meta charset=utf-8><title>Generated native Paradise TCP QA</title><h1>SYNTHETIC TEST ONLY</h1><button id=review>Ready</button><button id=nativeStart>Start</button><button id=respond>Confirm generated host turn</button><button id=approve>Explicit native B or cancel</button>';mime='text/html'
  elif self.path=='/qa/runner.mjs':raw=source.encode();mime='text/javascript'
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
 temp=tempfile.TemporaryDirectory() if cold else None
 def cold_context():
  if cold_engine=='webkit':return p.webkit.launch_persistent_context(temp.name,headless=True,service_workers='block')
  return p.chromium.launch_persistent_context(temp.name,headless=True,executable_path=os.environ['CHROMIUM_RUN'],args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns','--allow-loopback-in-peer-connection'],service_workers='block')
 native_context=cold_context() if cold else b.new_context(service_workers='block')
 a=native_context.new_page();d=(b if cold and cold_engine=='webkit' else other).new_context(service_workers='block').new_page()
 for page,offer in ((a,True),(d,False)):
  page.goto(origin+'/qa/');page.evaluate("""([url,offer])=>{window.pc=new RTCPeerConnection({iceServers:[{urls:url}]});function bind(c){window.dc=c;c.binaryType='arraybuffer';}if(offer)bind(pc.createDataChannel('generated-native-cpu',{ordered:true}));else pc.ondatachannel=e=>bind(e.channel);}""",[url,offer])
 def gather(page,typ,desc=None):
  page.evaluate("""async ([typ,desc])=>{if(desc)await pc.setRemoteDescription(desc);await pc.setLocalDescription(typ==='offer'?await pc.createOffer():await pc.createAnswer());}""",[typ,desc]);page.wait_for_function("pc.iceGatheringState==='complete'",timeout=20000);result=page.evaluate("pc.localDescription.toJSON()");assert 'a=candidate:' in result['sdp'];return result
 offer=gather(a,'offer');answer=gather(d,'answer',offer);a.evaluate("async desc=>pc.setRemoteDescription(desc)",answer)
 for page in (a,d):
  page.wait_for_function("window.dc?.readyState==='open'",timeout=30000);page.evaluate("""async()=>{window.proofModule=await import('/social/peer-proof.mjs');window.local=await proofModule.generateLocalProof();window.ownId=crypto.randomUUID();}""")
 ids=[page.evaluate('ownId') for page in (a,d)];proofs=[page.evaluate('local.proof') for page in (a,d)]
 for i,page in enumerate((a,d)):
  peer_profile=('gift' if profile=='lab' else 'lab') if fault=='profile-mismatch' and i==1 else profile
  local_fault='none' if fault in ('profile-mismatch','response-replay','bad-clock','bad-bytes','disconnect-review','result-replay','expiry') else fault
  page.evaluate("""async ([room,peerId,peerProof,role,lane,profile,fault,testFault])=>{
   const {GeneratedParadiseTcpPeer,plan}=await import('/qa/native-paradise-tcp-signed.mjs');
   window.errors=[];window.outgoing=[];window.received=0;window.capture=null;window.lastResponse=null;window.lastResult=null;window.nativeCycle=null;window.approvePending=false;window.rejected=false;
   window.auth=proofModule.createPinnedSession({room,ownId,peerId,role,transport:'direct',local,peerProof,peerPublic:await proofModule.verifiedPublic(peerProof),send:raw=>dc.send(raw),owns:()=>dc.readyState==='open'&&(!window.trace||!trace.closed)});
   let startPromise=null,receiveTail=Promise.resolve(),sendTail=Promise.resolve(),early=[];
   const receive=raw=>{receiveTail=receiveTail.then(async()=>{await startPromise;if(!auth.ready()){await auth.handshake(raw);return;}const decoded=await auth.unwrap(raw);received++;trace.receive(decoded);}).catch(e=>{errors.push(e.message);trace.close('signed generated TCP refused');dc.close();});};
   dc.onmessage=e=>{if(!startPromise)early.push(e.data);else receive(e.data);};dc.onclose=()=>{trace.close('peer disconnected');window.abortReview?.();window.releaseStart?.();};window.startAuth=()=>{startPromise=auth.start();for(const raw of early)receive(raw);early=[];};
   const send=raw=>{const msg=JSON.parse(raw);outgoing.push(structuredClone(msg));if(lane===1&&testFault==='bad-clock'&&msg.kind==='response'&&msg.step===0)msg.cycle++;if(lane===1&&testFault==='bad-bytes'&&msg.kind==='response'&&msg.step===0)msg.bytes[0]^=1;
    sendTail=sendTail.then(async()=>{const signed=await auth.wrap(JSON.stringify(msg));if(msg.kind==='response')lastResponse=signed;if(msg.kind==='result')lastResult=signed;dc.send(signed);}).catch(e=>{errors.push(e.message);trace.close('signed send failed');dc.close();});};
   window.trace=new GeneratedParadiseTcpPeer({role:lane===0?'native':'host',profile,room,send,plan:await plan(profile,fault),fault,ttlMs:testFault==='expiry'?500:60000,onClose:()=>{window.abortReview?.();window.releaseStart?.();if(dc.readyState==='open')dc.close();}});
   const button=(id,fn)=>document.querySelector('#'+id).onclick=()=>window[id+'Result']=fn();
   button('review',()=>{if(lane===0&&nativeCycle?.()!==0)throw Error('Actual native zero-cycle witness absent');return trace.ready();});button('nativeStart',()=>{if(lane===0&&nativeCycle?.()!==0)throw Error('Actual native zero-cycle witness lost');return trace.start();});button('respond',()=>trace.respond());
   if(lane===0){
    let approveResolve;
    button('approve',()=>{if(!approvePending)return false;approvePending=false;approveResolve();return true;});
    const get=async n=>new Uint8Array(await(await fetch('/qa/'+n)).arrayBuffer());
    const parked=async (kind,bytes,cycle,read)=>{window.nativeCycle=read;try{
     if(trace.stage===0&&kind==='input'){await new Promise(r=>{window.releaseStart=r;});if(!trace.active||read()!==cycle)throw Error('Actual generated native Start barrier failed');}
     const result=await (kind==='input'?trace.input(bytes,cycle):kind==='output'?trace.output(bytes,cycle):trace.review(cycle));
     if(read()!==cycle)throw Error('Native guest advanced while parked');
     if(kind==='review'){await new Promise(r=>{approveResolve=r;window.abortReview=r;approvePending=true;});if(read()!==cycle||!trace.active)throw Error('Native guest advanced or peer lost before local B');}
     return result;
    }finally{window.nativeCycle=null;}};
    window.qaHooks={input:(b,c,r)=>parked('input',b,c,r),output:(b,c,r)=>parked('output',b,c,r),review:(c,r)=>parked('review',null,c,r),capture:(baseline,displaced)=>{window.capture={baseline,displaced}},rejected:()=>{window.rejected=true}};
    window.input={js:await get('candidate.js'),wasm:await get('candidate.wasm'),program:await get(profile==='lab'?'paradise-tcp-generated-cpu.bin':'paradise-tcp-gift-generated-cpu.bin')};
    window.runner=await import('/qa/runner.mjs');window.begin=()=>{if(window.runPromise)throw Error('Generated guest already booted');window.runPromise=runner[profile==='lab'?'proveGeneratedParadiseTcp':'proveGeneratedParadiseGiftTcp']({...input,fault}).then(r=>{trace.result(r);window.result=r;return r;}).catch(e=>{window.failure=e.message;return false;});};
   }
  }""",[room,ids[1-i],proofs[1-i],'offer' if i==0 else 'answer',i,peer_profile,local_fault,fault])
 a.evaluate('startAuth()');d.evaluate('startAuth()');pages=(a,d)
 for page in pages:page.wait_for_function('auth.ready()',timeout=10000)
 a.evaluate('begin()');a.wait_for_function('typeof nativeCycle==="function"');assert a.evaluate('nativeCycle()===0');a.locator('#review').click()
 if fault in ('profile-mismatch','expiry'):
  for page in pages:page.wait_for_function('trace.closed',timeout=10000)
  a.wait_for_function('window.failure');assert a.evaluate('!trace.active&&window.rejected&&!window.capture')
  print(label,fault,'signed readiness rejected at native zero-cycle baseline, exact rollback')
 else:
  d.wait_for_function('received===1');d.locator('#review').click()
  for page in pages:page.wait_for_function('trace.readyBoth')
  a.locator('#nativeStart').click();d.wait_for_function('received===2')
  assert a.evaluate('!trace.active&&nativeCycle()===0');d.locator('#nativeStart').click();a.wait_for_function('trace.active')
  assert a.evaluate('nativeCycle()===0');a.evaluate('releaseStart()')
  count=0
  while True:
   # Either native result exists, a signed host turn is pending, or peer rejected.
   d.wait_for_function('trace.pending||trace.complete||trace.closed',timeout=15000)
   if d.evaluate('trace.closed'):break
   if d.evaluate('trace.complete'):break
   step=d.evaluate('trace.stage');kind=a.evaluate('outgoing.at(-1).kind');cycle=a.evaluate('nativeCycle()');a.wait_for_timeout(60);assert a.evaluate('nativeCycle()')==cycle
   d.locator('#respond').click();count+=1
   if fault=='response-replay' and count==1:
    a.wait_for_function('trace.stage===1');d.evaluate('dc.send(lastResponse)');break
   if fault in ('bad-clock','bad-bytes') and count==1:break
   if kind=='review':
    a.wait_for_function('approvePending');a.wait_for_timeout(150);assert a.evaluate('nativeCycle()')==cycle
    if fault=='disconnect-review':
     d.evaluate("trace.close('explicit disconnect before local B')");break
    a.locator('#approve').click()
  if fault in ('response-replay','bad-clock','bad-bytes','disconnect-review'):
   for page in pages:page.wait_for_function('trace.closed',timeout=10000)
   a.wait_for_function('window.failure');assert not a.evaluate('window.capture||window.result') and a.evaluate('window.rejected');print(label,profile,fault,'signed message rejected; generated runner discarded, no terminal checkpoint')
  else:
   a.wait_for_function('window.result||window.failure',timeout=30000)
   assert not a.evaluate('window.failure'),a.evaluate('window.failure')
   r=a.evaluate('result');assert r['rollbackExact'] and not r['stockVerified'] and not r['unlocks'],r
   d.wait_for_function('trace.observed');assert a.evaluate('trace.complete&&trace.observed') and d.evaluate('trace.complete')
   if fault in ('none','crc-retry','sequence-retry','session-retry','result-replay'):
    assert a.evaluate('capture!==null')
    if profile=='lab':assert r['nativeProgrammedBytes']==36 and r['zeroFlashBeforeB'] and r['nativeReadbackSha256']=='17ecd9ded177883157661bedf68e4dfc94ec5967a0606a3c42320c0d6cd2dc2e'
    else:assert r['actualGuestTxBytes']==(97 if fault=='session-retry' else 92) and r['peerItemDiagnostic']==123 and r['localItemDiagnostic']==456
    # Independent unchanged D1 cold oracle tests the exact network-run bytes
    # (only no-fault cycle transcript has the canonical no-fault snapshot).
    if fault in ('none','result-replay'):
     exact=a.evaluate("""async profile=>{const m=await import('/qa/original.mjs');return m.verifyGeneratedParadiseTcpCold({...input,profile:'generated-'+profile+'-tcp',saved:capture});}""",profile)
     assert exact['coldBaseline'] and exact['coldDisplaced']
   else:assert r['flashUnchanged'] and not a.evaluate('capture')
   if fault=='result-replay':
    assert a.evaluate('capture!==null');a.evaluate('dc.send(lastResult)')
    for page in pages:page.wait_for_function('trace.closed',timeout=10000)
    assert a.evaluate('result.rollbackExact&&capture!==null&&!approvePending')
   print(label,profile,fault,'actual signed transcript',count,'native result',r,flush=True)
   if cold:
    a.evaluate("""async()=>{const db=await new Promise((res,rej)=>{const q=indexedDB.open('generated-signed-paradise-tcp-v13',1);q.onupgradeneeded=()=>q.result.createObjectStore('states');q.onsuccess=()=>res(q.result);q.onerror=rej;});await new Promise((res,rej)=>{const t=db.transaction('states','readwrite');t.objectStore('states').add(capture,'pair');t.oncomplete=res;t.onabort=rej;});db.close();}""")
    native_context.close();native_context=cold_context();a=native_context.new_page();a.goto(origin+'/qa/')
    result=a.evaluate("""async profile=>{const get=async n=>new Uint8Array(await(await fetch('/qa/'+n)).arrayBuffer()),m=await import('/qa/original.mjs');const input={js:await get('candidate.js'),wasm:await get('candidate.wasm'),program:await get(profile==='lab'?'paradise-tcp-generated-cpu.bin':'paradise-tcp-gift-generated-cpu.bin'),profile:'generated-'+profile+'-tcp'};const db=await new Promise((res,rej)=>{const q=indexedDB.open('generated-signed-paradise-tcp-v13',1);q.onupgradeneeded=()=>rej(Error('Missing network-run states'));q.onsuccess=()=>res(q.result);q.onerror=rej;});const saved=await new Promise((res,rej)=>{const q=db.transaction('states').objectStore('states').get('pair');q.onsuccess=()=>res(q.result);q.onerror=rej;});const valid=await m.verifyGeneratedParadiseTcpCold({...input,saved});let negatives=0;for(const bad of [{baseline:saved.displaced,displaced:saved.baseline},structuredClone(saved)]){if(bad.baseline!==saved.displaced)bad.displaced[bad.displaced.length-1]^=1;try{await m.verifyGeneratedParadiseTcpCold({...input,saved:bad});}catch{negatives++;}}db.close();return {valid,negatives};}""",profile)
    assert result['valid']['coldBaseline'] and result['valid']['coldDisplaced'] and result['negatives']==2,result
    native_context.close();temp.cleanup();print(cold_engine,profile,'actual network-run native snapshots persisted through entire process close/reopen; fresh native baseline/displaced exact, swapped/corrupt rejected 2/2',flush=True)

 if cross and other is not b:other.close()
 b.close();stop.set()
