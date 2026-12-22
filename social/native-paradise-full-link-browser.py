"""Full generated Capybara CPU pair over actual signed local WebRTC.
The D1 exact compiled candidate and generated factory are separate research inputs.
No stock firmware, save, user key, outside peer or transfer unlock."""
import json,os,re,socket,struct,sys,threading,uuid
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1];D1=Path(sys.argv[1]).resolve();CANDIDATE=Path(sys.argv[2]).resolve();room=str(uuid.uuid4());cross=os.getenv('TAMA_TEST_CROSS')=='1';tamper=os.getenv('TAMA_TEST_TAMPER')=='1';cancel=os.getenv('TAMA_TEST_CANCEL','');assert cancel in ('','before-ready','mid-slice');rollback=os.getenv('TAMA_TEST_ROLLBACK')=='1';handoff=os.getenv('TAMA_TEST_HANDOFF')=='1'
# Serve only explicit generated fixture code dependencies and reviewed binary.
files={'/qa/candidate.js':CANDIDATE/'pocketpet_wasm.js','/qa/candidate.wasm':CANDIDATE/'normalized.wasm'}
for n in ['paradise-link-room-full-runtime.mjs','paradise-link-quiet.mjs','native-byte-length.mjs','paradise-full-generated-guest.mjs']:
 files['/qa/'+n]=D1/n
socialFiles={'/social/','/kids/route-guard.js','/companion/vendor/qrcode-generator.mjs','/star-trail/studio/supported.mjs','/manifest.webmanifest'}|{'/social/'+p.name for p in (ROOT/'social').iterdir() if p.is_file() and not p.is_symlink() and p.suffix in ('.mjs','.css','.html','.js') and not p.name.endswith('.test.mjs')}
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/qa/':raw=b'<!doctype html><meta charset=utf-8><title>Generated native CPU link QA</title><h1>SYNTHETIC TEST ONLY</h1><button id=review disabled>Ready generated guest</button><button id=cancel disabled>Cancel generated link</button><button id=undo disabled>Restore generated baseline</button>';mime='text/html'
  elif self.path in files:
   path=files[self.path];raw=path.read_bytes();mime='application/wasm' if path.suffix=='.wasm' else 'text/javascript'
  elif self.path in ('/labs/paradise-browser-link/net-wire.mjs','/labs/native-link-diagnostic/session.mjs','/social/peer-proof.mjs') or handoff and self.path in socialFiles:return super().do_GET()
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
 socialPages=[]
 if handoff:
  for page,name,tag in ((a,'Alice','1234'),(d,'Bob','2345')):
   social=page.context.new_page();socialPages.append(social);social.goto(origin+'/social/');social.locator('#username').fill(name);social.locator('#tag').fill(tag);social.locator('#profile button').click();expect(social.locator('#identity')).to_contain_text(name+'#'+tag);social.locator('#createIdentityKey').click();expect(social.locator('#keyFingerprint')).to_have_text(re.compile('^[A-Za-z0-9_-]{43}$'));social.locator('#exportPinnedCard').click();expect(social.locator('#cardOut')).not_to_be_empty()
  cards=[p.locator('#cardOut').input_value() for p in socialPages]
  for social,card in zip(socialPages,cards[::-1]):
   social.locator('#cardIn').fill(card);social.locator('#review').click();expect(social.locator('#pinReview')).to_be_visible();social.locator('#confirmPin').check();social.locator('#accept').click();expect(social.locator('#friends article')).to_have_count(1);social.locator('#friends input').nth(1).check();social.wait_for_function("async()=>Object.values((await (await import('/social/profile-store.mjs')).localSocial()).friends)[0]?.playdates===true");social.locator('#peerFriend').focus();social.locator('#peerFriend').select_option(index=1);social.locator('#reviewPeer').check();social.locator('summary').filter(has_text='Optional ICE server').click();social.locator('#iceUrl').fill(url);social.locator('#iceEnabled').check()
  sa,sd=socialPages;sa.locator('#makeOffer').click();expect(sa.locator('#signalOut')).not_to_be_empty(timeout=20000);sd.locator('#signalIn').fill(sa.locator('#signalOut').input_value());sd.locator('#answerOffer').click();expect(sd.locator('#signalOut')).not_to_be_empty(timeout=20000);sa.locator('#signalIn').fill(sd.locator('#signalOut').input_value());sa.locator('#finishAnswer').click()
  for social in socialPages:expect(social.locator('#peerStatus')).to_contain_text('pinned key verified',timeout=65000)
 for page,offer in ((a,True),(d,False)):
  page.goto(origin+'/qa/');page.evaluate("""([url,offer])=>{window.pc=new RTCPeerConnection({iceServers:[{urls:url}]});function bind(c){window.dc=c;c.binaryType='arraybuffer';}if(offer)bind(pc.createDataChannel('generated-native-cpu',{ordered:true}));else pc.ondatachannel=e=>bind(e.channel);}""",[url,offer])
 def gather(page,typ,desc=None):
  page.evaluate("""async ([typ,desc])=>{if(desc)await pc.setRemoteDescription(desc);await pc.setLocalDescription(typ==='offer'?await pc.createOffer():await pc.createAnswer());}""",[typ,desc]);page.wait_for_function("pc.iceGatheringState==='complete'",timeout=20000);result=page.evaluate("pc.localDescription.toJSON()");assert 'a=candidate:' in result['sdp'];return result
 offer=gather(a,'offer');answer=gather(d,'answer',offer);a.evaluate("async desc=>pc.setRemoteDescription(desc)",answer)
 for page in (a,d):
  page.wait_for_function("window.dc?.readyState==='open'",timeout=30000);page.evaluate("""async handoff=>{window.proofModule=await import('/social/peer-proof.mjs');if(handoff){const state=await (await import('/social/profile-store.mjs')).localSocial();window.ownId=state.profile.id;window.local=await (await import('/social/identity-key-store.mjs')).loadIdentityKey(ownId);if(!local)throw Error('Missing reviewed test identity');}else{window.local=await proofModule.generateLocalProof();window.ownId=crypto.randomUUID();}}""",handoff)
 ids=[page.evaluate('ownId') for page in (a,d)];proofs=[page.evaluate('local.proof') for page in (a,d)]
 if handoff:
  assert ids==[json.loads(c)['id'] for c in cards] and proofs==[json.loads(c)['proof'] for c in cards]
  for page,sendByte in zip((a,d),(0x31,0xa6)):
   page.evaluate("""async sendByte=>{const {openGeneratedParadiseFullGuest}=await import('/qa/paradise-full-generated-guest.mjs');const [js,wasm]=await Promise.all(['/qa/candidate.js','/qa/candidate.wasm'].map(async u=>new Uint8Array(await(await fetch(u)).arrayBuffer())));window.guest=await openGeneratedParadiseFullGuest({js,wasm,sendByte});window.inviteBaseline=guest.checkpoint();}""",sendByte)
   assert page.evaluate("guest.inspect().cycles==='0'") and page.locator('#review').is_disabled()

  # A declined real social invitation cannot move either already-open native
  # guest or enable diagnostic Ready. Only a distinct accepted request is used.
  sa.locator('#planet').select_option('Land');sa.locator('#sendInvite').click();expect(sd.locator('#incomingText')).to_contain_text('Incoming Land');expect(sd.locator('#declineInvite')).to_be_enabled();sd.locator('#declineInvite').click()
  for social in socialPages:expect(social.locator('#receipt')).to_contain_text('declined')
  assert all(page.evaluate('guest.matchesCheckpoint(inviteBaseline)') and page.locator('#review').is_disabled() for page in (a,d))
  sa.locator('#planet').select_option('Land');sa.locator('#sendInvite').click();expect(sd.locator('#incomingText')).to_contain_text('Incoming Land');sd.locator('#planet').select_option('Sky');expect(sd.locator('#acceptInvite')).to_be_disabled()
  sd.locator('#planet').select_option('Land');expect(sd.locator('#acceptInvite')).to_be_enabled()
  readInvite="""async status=>{const db=await new Promise((res,rej)=>{const r=indexedDB.open('tama-social-inbox-v1');r.onsuccess=()=>res(r.result);r.onerror=rej;});try{return await new Promise((res,rej)=>{const r=db.transaction('invites').objectStore('invites').getAll();r.onsuccess=()=>res(r.result.find(v=>v.status===status&&v.action==='playdate'&&v.edition==='Land')??null);r.onerror=rej;});}finally{db.close();}}"""
  pending=sd.evaluate(readInvite,'pending');assert pending and pending['friendId']==ids[0] and pending['routing']['ownerId']==ids[1] and pending['routing']['friendFingerprint']==proofs[0]['fingerprint'] and pending['routing']['ownerFingerprint']==proofs[1]['fingerprint'],pending
  # Explicit real UI acceptance; the signed generated channel gets the exact
  # request UUID (not an independent random room). No production handoff.
  assert all(page.evaluate('guest.matchesCheckpoint(inviteBaseline)') for page in (a,d))
  sd.locator('#acceptInvite').click()
  for social in socialPages:expect(social.locator('#receipt')).to_contain_text('accepted');expect(social.locator('#receipt')).to_contain_text('no guest transfer')
  sd.wait_for_function('async f=>!!(await eval("("+f+")")("accepted"))',arg=readInvite)
  accepted=sd.evaluate(readInvite,'accepted');assert accepted['id']==pending['id'] and accepted['room']==pending['room'] and accepted['routing']==pending['routing'];room=accepted['id']
  assert all(page.evaluate('guest.matchesCheckpoint(inviteBaseline)') for page in (a,d))
  for social in socialPages:expect(social.locator('#peerStatus')).to_contain_text('pinned key verified');assert social.locator('#reviewPeer').is_checked()
  print('Real signed social UI: matching declared edition accepted, wrong edition blocked, durable incoming request ID and both pinned fingerprints reused for diagnostic channel. A declined invitation did not advance either native guest. No production game handoff.',flush=True)

 for i,page in enumerate((a,d)):
  page.evaluate("""async ([room,peerId,peerProof,role,sendByte])=>{
   const {GeneratedNativeWireSession}=await import('/labs/native-link-diagnostic/session.mjs'),{openGeneratedParadiseFullGuest}=await import('/qa/paradise-full-generated-guest.mjs');
   const [js,wasm]=await Promise.all(['/qa/candidate.js','/qa/candidate.wasm'].map(async u=>new Uint8Array(await(await fetch(u)).arrayBuffer())));
   if(!window.guest)window.guest=await openGeneratedParadiseFullGuest({js,wasm,sendByte});else{if(!guest.matchesCheckpoint(inviteBaseline))throw Error('Generated guest advanced during invite');guest.releaseCheckpoint(inviteBaseline);}window.outbound=[];window.signedSent=[];window.errors=[];window.received=0;
   window.auth=proofModule.createPinnedSession({room,ownId,peerId,role,transport:'direct',local,peerProof,peerPublic:await proofModule.verifiedPublic(peerProof),send:raw=>dc.send(raw),owns:()=>dc.readyState==='open'&&(!window.wire||!wire.closed)});
   let startPromise=null,receiveTail=Promise.resolve(),sendTail=Promise.resolve(),early=[];
   const receive=raw=>{receiveTail=receiveTail.then(async()=>{await startPromise;if(!auth.ready()){await auth.handshake(raw);return;}const decoded=await auth.unwrap(raw);const bytes=Uint8Array.from(atob(decoded),x=>x.charCodeAt(0));received++;wire.receive(bytes.buffer);if(wire.closed)dc.close();}).catch(e=>{errors.push(e.message);wire.close('signed full native frame refused');});};
   dc.onmessage=e=>{if(!startPromise)early.push(e.data);else receive(e.data);};
   dc.onclose=()=>{if(!wire.closed)wire.close('peer disconnected');};
   window.startAuth=()=>{startPromise=auth.start();for(const raw of early)receive(raw);early=[];};
   const send=bytes=>{const copy=bytes.slice();outbound.push(copy);sendTail=sendTail.then(async()=>{const raw=await auth.wrap(btoa(String.fromCharCode(...copy)));signedSent.push({kind:copy[5],raw});dc.send(raw);}).catch(e=>{errors.push(e.message);wire.close('signed native send failed');});};
   window.wire=new GeneratedNativeWireSession({core:guest,send,model:'paradise',role,room,onClose:()=>{if(dc.readyState==='open')dc.close();}});
   window.snapshot=()=>({native:guest.inspect(),wireStatus:[...guest.wire_status()],pending:[...guest.wire_pending()],discard:[...guest.wire_discard_status()].map(String),epoch:[...guest.wire_session_epoch()].map(String),phase:wire.phase,completed:wire.completed,closed:wire.closed,received,errors:[...errors]});
  }""",[room,ids[1-i],proofs[1-i],'offer' if i==0 else 'answer',0x31 if i==0 else 0xa6])
 a.evaluate('startAuth()');d.evaluate('startAuth()');for_page=(a,d)
 for page in for_page:page.wait_for_function('auth.ready()',timeout=10000)
 # Separate explicit readiness; actual guest time must remain frozen.
 baseline=[page.evaluate('snapshot()') for page in for_page]
 if rollback:
  for page in for_page:page.evaluate('window.baselineToken=guest.checkpoint();window.baselineLCD=guest.lcd()')
 assert all(page.evaluate('wire.pulse()') is False for page in for_page)
 a.evaluate('wire.start()');d.wait_for_function('received===1');d.evaluate('wire.start()');a.wait_for_function('received===1')
 for page in for_page:
  page.evaluate("()=>{const b=document.querySelector('#review');b.disabled=false;b.onclick=()=>{window.readyVote=wire.ready();b.disabled=true;};const c=document.querySelector('#cancel');c.disabled=false;c.onclick=()=>wire.close('explicit generated diagnostic cancellation');}")
 a.locator('#review').click();assert a.evaluate('readyVote') is True;d.wait_for_function('received===2');assert all(page.evaluate('wire.pulse()') is False for page in for_page)
 assert [page.evaluate('snapshot().native.cycles') for page in for_page]==[v['native']['cycles'] for v in baseline]
 def cancel_and_check(stage):
  before=[page.evaluate('snapshot()') for page in for_page]
  d.locator('#cancel').click()
  for page in for_page:
   page.wait_for_function('wire.closed');assert page.evaluate('wire.pulse()') is False
  after=[page.evaluate('snapshot()') for page in for_page]
  for old,new in zip(before,after):
   assert new['native']['cycles']==old['native']['cycles'] and new['native']['receivedByte']==old['native']['receivedByte'],(old,new)
   assert new['pending']==[0,0,0,0],(old,new)
   assert [int(x) for x in new['epoch'][:2]]==[int(x)+(1 if old['phase']=='both-ready' else 0) for x in old['epoch'][:2]],(old,new)
  assert all(x['closed'] for x in after)
  # Recreate independently in both actual browser contexts: a canceled logical
  # session cannot carry its UART byte, CPU time, or readiness into a fresh guest.
  for page,base,sendByte in zip(for_page,baseline,[0x31,0xa6]):
   fresh=page.evaluate("""async sendByte=>{guest.free();const {openGeneratedParadiseFullGuest}=await import('/qa/paradise-full-generated-guest.mjs');const [js,wasm]=await Promise.all(['/qa/candidate.js','/qa/candidate.wasm'].map(async u=>new Uint8Array(await(await fetch(u)).arrayBuffer())));window.guest=await openGeneratedParadiseFullGuest({js,wasm,sendByte});return snapshot();}""",sendByte)
   assert fresh['native']==base['native'] and fresh['pending']==base['pending'] and fresh['wireStatus']==base['wireStatus'],(fresh,base)
   assert page.evaluate('wire.pulse()') is False
   page.evaluate('guest.free();pc.close()')
  print(('Chromium ↔ Linux WebKit' if cross else LABEL)+' generated native cancellation '+stage+', both guest cycles frozen, queues cleared, independently recreated baseline native state; NOT stock rollback proof.',flush=True)
 if cancel=='before-ready':
  cancel_and_check(cancel);b.close();stop.set()
  if cross:other.close()
  sys.exit(0)
 d.locator('#review').click();assert d.evaluate('readyVote') is True
 for page in for_page:page.wait_for_function("wire.phase==='both-ready'")
 # Single native frame per turn; no wall-time catch-up while waiting.
 rounds=0;received_base=[page.evaluate('received') for page in for_page];attached=[page.evaluate('snapshot()') for page in for_page];assert all(x['pending']==[0,0,0,0] for x in attached),attached
 if cancel=='mid-slice':
  before= d.evaluate('snapshot().native.cycles')
  assert a.evaluate('wire.pulse()') is True;d.wait_for_function('n=>received===n',arg=received_base[1]+1)
  assert d.evaluate('snapshot().native.cycles')==before and a.evaluate('wire.pulse()') is False
  cancel_and_check(cancel);b.close();stop.set()
  if cross:other.close()
  sys.exit(0)
 for i in range(20):
  before=[page.evaluate('snapshot().native.cycles') for page in for_page];assert a.evaluate('wire.pulse()') is True;d.wait_for_function('n=>received===n',arg=received_base[1]+i+1);assert d.evaluate('snapshot().native.cycles')==before[1];after_a=a.evaluate('snapshot().native.cycles');assert a.evaluate('wire.pulse()') is False and a.evaluate('snapshot().native.cycles')==after_a;assert d.evaluate('wire.pulse()') is True
  for page in for_page:page.wait_for_function('n=>wire.completed===n',arg=i+1)
  rounds=i+1;rows=[page.evaluate('snapshot().native') for page in for_page]
  if rows[0].get('receivedByte')==0xa6 and rows[1].get('receivedByte')==0x31:break
 assert rounds==2 and rows[0].get('receivedByte')==0xa6 and rows[1].get('receivedByte')==0x31 and rows[0]['cycles']==rows[1]['cycles']=='192002',rows
 quiet=[page.evaluate('snapshot()') for page in for_page]
 for before,after in zip(attached,quiet):
  assert after['pending']==[0,0,0,0] and after['wireStatus'][4]==before['wireStatus'][4]+1 and after['wireStatus'][5:]==before['wireStatus'][5:] and after['discard']==before['discard'] and after['epoch'][:2]==before['epoch'][:2],(before,after)
 # An old signed frame must not advance either native CPU after close.
 final=[page.evaluate('snapshot().native.cycles') for page in for_page]
 if tamper:a.evaluate("()=>{const envelope=JSON.parse(signedSent.find(x=>x.kind===3).raw);envelope[2]=(envelope[2][0]==='A'?'B':'A')+envelope[2].slice(1);dc.send(JSON.stringify(envelope));}")
 else:a.evaluate('dc.send(signedSent.find(x=>x.kind===3).raw)')
 for page in for_page:page.wait_for_function('wire.closed');assert page.evaluate('wire.pulse()') is False
 assert [page.evaluate('snapshot().native.cycles') for page in for_page]==final
 if rollback:
  for page,base,peerByte in zip(for_page,baseline,[0xa6,0x31]):
   page.evaluate("""()=>{const btn=document.querySelector('#undo');btn.disabled=false;btn.onclick=()=>{btn.disabled=true;const original=guest,advancedToken=original.checkpoint(),advancedLCD=original.lcd(),advanced=original.inspect();original.free();window.guest=original.rebuild(baselineToken);const exactBaseline=guest.matchesCheckpoint(baselineToken)&&guest.lcd().every((x,i)=>x===baselineLCD[i]),restored=guest.inspect();const redo=guest.rebuild(advancedToken);const exactDisplaced=redo.matchesCheckpoint(advancedToken)&&redo.lcd().every((x,i)=>x===advancedLCD[i]),displaced=redo.inspect();redo.free();guest.releaseCheckpoint(advancedToken);guest.releaseCheckpoint(baselineToken);window.rollbackVerdict={exactBaseline,exactDisplaced,restored,displaced,advanced,closed:wire.closed,pulse:wire.pulse()};};}""");page.locator('#undo').click();verdict=page.evaluate('rollbackVerdict')
   assert verdict['exactBaseline'] and verdict['exactDisplaced'] and verdict['restored']==base['native'] and verdict['closed'] and not verdict['pulse'],verdict
   assert verdict['displaced']['cycles']=='192002' and verdict['displaced']['receivedByte']==peerByte,verdict
  print('Both actual native guests rebuilt from exact baseline; displaced native checkpoint separately rebuilt with exact LCD and opposite byte; generated only, no cold-browser persistence claim.',flush=True)
 print(('Chromium ↔ Linux WebKit' if cross else LABEL)+' full generated native Paradise CPU UART signed local WebRTC '+str(rounds)+' rounds, exact opposite native byte readback, equal 192002 CPU cycles, no tick at reviewed peer wait, '+('tamper' if tamper else 'replay')+' closed both, no stock/guest gameplay proof.',flush=True)
 for page in for_page:page.evaluate('guest.free();pc.close()')
 if cross:other.close()
 b.close();stop.set()
