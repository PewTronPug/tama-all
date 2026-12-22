"""Two actual Chromium browser contexts, generated friend identities, manual WebRTC signaling.
No real person contacted, no external STUN/TURN, no guest transfers."""
import os, subprocess, sys, atexit
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
rel=os.getenv('TAMA_TEST_RELAY')=='1'
if rel:
 relay_server=subprocess.Popen([sys.executable,'-B',str(ROOT/'labs/social-local-relay/server.py')],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
 atexit.register(relay_server.terminate)
 assert 'desktop test only' in relay_server.stdout.readline()
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p,args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns','--allow-loopback-in-peer-connection'])
 c1=b.new_context();c2=b.new_context();a=c1.new_page();d=c2.new_page()
 def setup(page,name,tag):
  page.goto(origin+'/social/');page.locator('#username').fill(name);page.locator('#tag').fill(tag);page.locator('#profile button').click();expect(page.locator('#identity')).to_contain_text(name+'#'+tag);page.locator('#exportCard').click();return page.locator('#cardOut').input_value()
 # Test-only single read delay to deterministically interleave a real peer
 # cancel/replacement with an already-clicked acceptance. No source changes
 # outside this intercepted module or actual guest access.
 source=(ROOT/'social/profile-store.mjs').read_text()
 marker='const check=()=>{'
 assert marker in source
 source=source.replace(marker,"if(globalThis.__delayOneSocialRead&&op===undefined){globalThis.__delayOneSocialRead=false;await new Promise(r=>globalThis.__releaseSocialRead=r);}"+marker,1)
 d.route('**/social/profile-store.mjs',lambda r:r.fulfill(content_type='text/javascript',body=source))
 card_a=setup(a,'Alice','1234');card_b=setup(d,'Bob','2345')
 def approve(page,card):
  page.locator('#cardIn').fill(card);page.locator('#review').click();page.locator('#accept').click();expect(page.locator('#friends article')).to_have_count(1);page.locator('#friends input').nth(1).check()
  page.wait_for_function("async()=>Object.values((await (await import('/social/profile-store.mjs')).localSocial()).friends)[0]?.playdates===true")
  page.locator('#peerFriend').focus();expect(page.locator('#peerFriend option')).to_have_count(2);page.locator('#peerFriend').select_option(index=1);page.locator('#reviewPeer').check()
 approve(a,card_b);approve(d,card_a)
 relay=os.getenv('TAMA_TEST_RELAY')=='1'
 if relay:
  a.locator('#makeRelay').click();expect(a.locator('#relayCode')).not_to_be_empty(timeout=10000)
  d.locator('#relayIn').fill(a.locator('#relayCode').inner_text());d.locator('#joinRelay').click()
 else:
  a.locator('#makeOffer').click()
  a.wait_for_function("()=>document.querySelector('#signalOut').value || /No local ICE candidates|ICE gathering timed out/.test(document.querySelector('#peerStatus').textContent)",timeout=20000)
  if not a.locator('#signalOut').input_value():
   assert not a.locator('#sendInvite').is_enabled();print('DIRECT WEBRTC BLOCKED safely:',a.locator('#peerStatus').inner_text());b.close();raise SystemExit(0)
  d.locator('#signalIn').fill(a.locator('#signalOut').input_value());d.locator('#answerOffer').click()
  d.wait_for_function("()=>document.querySelector('#signalOut').value || /No local ICE candidates|ICE gathering timed out/.test(document.querySelector('#peerStatus').textContent)",timeout=20000)
  if not d.locator('#signalOut').input_value():
   assert not d.locator('#sendInvite').is_enabled();expect(d.locator('#friends')).to_contain_text('cached offline card');print('DIRECT WEBRTC BLOCKED safely:',d.locator('#peerStatus').inner_text());b.close();raise SystemExit(0)
  a.locator('#signalIn').fill(d.locator('#signalOut').input_value());a.locator('#finishAnswer').click()
 for page in (a,d):
  expect(page.locator('#peerStatus')).to_contain_text('Reachable',timeout=65000)
  expect(page.locator('#friends')).to_contain_text('Local relay reachable' if relay else 'P2P reachable');expect(page.locator('#friends')).to_contain_text('Last observed connection')
 a.locator('#planet').select_option('Land');a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Land')
 d.locator('#declineInvite').click();expect(a.locator('#receipt')).to_contain_text('declined')
 a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Land')
 d.locator('#planet').select_option('Water');d.locator('#counterInvite').click();expect(a.locator('#incomingText')).to_contain_text('Incoming Water')
 assert not a.locator('#acceptInvite').is_enabled();a.locator('#planet').select_option('Water');a.locator('#acceptInvite').click();expect(d.locator('#receipt')).to_contain_text('accepted');expect(a.locator('#receipt')).to_contain_text('no guest transfer')
 # Explicit consent for A must not accept replacement B on identical planet.
 a.locator('#planet').select_option('Land');a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Land')
 d.locator('#planet').select_option('Land');expect(d.locator('#acceptInvite')).to_be_enabled()
 d.evaluate('window.__delayOneSocialRead=true');d.locator('#acceptInvite').click();d.wait_for_function('typeof window.__releaseSocialRead==="function"')
 a.locator('#cancelInvite').click();expect(d.locator('#incomingPanel')).to_be_hidden()
 a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Land');expect(d.locator('#acceptInvite')).to_be_enabled()
 d.evaluate('window.__releaseSocialRead()');expect(d.locator('#peerStatus')).to_contain_text('Invitation changed')
 expect(d.locator('#incomingPanel')).to_be_visible();assert 'Outgoing Land' in a.locator('#incomingText').inner_text()
 d.locator('#declineInvite').click();expect(a.locator('#receipt')).to_contain_text('declined')
 # Gift-request is real metadata transport, separately permissioned and
 # refuses until gift permission is explicitly enabled; no item/save mutator.
 a.locator('#requestKind').select_option('gift-request');a.locator('#giftItem').select_option('royal-cape');a.locator('#sendInvite').click();expect(a.locator('#peerStatus')).to_contain_text('permission')
 expect(d.locator('#incomingPanel')).to_be_hidden()
 for page in (a,d):
  page.locator('#friends input').nth(2).check()
  page.wait_for_function("async()=>Object.values((await (await import('/social/profile-store.mjs')).localSocial()).friends)[0]?.gifts===true")
 a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('gift request: Royal Cape');expect(d.locator('#acceptInvite')).to_be_enabled();assert not d.locator('#counterInvite').is_enabled()
 d.locator('#acceptInvite').click();expect(a.locator('#receipt')).to_contain_text('Gift request accepted');expect(a.locator('#receipt')).to_contain_text('no guest transfer')
 a.locator('#requestKind').select_option('playdate')
 # Hold the real inbox transaction in another tab; staged invites cannot be
 # accepted or resurrected if the connection ends before durable insertion.
 blocker=c2.new_page();blocker.goto(origin+'/social/')
 blocker.evaluate("""async()=>{const db=await new Promise((res,rej)=>{const r=indexedDB.open('tama-social-inbox-v1',1);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});window.releaseInbox=false;const tx=db.transaction('invites','readwrite'),s=tx.objectStore('invites');window.inboxHeld=false;tx.oncomplete=()=>{db.close();window.inboxReleased=true;};const spin=()=>{const r=s.get('hold');r.onsuccess=()=>{window.inboxHeld=true;if(!window.releaseInbox)spin();};};spin();}""")
 blocker.wait_for_function('window.inboxHeld')
 a.locator('#planet').select_option('Land');a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Land')
 d.locator('#planet').select_option('Land')
 assert not d.locator('#acceptInvite').is_enabled();assert not d.locator('#declineInvite').is_enabled();assert not d.locator('#counterInvite').is_enabled()
 d.locator('#closePeer').click();expect(d.locator('#peerStatus')).to_contain_text('Disconnected')
 blocker.evaluate('window.releaseInbox=true');blocker.wait_for_function('window.inboxReleased')
 expect(d.locator('#incomingPanel')).to_be_hidden();assert not d.locator('#sendInvite').is_enabled();expect(d.locator('#friends')).to_contain_text('cached offline card')
 assert d.evaluate("""async()=>{const db=await new Promise((res,rej)=>{const r=indexedDB.open('tama-social-inbox-v1',1);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});try{return await new Promise((res,rej)=>{const r=db.transaction('invites').objectStore('invites').getAll();r.onsuccess=()=>res(r.result.every(row=>row.status!=='pending'));r.onerror=()=>rej(r.error);});}finally{db.close();}}""")
 if relay:
  # The original tabs remain open. Re-establish a reviewed link, revoke the
  # receiver's permission from its separate same-origin tab, and require the
  # active connection to close without waiting for another user action.
  a.locator('#closePeer').click()
  a.locator('#peerFriend').focus();a.locator('#peerFriend').select_option(index=1);a.locator('#reviewPeer').check()
  d.locator('#peerFriend').focus();d.locator('#peerFriend').select_option(index=1);d.locator('#reviewPeer').check()
  a.locator('#makeRelay').click();expect(a.locator('#relayCode')).not_to_be_empty(timeout=10000)
  d.locator('#relayIn').fill(a.locator('#relayCode').inner_text());d.locator('#joinRelay').click()
  for page in (a,d):expect(page.locator('#peerStatus')).to_contain_text('Reachable',timeout=65000)
  a.locator('#planet').select_option('Land');a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Land')
  d.locator('#planet').select_option('Land');expect(d.locator('#acceptInvite')).to_be_enabled()
  blocker.reload();expect(blocker.locator('#friends')).to_contain_text('Alice#1234');blocker.get_by_role('button',name='Block',exact=True).click()
  expect(blocker.locator('#blocked')).to_contain_text('Blocked card ID')
  expect(d.locator('#peerStatus')).to_contain_text('permission revoked');expect(d.locator('#incomingPanel')).to_be_hidden();assert not d.locator('#sendInvite').is_enabled()
  expect(a.locator('#peerStatus')).to_contain_text('disconnected',timeout=20000)
  for page in (a,d):
   expect(page.locator('#relayCode')).to_have_text('');expect(page.locator('#relayIn')).to_have_value('')
 b.close();print(LABEL+':'+' actual two contexts: '+('local relay (not direct P2P)' if relay else 'manual WebRTC DataChannel')+' handshake, invites, decline, counter, accept, disconnect PASS; no guest transfer.')
