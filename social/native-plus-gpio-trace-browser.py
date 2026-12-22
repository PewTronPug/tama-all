"""Actual signed synthetic host waveform -> generated Plus Color GPIO receiver only.
No native TX endpoint or stock gameplay."""
import os,socket,struct,sys,threading,uuid
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1];D1=Path(sys.argv[1]).resolve();room=str(uuid.uuid4());cross=os.getenv('TAMA_TEST_CROSS')=='1';fault=os.getenv('TAMA_PLUS_FAULT','none');label='Chromium ↔ Linux WebKit' if cross else LABEL;assert fault in ('none','cancel','partial-cancel','expire','corrupt','model-mismatch','profile-mismatch','partial','order','tamper')
# Serve only explicit generated fixture code dependencies and reviewed binary.
files={'/qa/'+n:D1/n.split('?')[0] for n in ('plus-color-generated-gpio-packet.mjs','plus-color-gpio-browser-runtime.mjs','plus-color-gpio-native-disposable.wasm','native-byte-length.mjs','native-byte-length.mjs?v=native-companion-owned-2')}
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/qa/':raw=b'<!doctype html><meta charset=utf-8><title>Generated Plus Color synthetic receiver QA</title><h1>SYNTHETIC TEST ONLY</h1><button id=review disabled>Ready synthetic waveform diagnostic</button><button id=nativeStart disabled>Send reviewed synthetic group</button><button id=cancel disabled>Cancel generated link</button><button id=undo disabled>Restore generated baseline</button>';mime='text/html'
  elif self.path in files:
   path=files[self.path];raw=path.read_bytes();mime='application/wasm' if path.suffix=='.wasm' else 'text/javascript'
  elif self.path in ('/labs/native-link-diagnostic/plus-gpio-trace-session.mjs','/social/peer-proof.mjs'):return super().do_GET()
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
   const {GeneratedPlusGpioTraceSession}=await import('/labs/native-link-diagnostic/plus-gpio-trace-session.mjs');
   window.guest=null;window.baseline=null;window.errors=[];window.received=0;window.faulted=false;
   if(lane===1){const {openGeneratedPlusColorGpioReceiver}=await import('/qa/plus-color-generated-gpio-packet.mjs');const binary=new Uint8Array(await(await fetch('/qa/plus-color-gpio-native-disposable.wasm')).arrayBuffer());window.guest=await openGeneratedPlusColorGpioReceiver({binary});window.baseline={cycles:String(guest.cycles()),frame:guest.frame(),token:await guest.checkpoint(),inspect:await guest.inspect()};}
   window.auth=proofModule.createPinnedSession({room,ownId,peerId,role,transport:'direct',local,peerProof,peerPublic:await proofModule.verifiedPublic(peerProof),send:raw=>dc.send(raw),owns:()=>dc.readyState==='open'&&(!window.trace||!trace.closed)});
   let startPromise=null,receiveTail=Promise.resolve(),sendTail=Promise.resolve(),early=[];
   const receive=raw=>{receiveTail=receiveTail.then(async()=>{await startPromise;if(!auth.ready()){await auth.handshake(raw);return;}const decoded=await auth.unwrap(raw);const bytes=Uint8Array.from(atob(decoded),x=>x.charCodeAt(0));received++;trace.receive(bytes.buffer);if(trace.closed)dc.close();}).catch(e=>{errors.push(e.message);trace.close('signed Plus Color trace frame refused');});};
   dc.onmessage=e=>{if(!startPromise)early.push(e.data);else receive(e.data);};dc.onclose=()=>{if(!trace.closed)trace.close('peer disconnected');};
   window.startAuth=()=>{startPromise=auth.start();for(const raw of early)receive(raw);early=[];};
   const send=bytes=>{const copy=bytes.slice();let outgoing=copy;let tamper=false;
    if(lane===0&&!faulted&&copy[5]===1&&['model-mismatch','profile-mismatch'].includes(fault)){outgoing=copy.slice();if(fault==='model-mismatch')outgoing[6]=6;else outgoing[4]=5;faulted=true;}
    if(lane===0&&!faulted&&copy[5]===3&&['corrupt','partial','order','tamper'].includes(fault)){outgoing=copy.slice();faulted=true;if(fault==='corrupt')outgoing[25]^=0x80;else if(fault==='partial')outgoing=outgoing.slice(0,-1);else if(fault==='order')outgoing[24]=1;else tamper=true;}
    sendTail=sendTail.then(async()=>{let raw=await auth.wrap(btoa(String.fromCharCode(...outgoing)));if(tamper){const env=JSON.parse(raw);env[2]=(env[2][0]==='A'?'B':'A')+env[2].slice(1);raw=JSON.stringify(env);}dc.send(raw);}).catch(e=>{errors.push(e.message);trace.close('signed Plus Color trace send failed');});};
   window.trace=new GeneratedPlusGpioTraceSession({role:lane===0?'host-synthetic':'native-receiver',room,core:guest,ttlMs:fault==='expire'?500:10000,send,onClose:()=>{if(dc.readyState==='open')dc.close();}});
   window.snapshot=()=>({role:lane===0?'host synthetic waveform only':'native GPIO receiver only',cycles:guest?String(guest.cycles()):null,state:guest?.state()??null,observed:guest?.observed()??null,phase:trace.phase,completed:trace.completed,pending:trace.pending,closed:trace.closed,reason:trace.reason,received,errors:[...errors]});
  }""",[room,ids[1-i],proofs[1-i],'offer' if i==0 else 'answer',i,fault])
 a.evaluate('startAuth()');d.evaluate('startAuth()');pages=(a,d)
 for page in pages:page.wait_for_function('auth.ready()',timeout=10000)
 assert a.evaluate('guest===null') and d.evaluate("String(guest.cycles())==='400'&&guest.state()==='idle'")
 def rollback(success=False):
  d.evaluate("""()=>{const btn=document.querySelector('#undo');btn.disabled=false;btn.onclick=async()=>{btn.disabled=true;try{const original=guest;original.free();window.guest=await original.rebuild(baseline.token);const frame=guest.frame(),inspect=await guest.inspect();window.undoResult=await guest.matchesCheckpoint(baseline.token)&&JSON.stringify(inspect)===JSON.stringify(baseline.inspect)&&String(guest.cycles())==='400'&&guest.state()==='idle'&&frame.length===baseline.frame.length&&frame.every((v,i)=>v===baseline.frame[i])&&trace.closed&&trace.tickReceiver()===false;}catch(e){window.undoError=e.message;window.undoResult=false;}};}""")
  d.locator('#undo').click();d.wait_for_function("typeof undoResult==='boolean'");assert d.evaluate('undoResult'),d.evaluate('window.undoError??null')
  if success:assert d.evaluate("""async()=>{const recovered=await guest.rebuild(displaced.token);try{const frame=recovered.frame();return await recovered.matchesCheckpoint(displaced.token)&&JSON.stringify(await recovered.inspect())===JSON.stringify(displaced.inspect)&&String(recovered.cycles())==='99200'&&frame.length===displaced.frame.length&&frame.every((x,i)=>x===displaced.frame[i])&&await guest.matchesCheckpoint(baseline.token);}finally{recovered.free();guest.releaseCheckpoint(displaced.token);}}""")
 def close_both():
  for page in pages:page.wait_for_function('trace.closed',timeout=10000)
  assert d.evaluate('trace.tickReceiver()') is False
 if fault in ('model-mismatch','profile-mismatch'):
  a.evaluate('trace.start()');close_both()
  assert d.evaluate("String(guest.cycles())==='400'&&guest.state()==='idle'") and d.evaluate('guest.matchesCheckpoint(baseline.token)')
  rollback();print(label+' actual signed synthetic waveform '+fault+' refused before native schedule/tick; exact generated Plus Color baseline restored.',flush=True)
 else:
  assert a.evaluate('trace.sendNext()') is False and d.evaluate('trace.tickReceiver()') is False
  a.evaluate('trace.start()');d.wait_for_function('received===1');d.evaluate('trace.start()');a.wait_for_function('received===1')
  for page in pages:page.evaluate("""()=>{const b=document.querySelector('#review');b.disabled=false;b.onclick=()=>{window.readyVote=trace.ready();b.disabled=true;};const c=document.querySelector('#cancel');c.disabled=false;c.onclick=()=>trace.close('explicit generated waveform cancellation');}""")
  a.locator('#review').click();assert a.evaluate('readyVote') is True;d.wait_for_function('received===2');assert a.evaluate('trace.sendNext()') is False and d.evaluate('trace.tickReceiver()') is False and d.evaluate('guest.matchesCheckpoint(baseline.token)')
  d.locator('#review').click();assert d.evaluate('readyVote') is True
  for page in pages:page.wait_for_function("trace.phase==='both-ready'")
  a.evaluate("()=>{const b=document.querySelector('#nativeStart');b.disabled=false;b.onclick=()=>{window.sendVote=trace.sendNext();};}")
  assert d.evaluate('trace.tickReceiver()') is False and d.evaluate("String(guest.cycles())==='400'")
  a.locator('#nativeStart').click();assert a.evaluate('sendVote') is True
  if fault in ('partial','order','tamper'):
   close_both();assert d.evaluate("String(guest.cycles())==='400'&&guest.state()==='discard-required'&&guest.observed()===0")
   rollback();print(label+' actual signed synthetic waveform '+fault+' refused before receiver schedule/tick; exact generated baseline restored.',flush=True)
  else:
   d.wait_for_function('trace.pending');assert d.evaluate("String(guest.cycles())==='400'&&guest.state()==='pending'")
   assert a.evaluate('trace.sendNext()') is False
   if fault in ('cancel','expire'):
    if fault=='cancel':
     assert d.evaluate('trace.tickReceiver()') is True and d.evaluate('guest.observed()')==1
     cycles=d.evaluate('String(guest.cycles())');d.locator('#cancel').click()
    else:cycles='400'
    close_both();assert d.evaluate('String(guest.cycles())')==cycles and d.evaluate('guest.state()')=='discard-required'
    assert d.evaluate("async()=>{try{await guest.checkpoint();return false;}catch{return true;}}")
    rollback();print(label+' actual '+fault+' pending signed synthetic waveform quarantined at '+cycles+' cycles with no further receiver tick; exact baseline checkpoint/LCD restored.',flush=True)
   else:
    group_results=[]
    for group in range(2):
     if group:
      assert d.evaluate('trace.tickReceiver()') is False;prior=d.evaluate('String(guest.cycles())')
      a.locator('#nativeStart').click();assert a.evaluate('sendVote') is True;d.wait_for_function('trace.pending');assert d.evaluate('String(guest.cycles())')==prior
     slices=d.evaluate("()=>{let n=0;while(trace.pending&&!trace.closed&&n<200){if(!trace.tickReceiver())throw Error(trace.reason);n++;}return n;}")
     d.wait_for_function('n=>trace.completed===n',arg=group+1);a.wait_for_function('n=>trace.completed===n',arg=group+1)
     row=d.evaluate('snapshot()');assert row['observed']==32 and row['state']=='idle';group_results.append(dict(edges=row['observed'],slices=slices,cycles=row['cycles']))
     if group==0:
      assert d.evaluate("async()=>{try{await guest.checkpoint();return false;}catch{return true;}}"),'Partial native receiver checkpoint must not be admitted.'
      if fault=='partial-cancel':
       cycles=row['cycles'];a.locator('#cancel').click();close_both();assert d.evaluate('String(guest.cycles())')==cycles and d.evaluate('guest.state()')=='discard-required'
       rollback();print(label+' actual signed Plus Color cancel between groups refused partial native checkpoint; exact baseline restored.',flush=True);break
    if fault!='partial-cancel':
     assert a.evaluate("trace.phase==='observed-only'") and d.evaluate("trace.phase==='observed-only'");assert d.evaluate('trace.tickReceiver()') is False
     if fault=='corrupt':
      witness=d.evaluate('guest.inspectDiagnostic()');assert witness['received']==[0x25,0x3c,0x81,0x6e] and not witness['exact'] and witness['kind']=='terminal',witness
      assert d.evaluate("async()=>{try{await guest.checkpoint();return false;}catch{return true;}}")
      a.locator('#cancel').click();close_both();rollback();print(label+' actual authenticated wrong host waveform decoded corrupted native RAM byte 25, terminal checkpoint refused and baseline exact.',flush=True)
     else:
      assert group_results==[dict(edges=32,slices=126,cycles='50800'),dict(edges=32,slices=121,cycles='99200')],group_results
      witness=d.evaluate('guest.inspect()');assert witness['received']==[0xa5,0x3c,0x81,0x6e] and witness['exact'] and witness['pc']==12585102 and witness['cycles']=='99200',witness
      d.evaluate("""async()=>{window.displaced={token:await guest.checkpoint(),frame:guest.frame(),inspect:await guest.inspect()};}""")
      a.locator('#cancel').click();close_both();rollback(True)
      print(label+' actual signed host synthetic waveform -> native Plus Color GPIO receiver only; 64 native observed edges, exact 4 decoded bytes A5 3C 81 6E, 400→99200 cycles, baseline/displaced checkpoint/LCD exact. No native TX.',flush=True)
 d.evaluate('guest.releaseCheckpoint(baseline.token);guest.free();pc.close()');a.evaluate('pc.close()')
 if cross:other.close()
 b.close();stop.set()
