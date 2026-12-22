"""Actual signed generated mode6 PN512 native CPU -> remote generated phone -> native NOR.
No retail payload, RF or native toy peer."""
import hashlib,os,socket,tempfile,struct,sys,threading,uuid
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1];D1=Path(sys.argv[1]).resolve();room=str(uuid.uuid4());cross=os.getenv('TAMA_TEST_CROSS')=='1';model=os.getenv('TAMA_NFC_MODEL','fouru');fault=os.getenv('TAMA_DEP_NOR_FAULT','none');label='Chromium ↔ Linux WebKit' if cross else LABEL;cold=os.getenv('TAMA_DEP_NOR_COLD')=='1';cold_engine=os.getenv('TAMA_DEP_NOR_COLD_ENGINE','chromium');assert not cold or fault=='none' and cold_engine in ('chromium','webkit');assert model in ('fouru','fouruplus') and fault in ('none','corrupt','cancel-validated','cancel-rx','cancel-program','model-mismatch','format-mismatch','plan-replay','wrong-clock','result-replay','lost-ready')
source=(D1/'nfc-generated-dep-nor.mjs').read_bytes();assert hashlib.sha256(source).hexdigest()=='dd6e197c2cf50e933dc197b58dfabcbc18b6b7ae2799d07a94d8c19be91a234a'
for what in (b'function frames(',b'async function fixedReference(',b'function program('):
 assert source.count(what)==1;source=source.replace(what,b'export '+what,1)
files={'/qa/'+n:D1/n for n in ('nfc-dep-phone.mjs','native-byte-length.mjs','nfc-dep-phone-generated.wasm','fouru-pn512-paced-disposable.wasm','fouruplus-pn512-paced-disposable.wasm')}
files['/qa/native-nfc-dep-nor-signed.mjs']=ROOT/'social/native-nfc-dep-nor-signed.mjs'

class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/qa/':raw=b'<!doctype html><meta charset=utf-8><title>Generated native mode6 DEP/NOR QA</title><h1>SYNTHETIC TEST ONLY</h1><button id=review disabled>Ready generated native model</button><button id=nativeStart disabled>Start generated native mode6</button><button id=respond disabled>Send reviewed generated phone plan</button><button id=deliver disabled>Confirm actual phone delivery deadline</button><button id=approve disabled>Explicit native B: approve verified generated payload</button><button id=cancel disabled>Cancel generated link</button><button id=undo disabled>Restore generated baseline</button>';mime='text/html'
  elif self.path=='/qa/nfc-generated-dep-nor-fixture.mjs':raw=source;mime='text/javascript'
  elif self.path in files:
   path=files[self.path];raw=path.read_bytes();mime='application/wasm' if path.suffix=='.wasm' else 'text/javascript'
  elif self.path in ('/labs/native-link-diagnostic/pn512-dep-nor-session.mjs','/social/peer-proof.mjs'):return super().do_GET()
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
 threading.Thread(target=respond,daemon=True).start();threading.Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port);url='stun:127.0.0.1:'+str(stun.getsockname()[1]);b=launch_test_browser(p,args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns','--allow-loopback-in-peer-connection']);other=p.webkit.launch(headless=True) if cross and not(cold and cold_engine=='webkit') else b
 profile=tempfile.TemporaryDirectory() if cold else None
 def cold_context():
  if cold_engine=='webkit':return p.webkit.launch_persistent_context(profile.name,headless=True,service_workers='block')
  return p.chromium.launch_persistent_context(profile.name,headless=True,executable_path=os.environ['CHROMIUM_RUN'],args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns','--allow-loopback-in-peer-connection'],service_workers='block')
 native_context=cold_context() if cold else b.new_context(service_workers='block')
 a=native_context.new_page();d=other.new_context(service_workers='block').new_page()
 for page,offer in ((a,True),(d,False)):
  page.goto(origin+'/qa/');page.evaluate("""([url,offer])=>{window.pc=new RTCPeerConnection({iceServers:[{urls:url}]});function bind(c){window.dc=c;c.binaryType='arraybuffer';}if(offer)bind(pc.createDataChannel('generated-native-cpu',{ordered:true}));else pc.ondatachannel=e=>bind(e.channel);}""",[url,offer])
 def gather(page,typ,desc=None):
  page.evaluate("""async ([typ,desc])=>{if(desc)await pc.setRemoteDescription(desc);await pc.setLocalDescription(typ==='offer'?await pc.createOffer():await pc.createAnswer());}""",[typ,desc]);page.wait_for_function("pc.iceGatheringState==='complete'",timeout=20000);result=page.evaluate("pc.localDescription.toJSON()");assert 'a=candidate:' in result['sdp'];return result
 offer=gather(a,'offer');answer=gather(d,'answer',offer);a.evaluate("async desc=>pc.setRemoteDescription(desc)",answer)
 for page in (a,d):
  page.wait_for_function("window.dc?.readyState==='open'",timeout=30000);page.evaluate("""async()=>{window.proofModule=await import('/social/peer-proof.mjs');window.local=await proofModule.generateLocalProof();window.ownId=crypto.randomUUID();}""")
 ids=[page.evaluate('ownId') for page in (a,d)];proofs=[page.evaluate('local.proof') for page in (a,d)]
 for i,page in enumerate((a,d)):
  laneModel=('fouruplus' if model=='fouru' else 'fouru') if fault=='model-mismatch' and i==1 else model
  page.evaluate("""async ([room,peerId,peerProof,role,lane,fault,model])=>{
   const {GeneratedNfcDepNorSession}=await import('/labs/native-link-diagnostic/pn512-dep-nor-session.mjs'),{openGeneratedDepNorGuest,openGeneratedDepNorPhone}=await import('/qa/native-nfc-dep-nor-signed.mjs');
   const get=async n=>new Uint8Array(await(await fetch('/qa/'+n)).arrayBuffer()),phoneBinary=await get('nfc-dep-phone-generated.wasm');
   const nativeRole=lane===0?'native-guest':'generated-phone';window.guest=lane===0?await openGeneratedDepNorGuest({model,hostBinary:await get(model+'-pn512-paced-disposable.wasm'),phoneBinary}):await openGeneratedDepNorPhone({model,binary:phoneBinary});
   window.baseline=lane===0?guest.checkpoint():null;window.errors=[];window.received=0;window.outgoing=[];window.faulted=false;window.lastPlan=null;window.lastResult=null;
   window.auth=proofModule.createPinnedSession({room,ownId,peerId,role,transport:'direct',local,peerProof,peerPublic:await proofModule.verifiedPublic(peerProof),send:raw=>dc.send(raw),owns:()=>dc.readyState==='open'&&(!window.trace||!trace.closed)});
   let startPromise=null,receiveTail=Promise.resolve(),sendTail=Promise.resolve(),early=[];
   const receive=raw=>{receiveTail=receiveTail.then(async()=>{await startPromise;if(!auth.ready()){await auth.handshake(raw);return;}const decoded=await auth.unwrap(raw);received++;trace.receive(decoded);if(trace.closed)dc.close();}).catch(e=>{errors.push(e.message);trace.close('signed generated mode6 frame refused');});};
   dc.onmessage=e=>{if(!startPromise)early.push(e.data);else receive(e.data);};dc.onclose=()=>{if(!trace.closed)trace.close('peer disconnected');};window.startAuth=()=>{startPromise=auth.start();for(const raw of early)receive(raw);early=[];};
   const send=raw=>{const msg=JSON.parse(raw);outgoing.push(structuredClone(msg));
    if(lane===0&&msg.kind==='hello'&&fault==='format-mismatch'){msg.format=model==='fouru'?'CCP1':'4UQ1';}
    if(lane===1&&msg.kind==='plan'&&msg.turn===6&&fault==='corrupt'){msg.bytes[80]^=1;}
    if(lane===0&&msg.kind==='due'&&msg.turn===1&&fault==='wrong-clock'){msg.cycle++;}
    sendTail=sendTail.then(async()=>{const signed=await auth.wrap(JSON.stringify(msg));if(msg.kind==='plan')lastPlan=signed;if(msg.kind==='result')lastResult=signed;dc.send(signed);}).catch(e=>{errors.push(e.message);trace.close('signed mode6 send failed');});};
   window.trace=new GeneratedNfcDepNorSession({role:nativeRole,model,room,core:guest,send,onClose:()=>{if(dc.readyState==='open')dc.close();}});
   const button=(id,fn)=>{const n=document.querySelector('#'+id);n.disabled=false;n.onclick=()=>window[id+'Result']=fn();};
   button('review',()=>trace.ready());button('nativeStart',()=>trace.start());button('cancel',()=>trace.close('explicit generated mode6 cancellation'));
   if(lane===1){button('respond',()=>trace.respond());button('deliver',()=>trace.deliver());}
  }""",[room,ids[1-i],proofs[1-i],'offer' if i==0 else 'answer',i,fault,laneModel])
 a.evaluate('startAuth()');d.evaluate('startAuth()');pages=(a,d)
 for page in pages:page.wait_for_function('auth.ready()',timeout=10000)
 assert a.evaluate("guest.ready()&&guest.progress().cycles==='600'") and d.evaluate('guest.ready()')
 def close_both():
  for page in pages:page.wait_for_function('trace.closed',timeout=15000)
 def restore(success=False):
  r=a.evaluate("""async success=>{const old=guest,end=success?old.checkpoint():null;old.free();window.guest=await old.rebuild(baseline);const exact=guest.matchesCheckpoint(baseline)&&guest.ready()&&trace.closed&&!trace.tickGuest();let retained=false;if(end){const saved=await guest.rebuild(end);try{retained=saved.matchesCheckpoint(end);await saved.terminal();}finally{saved.free();guest.releaseCheckpoint(end);}}guest.releaseCheckpoint(baseline);guest.free();pc.close();return {exact,retained};}""",success);assert r=={'exact':True,'retained':success},r
  d.evaluate('guest.free();pc.close()')
 if fault in ('model-mismatch','format-mismatch'):
  a.evaluate('trace.hello()');close_both();assert a.evaluate('guest.matchesCheckpoint(baseline)');restore();print(label+' '+model+' signed model/format mismatch refused BEFORE actual native A or PN512 attach.',flush=True)
 else:
  a.evaluate('trace.hello()');d.wait_for_function('received===1');d.evaluate('trace.hello()');a.wait_for_function('received===1')
  a.locator('#review').click();assert a.evaluate('reviewResult');d.wait_for_function('received===2');assert a.evaluate('guest.matchesCheckpoint(baseline)') and d.evaluate('guest.ready()')
  d.locator('#review').click();assert d.evaluate('reviewResult')
  for page in pages:page.wait_for_function("trace.phase==='both-ready'")
  if fault=='lost-ready':
   a.evaluate('guest.free()');a.locator('#nativeStart').click();assert not a.evaluate('nativeStartResult');close_both();assert d.evaluate('!outgoing.some(x=>x.kind==="plan"||x.kind==="delivery"||x.kind==="start")');restore();print(label+' '+model+' actual native witness lost after Ready, no signed Start or native phone request, exact baseline restored.',flush=True)
   if cross and other is not b:other.close()
   b.close();stop.set();sys.exit(0)
  a.locator('#nativeStart').click();assert a.evaluate('nativeStartResult');d.wait_for_function('received===3')
  a.wait_for_timeout(500);assert a.evaluate('guest.matchesCheckpoint(baseline)&&!trace.tickGuest()') and d.evaluate('guest.ready()&&!trace.respond()')
  d.locator('#nativeStart').click();assert d.evaluate('nativeStartResult')
  for page in pages:page.wait_for_function("trace.phase==='active'")
  aborted=False
  for turn in range(1,10):
   a.evaluate("""()=>{for(let i=0;i<1000&&trace.wait!=='plan';i++)if(!trace.tickGuest())throw Error(trace.reason);if(trace.wait!=='plan')throw Error('No actual native request.');}""")
   d.wait_for_function("trace.wait==='respond'");assert a.evaluate('trace.turn')==turn and d.evaluate('trace.turn')==turn
   actual=a.evaluate('guest.progress()');assert a.evaluate('!trace.tickGuest()') and a.evaluate('guest.progress()')==actual
   d.locator('#respond').click();assert d.evaluate('respondResult')
   a.wait_for_function('trace.wait===null')
   if fault=='plan-replay' and turn==1:
    d.evaluate('dc.send(lastPlan)');close_both();assert a.evaluate('guest.progress().cycles')==actual['cycles'];aborted=True;break
   a.evaluate("""()=>{for(let i=0;i<1000&&trace.wait!=='delivery';i++)if(!trace.tickGuest())throw Error(trace.reason);if(trace.wait!=='delivery')throw Error('No actual native due.');}""")
   if fault=='wrong-clock' and turn==1:close_both();aborted=True;break
   d.wait_for_function("trace.wait==='deliver'");due=a.evaluate('guest.progress()');assert int(due['cycles'])==int(actual['cycles'])+9000 and a.evaluate('!trace.tickGuest()') and a.evaluate('guest.progress()')==due
   d.locator('#deliver').click();assert d.evaluate('deliverResult');a.wait_for_function('trace.wait===null');assert a.evaluate('guest.progress().cycles')==due['cycles'] or turn==9
   if fault=='cancel-rx' and turn==6:
    partial=a.evaluate("""()=>{for(let i=0;i<1000&&guest.progress().cycles!=='217804';i++)if(!trace.tickGuest())throw Error(trace.reason);return guest.progress();}""")
    assert partial['cycles']=='217804' and partial['consumed']==129,partial
    d.locator('#cancel').click();close_both();assert a.evaluate('guest.progress().cycles')=='217804' and a.evaluate("()=>{try{guest.checkpoint();return false;}catch{return true;}}");aborted=True;break
  if aborted:
   restore();print(label+' '+model+' generated native signed '+fault+' refused/canceled and exact baseline restored.',flush=True)
  else:
   a.evaluate("""()=>{for(let i=0;i<1000&&trace.phase==='active';i++)if(!trace.tickGuest())throw Error(trace.reason);}""")
   review=a.evaluate('guest.inspectReview()');assert review['received']==445 and review['irq']==[96]*9 and review['zeroNor'],review
   assert d.evaluate("guest.progress().stage==='done'") and len(a.evaluate("outgoing.filter(x=>x.kind==='request')"))==9 and len(d.evaluate("outgoing.filter(x=>x.kind==='delivery')"))==9
   if fault=='corrupt':
    assert review['reject'] and review['marker']==225 and review['cycles']=='617404' and not a.evaluate('trace.approve()');a.locator('#cancel').click();close_both();restore();print(label+' '+model+' signed corrupt plan reached actual native 445-byte stream, guest E1 and zero NOR, B refused, exact rollback.',flush=True)
   else:
    assert review['valid'] and review['marker']==161 and review['cycles']=='619804' and len(review['staged'])==300
    a.wait_for_timeout(750);assert a.evaluate('guest.inspectReview()')==review and a.locator('#approve').is_disabled()
    if fault=='cancel-validated':
     a.locator('#cancel').click();close_both();restore();print(label+' '+model+' actual signed native 445-byte/300-byte validated review declined before B, zero NOR, exact rollback.',flush=True)
    else:
     a.evaluate("()=>{const b=document.querySelector('#approve');b.disabled=false;b.onclick=()=>{b.disabled=true;window.approved=trace.approve();};}");a.locator('#approve').click();assert a.evaluate('approved')
     if fault=='cancel-program':
      partial=a.evaluate("""async()=>{for(let i=0;i<100;i++){const step=await trace.tickProgram(1);if(!step)throw Error(trace.reason);if(step.partial>0)return step;}throw Error('No partial native NOR');}""");assert partial['partial']==3 and partial['cycles']=='619896' and partial['busy']==2,partial
      a.locator('#cancel').click();close_both();restore();print(label+' '+model+' explicit local B partial native NOR 3 bytes at619896, busy snapshots refused, exact rollback.',flush=True)
     else:
      terminal=a.evaluate("""async()=>{for(let i=0;i<1500;i++){const step=await trace.tickProgram();if(!step)throw Error(trace.reason);if(step.done){window.programSteps=step;return guest.terminal();}}throw Error('No native NOR terminal');}""")
      assert terminal['cycles']=='626409' and terminal['pc']==4180 and terminal['bytes']==300 and terminal['sha256']=='ac719499ce0478fd0b3c3ad1f9fc2603caa3bbbc654f80d432c212057bf1f832' and terminal['overlay']==(0x5b0000 if model=='fouru' else 0x5c0000) and terminal['liveOverlay']==1,terminal
      d.wait_for_function("trace.phase==='observed-only'");assert a.evaluate('programSteps.busy')==6 and not a.evaluate('trace.approve()')
      if cold:
       a.evaluate("""async model=>{const t=guest.checkpoint();try{const fixture=guest.exportColdFixture(baseline,t),db=await new Promise((res,rej)=>{const r=indexedDB.open('generated-signed-dep-nor-cold-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('runs');r.onsuccess=()=>res(r.result);r.onerror=rej;});try{await new Promise((res,rej)=>{const tx=db.transaction('runs','readwrite');tx.objectStore('runs').put({active:'displaced',model,fixture},'fixed');tx.oncomplete=res;tx.onabort=rej;});}finally{db.close();}}finally{guest.releaseCheckpoint(t);}}""",model)
      if fault=='result-replay':a.evaluate('dc.send(lastResult)')
      else:a.locator('#cancel').click()
      close_both();assert a.evaluate('guest.terminal()')==terminal
      if cold:
       a.evaluate('guest.releaseCheckpoint(baseline);guest.free();pc.close()');d.evaluate('guest.free();pc.close()');native_context.close()
       verify_cold="""async ([model,active])=>{const {verifyGeneratedNfcDepNorCold:verify}=await import('/qa/nfc-generated-dep-nor-fixture.mjs'),get=async n=>new Uint8Array(await(await fetch('/qa/'+n)).arrayBuffer()),hostBinary=await get(model+'-pn512-paced-disposable.wasm'),phoneBinary=await get('nfc-dep-phone-generated.wasm'),db=await new Promise((res,rej)=>{const r=indexedDB.open('generated-signed-dep-nor-cold-v1');r.onsuccess=()=>res(r.result);r.onerror=rej;});try{const row=await new Promise((res,rej)=>{const r=db.transaction('runs').objectStore('runs').get('fixed');r.onsuccess=()=>res(r.result);r.onerror=rej;});if(row.model!==model||row.active!==active)throw Error('Cold generated model/active changed');const opts={model,hostBinary,phoneBinary},result=await verify({...opts,saved:row.fixture});let corrupt=false,swapped=false;const bad=structuredClone(row.fixture);bad.displaced[100]^=1;try{await verify({...opts,saved:bad});}catch{corrupt=true;}try{await verify({...opts,saved:{baseline:row.fixture.displaced,displaced:row.fixture.baseline}});}catch{swapped=true;}if(active==='displaced')await new Promise((res,rej)=>{const tx=db.transaction('runs','readwrite');tx.objectStore('runs').put({...row,active:'baseline'},'fixed');tx.oncomplete=res;tx.onabort=rej;});return {...result,corrupt,swapped,active};}finally{db.close();}}"""
       hashes=[]
       for active in ('displaced','baseline'):
        native_context=cold_context();page=native_context.new_page();page.goto(origin+'/qa/');proof=page.evaluate(verify_cold,[model,active]);assert proof['coldBaseline'] and proof['coldDisplaced'] and proof['corrupt'] and proof['swapped'] and proof['active']==active,proof;hashes.append((proof['baselineSha256'],proof['displacedSha256']));native_context.close()
       assert hashes[0]==hashes[1];profile.cleanup();print(cold_engine+' '+model+' actual signed receiver persistent browser process closed/reopened twice, exact D1 native cold oracle, corrupted/swapped reject, active baseline rollback/displaced retained '+repr(hashes[0]),flush=True)
      else:restore(True)
      print(label+' '+model+' actual 9 native TX requests via signed remote generated phone, nine exact cycle+9000 paced delivery acks, actual445 bytes/IRQ96×9, native A1/619804 paused before explicit B, actual300 native NOR/readback/626409 PC4180, signed result advisory; exact baseline/displaced native/LCD.',flush=True)
 if cross and other is not b:other.close()
 b.close();stop.set()
