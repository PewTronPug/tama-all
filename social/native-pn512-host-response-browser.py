"""Actual signed generated 4U or 4U+ native PN512 CPU TX/RX with fixed host responder.
No native NFC peer, retail payload or physical RF."""
import os,socket,struct,sys,threading,uuid
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1];D1=Path(sys.argv[1]).resolve();room=str(uuid.uuid4());cross=os.getenv('TAMA_TEST_CROSS')=='1';model=os.getenv('TAMA_NFC_MODEL','fouru');fault=os.getenv('TAMA_NFC_FAULT','none');label='Chromium ↔ Linux WebKit' if cross else LABEL;assert model in ('fouru','fouruplus') and fault in ('none','cancel','expire','corrupt','model-mismatch','format-mismatch','profile-mismatch','request','partial','order','tamper')
# Serve only explicit generated fixture code dependencies and reviewed binary.
files={'/qa/'+n:D1/n.split('?')[0] for n in ('nfc-generated-cpu-packet.mjs','nfc-pane-paced-stock.mjs','native-byte-length.mjs','native-byte-length.mjs?v=native-companion-owned-2','fouru-pn512-paced-disposable.wasm','fouruplus-pn512-paced-disposable.wasm')}
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/qa/':raw=b'<!doctype html><meta charset=utf-8><title>Generated PN512 CPU/host response QA</title><h1>SYNTHETIC TEST ONLY</h1><button id=review disabled>Ready generated PN512 diagnostic</button><button id=nativeStart disabled>Send reviewed synthetic response</button><button id=cancel disabled>Cancel generated link</button><button id=undo disabled>Restore generated baseline</button>';mime='text/html'
  elif self.path in files:
   path=files[self.path];raw=path.read_bytes();mime='application/wasm' if path.suffix=='.wasm' else 'text/javascript'
  elif self.path in ('/labs/native-link-diagnostic/pn512-host-response-session.mjs','/social/peer-proof.mjs'):return super().do_GET()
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
  page.evaluate("""async ([room,peerId,peerProof,role,lane,fault,model])=>{
   const {GeneratedPn512HostResponseSession}=await import('/labs/native-link-diagnostic/pn512-host-response-session.mjs');
   window.guest=null;window.baseline=null;window.errors=[];window.received=0;window.faulted=false;window.nativeTx=[];
   if(lane===0){const {openGeneratedNfcCpuReceiver}=await import('/qa/nfc-generated-cpu-packet.mjs');const binary=new Uint8Array(await(await fetch('/qa/'+model+'-pn512-paced-disposable.wasm')).arrayBuffer());window.guest=await openGeneratedNfcCpuReceiver({binary,model});window.baseline={cycles:String(guest.cycles()),frame:guest.frame(),token:await guest.checkpoint(),inspect:await guest.inspect()};}
   window.auth=proofModule.createPinnedSession({room,ownId,peerId,role,transport:'direct',local,peerProof,peerPublic:await proofModule.verifiedPublic(peerProof),send:raw=>dc.send(raw),owns:()=>dc.readyState==='open'&&(!window.trace||!trace.closed)});
   let startPromise=null,receiveTail=Promise.resolve(),sendTail=Promise.resolve(),early=[];
   const receive=raw=>{receiveTail=receiveTail.then(async()=>{await startPromise;if(!auth.ready()){await auth.handshake(raw);return;}const decoded=await auth.unwrap(raw);const bytes=Uint8Array.from(atob(decoded),x=>x.charCodeAt(0));received++;trace.receive(bytes.buffer);if(trace.closed)dc.close();}).catch(e=>{errors.push(e.message);trace.close('signed PN512 diagnostic frame refused');});};
   dc.onmessage=e=>{if(!startPromise)early.push(e.data);else receive(e.data);};dc.onclose=()=>{if(!trace.closed)trace.close('peer disconnected');};
   window.startAuth=()=>{startPromise=auth.start();for(const raw of early)receive(raw);early=[];};
   const send=bytes=>{const copy=bytes.slice();let outgoing=copy;let tamper=false;
    if(lane===0&&!faulted&&copy[5]===1&&['model-mismatch','format-mismatch','profile-mismatch'].includes(fault)){outgoing=copy.slice();if(fault==='model-mismatch')outgoing[6]=model==='fouru'?5:4;else if(fault==='format-mismatch')outgoing[8]=model==='fouru'?2:1;else outgoing[4]=6;faulted=true;}
    if(lane===0&&copy[5]===3){nativeTx.push({turn:copy[25],bytes:[...copy.subarray(26)]});if(fault==='request'&&!faulted){outgoing=copy.slice();outgoing[26]^=1;faulted=true;}}
    if(lane===1&&!faulted&&copy[5]===4&&['corrupt','partial','order','tamper'].includes(fault)){outgoing=copy.slice();faulted=true;if(fault==='corrupt')outgoing[26]^=1;else if(fault==='partial')outgoing=outgoing.slice(0,-1);else if(fault==='order')outgoing[25]=2;else tamper=true;}
    sendTail=sendTail.then(async()=>{let raw=await auth.wrap(btoa(String.fromCharCode(...outgoing)));if(tamper){const env=JSON.parse(raw);env[2]=(env[2][0]==='A'?'B':'A')+env[2].slice(1);raw=JSON.stringify(env);}dc.send(raw);}).catch(e=>{errors.push(e.message);trace.close('signed PN512 diagnostic send failed');});};
   window.trace=new GeneratedPn512HostResponseSession({role:lane===0?'native-guest':'host-synthetic',model,room,core:guest,ttlMs:fault==='expire'?500:10000,send,onClose:()=>{if(dc.readyState==='open')dc.close();}});
   window.snapshot=()=>({role:lane===0?'actual native generated CPU':'fixed synthetic host responder',model,cycles:guest?String(guest.cycles()):null,state:guest?.state()??null,consumption:guest?.consumption()??null,phase:trace.phase,turn:trace.turn,steps:trace.steps,pending:trace.pending,closed:trace.closed,reason:trace.reason,received,errors:[...errors]});
  }""",[room,ids[1-i],proofs[1-i],'offer' if i==0 else 'answer',i,fault,model])
 a.evaluate('startAuth()');d.evaluate('startAuth()');pages=(a,d)
 for page in pages:page.wait_for_function('auth.ready()',timeout=10000)
 assert d.evaluate('guest===null') and a.evaluate("String(guest.cycles())==='600'&&guest.state()==='detached'")
 def rollback(success=False):
  a.evaluate("""()=>{const btn=document.querySelector('#undo');btn.disabled=false;btn.onclick=async()=>{btn.disabled=true;try{const original=guest;original.free();window.guest=await original.rebuild(baseline.token);const frame=guest.frame(),inspect=await guest.inspect();window.undoResult=await guest.matchesCheckpoint(baseline.token)&&JSON.stringify(inspect)===JSON.stringify(baseline.inspect)&&String(guest.cycles())==='600'&&guest.state()==='detached'&&frame.length===baseline.frame.length&&frame.every((v,i)=>v===baseline.frame[i])&&trace.closed&&trace.tickGuest()===false;}catch(e){window.undoError=e.message;window.undoResult=false;}};}""")
  a.locator('#undo').click();a.wait_for_function("typeof undoResult==='boolean'");assert a.evaluate('undoResult'),a.evaluate('window.undoError??null')
  if success:assert a.evaluate("""async()=>{const recovered=await guest.rebuild(displaced.token);try{const frame=recovered.frame();return await recovered.matchesCheckpoint(displaced.token)&&JSON.stringify(await recovered.inspect())===JSON.stringify(displaced.inspect)&&String(recovered.cycles())==='44401'&&frame.length===displaced.frame.length&&frame.every((x,i)=>x===displaced.frame[i])&&await guest.matchesCheckpoint(baseline.token);}finally{recovered.free();guest.releaseCheckpoint(displaced.token);}}""")
 def close_both():
  for page in pages:page.wait_for_function('trace.closed',timeout=10000)
  assert a.evaluate('trace.tickGuest()') is False
 if fault in ('model-mismatch','format-mismatch','profile-mismatch'):
  a.evaluate('trace.start()');close_both()
  assert a.evaluate("String(guest.cycles())==='600'&&guest.state()==='detached'") and a.evaluate('guest.matchesCheckpoint(baseline.token)')
  rollback();print(label+' actual signed '+model+' '+fault+' refused before native attach or CPU tick; exact separate baseline restored.',flush=True)
 else:
  assert d.evaluate('trace.respond()') is False and a.evaluate('trace.tickGuest()') is False
  a.evaluate('trace.start()');d.wait_for_function('received===1');d.evaluate('trace.start()');a.wait_for_function('received===1')
  for page in pages:page.evaluate("""()=>{const b=document.querySelector('#review');b.disabled=false;b.onclick=()=>{window.readyVote=trace.ready();b.disabled=true;};const c=document.querySelector('#cancel');c.disabled=false;c.onclick=()=>trace.close('explicit generated PN512 cancellation');}""")
  a.locator('#review').click();assert a.evaluate('readyVote') is True;d.wait_for_function('received===2');assert d.evaluate('trace.respond()') is False and a.evaluate('trace.tickGuest()') is False and a.evaluate('guest.matchesCheckpoint(baseline.token)')
  d.locator('#review').click();assert d.evaluate('readyVote') is True
  for page in pages:page.wait_for_function("trace.phase==='active'")
  d.evaluate("()=>{const b=document.querySelector('#nativeStart');b.disabled=false;b.onclick=()=>{window.sendVote=trace.respond();};}")
  assert a.evaluate("String(guest.cycles())==='600'") and d.evaluate('trace.respond()') is False
  expected_requests=[dict(turn=1,bytes=[49,82,167,0]),dict(turn=2,bytes=[130,68,254,101])]
  stopped=False
  for turn in (1,2):
   a.evaluate("()=>{let n=0;while(!trace.pending&&!trace.closed&&n<500){if(!trace.tickGuest())throw Error(trace.reason);n++;}if(!trace.pending&&!trace.closed)throw Error('No native PN512 request');}")
   if fault=='request':
    close_both();assert a.evaluate('nativeTx')==expected_requests[:1];assert a.evaluate('guest.consumption().receiveBytes===0&&guest.state()==="discard-required"')
    rollback();print(label+' actual '+model+' native TX witness crossed signed channel but wrong request rejected before host response; exact baseline restored.',flush=True);stopped=True;break
   d.wait_for_function('trace.pending');assert a.evaluate('nativeTx')==expected_requests[:turn];cycles=a.evaluate('String(guest.cycles())')
   assert a.evaluate('trace.tickGuest()') is False and a.evaluate('String(guest.cycles())')==cycles
   if fault=='expire':
    close_both();assert a.evaluate('String(guest.cycles())')==cycles and a.evaluate('guest.state()')=='discard-required'
    rollback();print(label+' actual '+model+' native TX waits without CPU advance during elapsed signed response lease; quarantine and exact baseline restored.',flush=True);stopped=True;break
   d.locator('#nativeStart').click();assert d.evaluate('sendVote') is True
   if fault in ('partial','order','tamper'):
    close_both();assert a.evaluate('String(guest.cycles())')==cycles and a.evaluate('guest.consumption().receiveBytes===0&&guest.state()==="discard-required"')
    rollback();print(label+' actual '+model+' '+fault+' signed response refused before native offer/tick; exact baseline restored.',flush=True);stopped=True;break
   a.wait_for_function('n=>trace.turn===n&&!trace.pending',arg=turn)
   assert a.evaluate('String(guest.cycles())')==cycles
   if fault=='cancel':
    a.evaluate("()=>{let n=0;while(guest.consumption().receiveBytes===0&&n<100){if(!trace.tickGuest())throw Error(trace.reason);n++;}}")
    assert a.evaluate('guest.consumption().receiveBytes')==1
    cycles=a.evaluate('String(guest.cycles())');a.locator('#cancel').click();close_both();assert a.evaluate('String(guest.cycles())')==cycles and a.evaluate('guest.state()')=='discard-required'
    assert a.evaluate("async()=>{try{await guest.checkpoint();return false;}catch{return true;}}")
    rollback();print(label+' actual '+model+' cancel after one native CPU response byte consumed, no further ticks; partial checkpoint refused and exact baseline restored.',flush=True);stopped=True;break
  if not stopped:
   a.evaluate("()=>{let n=0;while(trace.phase!=='transport-only'&&!trace.closed&&n<500){if(!trace.tickGuest())throw Error(trace.reason);n++;}}")
   d.wait_for_function("trace.phase==='transport-only'");assert a.evaluate("trace.phase==='transport-only'&&trace.steps===73&&String(guest.cycles())==='44401'&&trace.tickGuest()===false")
   a.locator('#cancel').click();close_both()
   if fault=='corrupt':
    witness=a.evaluate('guest.inspectDiagnostic()');first=[23,53,152,34,1,97,144,253,69,195,115,132];crc=0
    for value in first:
     crc^=value
     for _ in range(8):crc=(crc>>1)^0x8408 if crc&1 else crc>>1
    corrupted=first+[crc&255,crc>>8]+[209,140,242,14,87,154,104,123,192,23,105,47,59,194]
    assert witness['received']==corrupted and not witness['exact'] and witness['rxIrqWitness']==[96,96],witness
    assert a.evaluate("async()=>{try{await guest.checkpoint();return false;}catch{return true;}}")
    rollback();print(label+' actual '+model+' signed corrupted response reached native CPU SRAM, native exact checkpoint gate rejected and baseline restored.',flush=True)
   else:
    witness=a.evaluate('guest.inspect()');expected=[22,53,152,34,1,97,144,253,69,195,115,132,225,100,209,140,242,14,87,154,104,123,192,23,105,47,59,194]
    assert witness['received']==expected and witness['rxIrqWitness']==[96,96] and witness['cycles']=='44401' and witness['pc']==33556602 and witness['exact'],witness
    assert witness['format']==('4UQ1' if model=='fouru' else 'CCP1')
    a.evaluate("""async()=>{window.displaced={token:await guest.checkpoint(),frame:guest.frame(),inspect:await guest.inspect()};}""")
    rollback(True)
    print(label+' actual '+model+' native CPU TX two exact signed requests -> host synthetic responses -> actual 28 receive bytes incl native CRC and IRQ96 each, 73×20us slices, 600→44401 cycles; exact separate baseline/displaced checkpoint+LCD. No physical RF or second native NFC peer.',flush=True)
 a.evaluate('guest.releaseCheckpoint(baseline.token);guest.free();pc.close()');d.evaluate('pc.close()')
 if cross:other.close()
 b.close();stop.set()
