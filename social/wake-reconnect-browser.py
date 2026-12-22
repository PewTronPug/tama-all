"""Actual signed local relay + controlling worker, generated wake/display sensor only.
No external Web Push, retail firmware, notification click or guest mutation."""
import subprocess,sys
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
PROBE="""Object.defineProperty(self.registration,'showNotification',{configurable:true,value:async()=>{}});Object.defineProperty(self.registration,'getNotifications',{configurable:true,value:async()=>[]});self.addEventListener('message',e=>{if(e.data?.kind==='test-signed-wake'&&e.ports?.[0])e.waitUntil(handleSignedWake(e.data.wake).then(v=>e.ports[0].postMessage(v)));});"""
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path.split('?')[0]=='/sw.js':
   data=((ROOT/'sw.js').read_text()+'\n'+PROBE).encode();self.send_response(200);self.send_header('Content-Type','text/javascript');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
  super().do_GET()
relay=subprocess.Popen([sys.executable,'-B',str(ROOT/'labs/social-local-relay/server.py')],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
try:
 assert 'optional local social relay' in relay.stdout.readline()
 with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
  Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
  b=launch_test_browser(p);ca=b.new_context();cb=b.new_context();a=ca.new_page();remote=cb.new_page();sockets=[];a.on('websocket',lambda w:sockets.append(w.url))
  a.goto(origin+'/social/');a.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000);remote.goto(origin+'/social/')
  peer_info=remote.evaluate("""async()=>{const p=await import('/social/peer-proof.mjs');window.remoteProof=await p.generateLocalProof();window.remoteId=crypto.randomUUID();return {id:remoteId,proof:remoteProof.proof};}""")
  owner=a.evaluate("""async r=>{const s=await import('/social/profile-store.mjs'),k=await import('/social/identity-key-store.mjs'),m=await import('/social/invite-notifications.mjs');let st=await s.localSocial();const op=async v=>{st=await s.localSocial({op:v,seen:st.revision});};await op({kind:'profile',username:'WakeOwner',tag:'1234',bio:''});const own=await k.createIdentityKey(st.profile.id);await op({kind:'import',text:s.cardV3Json({id:r.id,username:'WakePeer',tag:'5678',bio:''},r.proof),pin:true});await op({kind:'preferences',id:r.id,favorite:false,playdates:true,gifts:false,profileVisible:false});Object.defineProperty(window,'Notification',{configurable:true,value:class{static permission='granted';}});await m.enableNotificationsFromGesture();return {id:st.profile.id,proof:own.proof};}""",peer_info)
  wake=remote.evaluate("""async r=>{const m=await import('/social/peer-link.mjs'),p=await import('/social/peer-proof.mjs');await import('/social/push-wake.js');window.states=[];window.receipts=[];window.remotePeer=m.createInvitePeer({ownId:remoteId,friendId:r.id,pin:{local:remoteProof,peerProof:r.proof,peerPublic:await p.verifiedPublic(r.proof)},onStatus:x=>states.push(x),onReceipt:x=>receipts.push(x)});const room=await remotePeer.relay();return TamaSocialWake.sign({id:crypto.randomUUID(),room,from:remoteId,to:r.id,edition:'Sky',privateKey:remoteProof.privateKey});}""",owner)
  assert a.evaluate("""wake=>new Promise(resolve=>{const ch=new MessageChannel();ch.port1.onmessage=e=>resolve(e.data);navigator.serviceWorker.controller.postMessage({kind:'test-signed-wake',wake},[ch.port2]);})""",wake)
  a.goto(origin+'/social/?invite='+wake['id']);expect(a.locator('#wakeReviewPanel')).to_be_visible();expect(a.locator('#wakeReviewText')).to_contain_text('Sky');expect(a.locator('#wakeReviewText')).to_contain_text(wake['room']);assert not sockets;assert not a.locator('#connectWake').is_enabled();assert not a.locator('#acceptInvite').is_enabled()
  a.locator('#wakeRoute').select_option('local');assert not sockets;a.locator('#connectWake').click();remote.wait_for_function('states.at(-1)?.reachable && states.at(-1)?.keyVerified',timeout=15000);expect(a.locator('#peerStatus')).to_contain_text('pinned key verified',timeout=15000);assert len(sockets)==1 and sockets[0].endswith(wake['room']),sockets
  expect(a.locator('#planet')).to_have_value('Sky');assert not a.locator('#acceptInvite').is_enabled();remote.evaluate("remotePeer.invite('Sky')");expect(a.locator('#acceptInvite')).to_be_enabled(timeout=15000);a.locator('#acceptInvite').click();remote.wait_for_function("receipts.at(-1)?.status==='accepted'",timeout=15000);assert remote.evaluate('receipts.every(x=>!x.guestRun&&!x.unlocks)');expect(a.locator('#receipt')).to_contain_text('no guest transfer or save change')
  a.locator('#closePeer').click();remote.evaluate('remotePeer.close()');a.reload();expect(a.locator('#wakeReviewPanel')).to_be_visible();a.locator('#wakeRoute').select_option('local');a.evaluate("""async()=>{const s=await import('/social/profile-store.mjs'),st=await s.localSocial(),id=Object.keys(st.friends)[0];await s.localSocial({op:{kind:'block',id},seen:st.revision});}""");expect(a.locator('#wakeReviewPanel')).to_be_hidden();assert len(sockets)==1;assert not a.locator('#acceptInvite').is_enabled()
  print(LABEL+': signed local worker wake, no socket before explicit route + Connect, exact pinned room/edition, fresh live acceptance only, revoked review no reconnect. Generated wake/display sensor; no guest or OS push.',flush=True);b.close()
finally:
 relay.terminate();relay.wait(timeout=5)
