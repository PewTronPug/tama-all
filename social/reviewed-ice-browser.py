"""Actual browser RTCPeerConnection with opt-in loopback-only STUN. No public network or real friend."""
import json,os,re,socket,struct,threading,time
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
pinned=os.getenv('TAMA_TEST_PINNED')=='1';crossedInvites=os.getenv('TAMA_TEST_CROSSED_INVITES')=='1';crossedPassed=False
compose=os.getenv('TAMA_TEST_POSTLOAD_COMPOSE')=='1';deadline=os.getenv('TAMA_TEST_INVITE_DEADLINE')=='1';inboxDeadline=os.getenv('TAMA_TEST_INBOX_DEADLINE')=='1';assert sum((compose,deadline,inboxDeadline,crossedInvites))<=1 and (not (compose or deadline or inboxDeadline or crossedInvites) or pinned)
composed=False;deadlinePassed=False;withdrawPassed=False;inboxDeadlinePassed=False
withdraw=os.getenv('TAMA_TEST_WITHDRAW_REVIEW')=='1';lateStats=os.getenv('TAMA_TEST_ICE_LATE_STATS')=='1'
cross=os.getenv('TAMA_TEST_CROSS')=='1'
label='Chromium ↔ Linux WebKit (cloud desktop)' if cross else LABEL
COMPOSITION_PROBE="""window.composeSeed=async()=>{const hash='a'.repeat(64),which='paradise',id=which+':'+hash,name='Generated Paradise only',rom={id,hash,model:which,name,rom:Uint8Array.of(1,2,3),bytes:3,added:123};const storageRevision='11111111-1111-4111-8111-111111111111';await put('roms',rom);await put('saves',{id,model:which,romHash:hash,romName:name,storageRevision,capturedAt:123,updated:456,state:Uint8Array.of(37,81,66).buffer,meta:{points:23,character:'Sentinel'}});setOfflineRtcPaused(which,id,true);const j=await openParadiseJournal(id);try{await j.stage(storageRevision,789,Uint8Array.of(220,13));}finally{j.close();}const liveMarker=Object.freeze({setActive(){},input(){},save(){throw Error('Generated route probe must never call native save');}});model=which;activeRom=rom;core=liveMarker;running=true;launchPending=false;protectCheckpoint=false;show('workspace');updateStatus('EMULATOR RUNNING',true);renderRtcInfo();window.composeSnapshot=async()=>{const row=await getSave(rom), journal=await openParadiseJournal(id);try{const stage=await journal.read(storageRevision);return {sameCore:core===liveMarker,sameRom:activeRom===rom,running,model,paused:isOfflineRtcPaused(which,id),liveChecked:$('#rtcPause').checked,revision:row?.storageRevision,at:row?.capturedAt,updated:row?.updated,meta:row?.meta,bytes:[...new Uint8Array(row?.state??0)],journalAt:stage?.at,journalBytes:[...(stage?.state??[])]};}finally{journal.close();}};};"""
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as stun,ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 stun.bind(('127.0.0.1',0));stun.settimeout(.2);stop=threading.Event();requests=[]
 def respond():
  while not stop.is_set():
   try:msg,addr=stun.recvfrom(2048)
   except socket.timeout:continue
   except OSError:return
   if len(msg)<20 or msg[:2]!=b'\x00\x01' or msg[4:8]!=b'\x21\x12\xa4\x42':continue
   requests.append(addr)
   port=addr[1]^0x2112;ip=int.from_bytes(socket.inet_aton(addr[0]),'big')^0x2112a442
   attr=struct.pack('!HHBBHI',0x20,8,0,1,port,ip)
   stun.sendto(struct.pack('!HHI',0x0101,len(attr),0x2112a442)+msg[8:20]+attr,addr)
 thread=threading.Thread(target=respond,daemon=True);thread.start()
 threading.Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p,args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns','--allow-loopback-in-peer-connection'])
 other=p.webkit.launch(headless=True) if cross else b
 c1=b.new_context(service_workers='block');c2=other.new_context(service_workers='block');a=c1.new_page();d=c2.new_page()
 if deadline or inboxDeadline:
  for c in (c1,c2):c.add_init_script("""window.clockAdvance=0;const realNow=Date.now;Date.now=()=>realNow()+clockAdvance;const realTimer=window.setTimeout;window.setTimeout=(fn,n,...args)=>n>=59000?0:realTimer(fn,n,...args);""")
 # Observe real native constructor; do not replace its behavior.
 for page in (c1,c2):
  page.add_init_script("""window.iceConfigs=[];window.icePeers=[];const Native=RTCPeerConnection;window.RTCPeerConnection=new Proxy(Native,{construct(target,args){iceConfigs.push(structuredClone(args[0]));const pc=Reflect.construct(target,args);icePeers.push(pc);return pc;}});""")
  if lateStats:
   page.add_init_script("""window.delayedStatsCalls=0;const realStats=RTCPeerConnection.prototype.getStats;RTCPeerConnection.prototype.getStats=function(...args){if(++window.delayedStatsCalls<=4)return Promise.resolve(new Map());return realStats.apply(this,args);};""")

 def profile(page,name,tag):
  page.goto(origin+'/social/');page.locator('#username').fill(name);page.locator('#tag').fill(tag);page.locator('#profile button').click();expect(page.locator('#identity')).to_contain_text(name+'#'+tag)
  if pinned:
   page.locator('#createIdentityKey').click();expect(page.locator('#keyFingerprint')).to_have_text(re.compile('^[A-Za-z0-9_-]{43}$'));page.locator('#exportPinnedCard').click()
  else:page.locator('#exportCard').click()
  expect(page.locator('#cardOut')).not_to_be_empty();return page.locator('#cardOut').input_value()
 ca=profile(a,'Alice','1234');cd=profile(d,'Bob','2345')
 if compose:
  def open_from_root(context):
   context.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
   root=context.new_page();root.route('**/app.js?*',lambda r:r.fulfill(content_type='text/javascript',body=(ROOT/'app.js').read_text()+COMPOSITION_PROBE));root.goto(origin+'/');expect(root.locator('#friendsPlaydate')).to_be_hidden();root.evaluate('window.composeSeed()');expect(root.locator('#friendsPlaydate')).to_be_visible();baseline=root.evaluate('composeSnapshot()');assert baseline['sameCore'] and baseline['sameRom'] and baseline['running'] and baseline['paused'] and baseline['liveChecked'] and baseline['bytes']==[37,81,66] and baseline['journalBytes']==[220,13],baseline
   with root.expect_popup() as pending:root.locator('#friendsPlaydate').click()
   popup=pending.value;popup.wait_for_url('**/social/?playdate=1&model=paradise');expect(popup.locator('#loadedEdition')).to_contain_text('cannot verify the loaded edition');expect(popup.locator('#planet')).to_have_value('');expect(popup.locator('#sendInvite')).to_be_disabled();return root,popup,baseline
  a.close();d.close();r1,a,before1=open_from_root(c1);r2,d,before2=open_from_root(c2)
 url='stun:127.0.0.1:'+str(stun.getsockname()[1])
 for page,card in ((a,cd),(d,ca)):
  page.locator('#cardIn').fill(card);page.locator('#review').click()
  if pinned:expect(page.locator('#pinReview')).to_be_visible();page.locator('#confirmPin').check()
  page.locator('#accept').click();expect(page.locator('#friends article')).to_have_count(1)
  page.locator('#friends input').nth(1).check();page.wait_for_function("async()=>Object.values((await (await import('/social/profile-store.mjs')).localSocial()).friends)[0]?.playdates===true")
  page.locator('#peerFriend').focus();page.locator('#peerFriend').select_option(index=1);page.locator('#reviewPeer').check()
  page.locator('summary').filter(has_text='Optional ICE server').click();page.locator('#iceUrl').fill(url)
 assert a.evaluate('iceConfigs.length')==0 and d.evaluate('iceConfigs.length')==0 and len(requests)==0
 # With a typed endpoint but no consent, native default remains empty.
 a.locator('#makeOffer').click();a.wait_for_function('iceConfigs.length===1')
 assert a.evaluate('iceConfigs[0].iceServers')==[] and len(requests)==0
 def wait_signal(page):
  page.wait_for_function("()=>document.querySelector('#signalOut').value || /No local ICE candidates|ICE gathering timed out/.test(document.querySelector('#peerStatus').textContent)",timeout=20000)
  return page.locator('#signalOut').input_value()
 wait_signal(a);a.locator('#closePeer').click()
 # Editing an operator URL must clear the previous operator's masked secret.
 # Missing credentials fail before native constructor: these .invalid names
 # are never contacted.
 a.locator('#iceEnabled').check();a.locator('#iceUrl').fill('turn:old.invalid:3478')
 a.locator('#iceUsername').fill('generated-test-user');a.locator('#iceCredential').fill('generated-test-secret');a.locator('#iceEnabled').uncheck()
 expect(a.locator('#iceUsername')).to_have_value('');expect(a.locator('#iceCredential')).to_have_value('')
 a.locator('#iceEnabled').check();a.locator('#iceUsername').fill('generated-test-user');a.locator('#iceCredential').fill('generated-test-secret');a.locator('#reviewPeer').uncheck()
 expect(a.locator('#iceUsername')).to_have_value('');expect(a.locator('#iceCredential')).to_have_value('');assert a.evaluate('iceConfigs.length')==1
 a.locator('#reviewPeer').check();a.locator('#iceEnabled').check()
 a.locator('#iceUsername').fill('generated-test-user');a.locator('#iceCredential').fill('generated-test-secret')
 a.locator('#iceUrl').fill('turn:new.invalid:3478')
 expect(a.locator('#iceUsername')).to_have_value('');expect(a.locator('#iceCredential')).to_have_value('')
 a.locator('#reviewPeer').check();a.locator('#makeOffer').click();expect(a.locator('#peerStatus')).to_contain_text('TURN needs')
 assert a.evaluate('iceConfigs.length')==1
 a.locator('#closePeer').click();a.locator('#iceUrl').fill(url)
 for page in (a,d):
  page.locator('#peerFriend').focus();page.locator('#peerFriend').select_option(index=1);page.locator('#reviewPeer').check()
  page.locator('#iceEnabled').check()
 a.locator('#makeOffer').click();a.wait_for_function('iceConfigs.length===2')
 assert a.evaluate('iceConfigs[1].iceServers')==[{'urls':url}]
 offer=wait_signal(a)
 print(label+': actual optional ICE constructor with no default route and explicit loopback endpoint; local STUN requests='+str(len(requests))+'; '+('offer candidate gathered' if offer else 'ICE blocked safely: '+a.locator('#peerStatus').inner_text())+'. No public network or guest transfer.',flush=True)
 if offer:
  d.locator('#signalIn').fill(offer);d.locator('#answerOffer').click();d.wait_for_function('iceConfigs.length===1');assert d.evaluate('iceConfigs[0].iceServers')==[{'urls':url}]
  answer=wait_signal(d)
  if answer:
   a.locator('#signalIn').fill(answer);a.locator('#finishAnswer').click()
   for page in (a,d):page.wait_for_function("()=>/Reachable|timed out|no usable route|unreachable|disconnected|Link refused|Invalid pinned|Data channel error/.test(document.querySelector('#peerStatus').textContent)",timeout=65000)
   ready=all('Reachable' in page.locator('#peerStatus').inner_text() for page in (a,d))
   if ready:
    for page in (a,d):
     expect(page.locator('#peerStatus')).to_contain_text('configured ICE');expect(page.locator('#friends')).to_contain_text('WebRTC reachable')
     if pinned:expect(page.locator('#peerStatus')).to_contain_text('pinned key verified')
     if lateStats:
      expect(page.locator('#peerStatus')).to_contain_text('observed direct ICE pair',timeout=12000);assert page.evaluate('delayedStatsCalls')>4
     types=page.evaluate("""async()=>{const s=await icePeers.at(-1).getStats(),t=[...s.values()].find(x=>x.type==='transport'&&x.selectedCandidatePairId);const pair=t?s.get(t.selectedCandidatePairId):[...s.values()].find(x=>x.type==='candidate-pair'&&x.state==='succeeded'&&x.nominated);return pair?[s.get(pair.localCandidateId)?.candidateType,s.get(pair.remoteCandidateId)?.candidateType]:null;}""")
     if types:
      assert 'relay' not in types,types;expect(page.locator('#peerStatus')).to_contain_text('observed direct ICE pair');expect(page.locator('#friends')).to_contain_text('observed direct')
     print('Selected candidate types (no addresses):',types,flush=True)
    if lateStats:print('Actual selected ICE pair classified after four deliberately empty statistics reports; transport itself unchanged.',flush=True)
    if inboxDeadline:
     a.locator('#planet').select_option('Land');a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Land');d.locator('#declineInvite').click();expect(a.locator('#receipt')).to_contain_text('declined')
     blocker=c2.new_page();blocker.goto(origin+'/social/')
     blocker.evaluate("""async()=>{const db=await new Promise((res,rej)=>{const r=indexedDB.open('tama-social-inbox-v1',1);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});window.releaseInbox=false;const tx=db.transaction('invites','readwrite'),s=tx.objectStore('invites');window.inboxHeld=false;tx.oncomplete=()=>{db.close();window.inboxReleased=true;};const spin=()=>{const r=s.get('hold');r.onsuccess=()=>{window.inboxHeld=true;if(!window.releaseInbox)spin();};};spin();}""")
     blocker.wait_for_function('window.inboxHeld')
     a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Land');assert not d.locator('#acceptInvite').is_enabled()
     d.evaluate('clockAdvance=120001');blocker.evaluate('window.releaseInbox=true');blocker.wait_for_function('window.inboxReleased')
     assert d.evaluate("""async()=>{const db=await new Promise((res,rej)=>{const r=indexedDB.open('tama-social-inbox-v1',1);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});try{return await new Promise((res,rej)=>{const r=db.transaction('invites').objectStore('invites').getAll();r.onsuccess=()=>res(r.result.every(row=>row.status!=='pending'));r.onerror=()=>rej(r.error);});}finally{db.close();}}""")
     assert not d.locator('#acceptInvite').is_enabled();d.locator('#closePeer').click();expect(d.locator('#incomingPanel')).to_be_hidden()
     inboxDeadlinePassed=True;print('Actual signed local cross-engine invite held in real receiver IndexedDB transaction; elapsed original deadline prevents pending row or Accept, cleanup passes. Generated clock, not stock.',flush=True)
    elif deadline:
     a.locator('#planet').select_option('Land');a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Land');a.evaluate('clockAdvance=120001');d.locator('#planet').select_option('Land');d.locator('#acceptInvite').click()
     for page in (a,d):expect(page.locator('#receipt')).to_contain_text('timed-out');expect(page.locator('#receipt')).to_contain_text('no guest transfer')
     deadlinePassed=True;print('Actual signed peer: requester wall deadline elapsed with timer held, late receiver Accept settles timed-out on both sheets. Generated clock/timer, no stock game.',flush=True)
    elif compose:
     a.locator('#planet').select_option('Neon Planets');a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Neon Planets');d.locator('#planet').select_option('Land');expect(d.locator('#acceptInvite')).to_be_disabled();expect(a.locator('#receipt')).not_to_contain_text('accepted');assert r1.evaluate('composeSnapshot()')==before1 and r2.evaluate('composeSnapshot()')==before2
     d.locator('#planet').select_option('Neon Planets');expect(d.locator('#acceptInvite')).to_be_enabled();d.locator('#acceptInvite').click()
     for page in (a,d):expect(page.locator('#receipt')).to_contain_text('accepted');expect(page.locator('#receipt')).to_contain_text('no guest transfer')
     assert r1.evaluate('composeSnapshot()')==before1 and r2.evaluate('composeSnapshot()')==before2
     expect(a.locator('#sendInvite')).to_be_enabled();a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Neon Planets');d.locator('#declineInvite').click()
     for page in (a,d):expect(page.locator('#receipt')).to_contain_text('declined');expect(page.locator('#receipt')).to_contain_text('no guest transfer')
     assert r1.evaluate('composeSnapshot()')==before1 and r2.evaluate('composeSnapshot()')==before2;composed=True
     print('Actual generated-loaded root DOM to popup to signed invite; mismatched planet refused, matching invite accepted, second invite declined; exact generated saves/journal/RTC and root live marker unchanged. No stock boot or guest transfer.',flush=True)
    elif crossedInvites:
     # Delay only the already-signed outgoing test frames; restore the real
     # RTCDataChannel.send method before delivery. No transport mock.
     for page in (a,d):page.evaluate("""()=>{const original=RTCDataChannel.prototype.send;window.heldFrames=[];RTCDataChannel.prototype.send=function(raw){heldFrames.push([this,raw]);};window.flushHeld=()=>{RTCDataChannel.prototype.send=original;for(const [dc,raw] of heldFrames)original.call(dc,raw);heldFrames=[];};}""")
     a.locator('#planet').select_option('Land');d.locator('#planet').select_option('Sky');a.locator('#sendInvite').click();d.locator('#sendInvite').click()
     for page in (a,d):page.wait_for_function('heldFrames.length===1');expect(page.locator('#incomingPanel')).to_be_visible()
     winner,loser,planet=(a,d,'Land') if json.loads(ca)['id']<json.loads(cd)['id'] else (d,a,'Sky')
     # Restore both live transports before any response can be generated.
     loser.evaluate('flushHeld()');winner.evaluate('flushHeld()')
     expect(winner.locator('#receipt')).to_contain_text('canceled');expect(loser.locator('#receipt')).to_contain_text('canceled');expect(winner.locator('#incomingPanel')).to_be_visible();expect(winner.locator('#cancelInvite')).to_be_enabled();expect(winner.locator('#sendInvite')).to_be_disabled()
     expect(loser.locator('#incomingText')).to_contain_text('Incoming '+planet);loser.locator('#planet').select_option(planet);expect(loser.locator('#acceptInvite')).to_be_enabled();loser.locator('#acceptInvite').click()
     for page in (a,d):expect(page.locator('#receipt')).to_contain_text('accepted');expect(page.locator('#receipt')).to_contain_text('no guest transfer');expect(page.locator('#peerStatus')).to_contain_text('Reachable')
     crossedPassed=True;print('Actual cross-engine signed RTCDataChannel: crossed requests resolve one, survivor stays visible, explicit accept passes.',flush=True)
    else:
     a.locator('#planet').select_option('Land');a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Land');d.locator('#planet').select_option('Land');d.locator('#acceptInvite').click();expect(a.locator('#receipt')).to_contain_text('accepted');expect(a.locator('#receipt')).to_contain_text('no guest transfer')
    print(label+': actual two browser contexts established '+('signed pinned' if pinned else 'reviewed legacy')+' WebRTC, '+('late invite refused' if deadline else 'held inbox deadline refused' if inboxDeadline else 'exchanged/accepted invite')+' over DataChannel using local reviewed STUN. Not Internet NAT, stock or physical phone.',flush=True)
    if withdraw:
     for page in (a,d):
      assert page.locator('#signalOut').input_value() and page.locator('#signalIn').input_value()
     a.locator('#reviewPeer').uncheck()
     expect(a.locator('#peerStatus')).to_contain_text('Review withdrawn')
     expect(d.locator('#peerStatus')).to_contain_text('disconnected',timeout=20000)
     for page in (a,d):
      assert page.locator('#signalOut').input_value()=='' and page.locator('#signalIn').input_value()=='', 'Closed session retained signaling data'
      assert not page.locator('#sendInvite').is_enabled()
     before=a.evaluate('iceConfigs.length');a.locator('#makeOffer').click();assert a.evaluate('iceConfigs.length')==before
     withdrawPassed=True;print('Review withdrawal and peer close erased both parties’ SDP, no new connection without review.',flush=True)

   else:
    for page in (a,d):assert not page.locator('#sendInvite').is_enabled()
    print(label+': candidate negotiation reached no usable peer route; no transfer. '+a.locator('#peerStatus').inner_text(),flush=True)
    if pinned and any('refused' in page.locator('#peerStatus').inner_text().lower() or 'pinned' in page.locator('#peerStatus').inner_text().lower() for page in (a,d)):raise AssertionError('Pinned path rejected after ICE negotiation')
  else:print(label+': second browser did not gather a candidate; no connection.',flush=True)
 assert not withdraw or withdrawPassed, 'Review withdrawal requires an established real channel'
 assert not compose or composed, 'Composition requires real signed channel and acceptance'
 assert not inboxDeadline or inboxDeadlinePassed, 'Inbox deadline requires a real signed channel and held DB transaction'
 assert not deadline or deadlinePassed, 'Deadline requires real signed channel and authoritative timeout'
 assert not crossedInvites or crossedPassed, 'Crossed offers require actual live signed channel and explicit settlement'
 a.locator('#closePeer').click();assert not a.locator('#iceEnabled').is_checked()
 a.reload();expect(a.locator('#iceUrl')).to_have_value('');assert not a.locator('#iceEnabled').is_checked()
 if cross:other.close()
 b.close();stop.set();thread.join(1)
