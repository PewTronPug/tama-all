"""Real controlling Service Worker + real durable consent/friend/inbox DB.
Permission/display sensor and worker message probe only; not OS click.
"""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
PROBE="""self.addEventListener('message',e=>{if(e.data?.kind==='test-local-worker-policy'&&e.ports?.[0])e.waitUntil(authorizedSocialNotification(e.data.id,e.data.intent).then(v=>e.ports[0].postMessage(v)));});"""
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path.split('?')[0]=='/sw.js':
   data=((ROOT/'sw.js').read_text()+'\n'+PROBE).encode();self.send_response(200);self.send_header('Content-Type','text/javascript');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
  super().do_GET()
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p);ctx=b.new_context();page=ctx.new_page();other=ctx.new_page();page.goto(origin+'/social/');other.goto(origin+'/social/')
 page.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000)
 result=page.evaluate("""async()=>{
  const m=await import('/social/invite-notifications.mjs'),s=await import('/social/profile-store.mjs');
  const id='11111111-1111-4111-8111-111111111111',room='33333333-3333-4333-8333-333333333333',friendId='22222222-2222-4222-8222-222222222222';let state=await s.localSocial();
  async function op(v){state=await s.localSocial({op:v,seen:state.revision});}
  await op({kind:'profile',username:'GeneratedOwner',tag:'1234',bio:''});await op({kind:'import',text:s.cardJson({id:friendId,username:'GeneratedPeer',tag:'5678',bio:''})});
  const pref=enabled=>op({kind:'preferences',id:friendId,favorite:false,playdates:enabled,gifts:false,profileVisible:false});await pref(true);
  const probe=(intent,request=id)=>new Promise(resolve=>{const ch=new MessageChannel(),timer=setTimeout(()=>resolve('timeout'),4000);ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data);};navigator.serviceWorker.controller.postMessage({kind:'test-local-worker-policy',id:request,intent},[ch.port2]);});
  window.probePolicy=probe;
  Object.defineProperty(window,'Notification',{configurable:true,value:class{static permission='granted';}});
  await m.putIncoming({wallDeadline:Date.now()+60000,monoDeadline:performance.now()+60000,request:id,room,friendId,edition:'Land'},()=>true,{ownerId:state.profile.id,policyRevision:state.revision,friendFingerprint:null,ownerFingerprint:null});
  const missing=await probe(crypto.randomUUID());await m.enableNotificationsFromGesture();const old=localStorage.getItem('tama-social:invite-notify:v1:intent');
  const allowed=await probe(old);await pref(false);const revoked=await probe(old);await pref(true);
  const restored=await probe(old);const fresh='44444444-4444-4444-8444-444444444444';
  await m.putIncoming({wallDeadline:Date.now()+60000,monoDeadline:performance.now()+60000,request:fresh,room,friendId,edition:'Land'},()=>true,{ownerId:state.profile.id,policyRevision:state.revision,friendFingerprint:null,ownerFingerprint:null});
  await m.disableNotifications();const disabled=await probe(old,fresh);
  await m.enableNotificationsFromGesture();const next=localStorage.getItem('tama-social:invite-notify:v1:intent');const oldRefused=await probe(old,fresh),nextAllowed=await probe(next,fresh);
  await op({kind:'block',id:friendId});const blocked=await probe(next,fresh);
  const k=await import('/social/identity-key-store.mjs'),proof=await import('/social/peer-proof.mjs'),pinned='55555555-5555-4555-8555-555555555555',pinnedReq='77777777-7777-4777-8777-777777777777';
  const local=await k.createIdentityKey(state.profile.id),remote=await proof.generateLocalProof();
  await op({kind:'import',text:s.cardV3Json({id:pinned,username:'PinnedPeer',tag:'9012',bio:''},remote.proof),pin:true});
  await op({kind:'preferences',id:pinned,favorite:false,playdates:true,gifts:false,profileVisible:false});
  await m.putIncoming({wallDeadline:Date.now()+60000,monoDeadline:performance.now()+60000,request:pinnedReq,room,friendId:pinned,edition:'Land'},()=>true,{ownerId:state.profile.id,policyRevision:state.revision,friendFingerprint:remote.proof.fingerprint,ownerFingerprint:local.proof.fingerprint});
  const pinnedAllowed=await probe(next,pinnedReq);await k.forgetIdentityKey(state.profile.id,local.proof.fingerprint);const ownerKeyForgotten=await probe(next,pinnedReq);
  await op({kind:'forget-friend-pin',id:pinned,fingerprint:remote.proof.fingerprint,confirm:true});const friendKeyForgotten=await probe(next,pinnedReq);
  return {missing,allowed,revoked,restored,disabled,oldRefused,nextAllowed,blocked,oldDifferent:old!==next,pinnedAllowed,ownerKeyForgotten,friendKeyForgotten};
 }""")
 assert result==dict(missing=False,allowed=True,revoked=False,restored=False,disabled=False,oldRefused=False,nextAllowed=True,blocked=False,oldDifferent=True,pinnedAllowed=True,ownerKeyForgotten=False,friendKeyForgotten=False),result
 print(LABEL+': actual cold-capable controlling SW rejects missing/old/disabled durable consent and revoked/blocked friends, admits exact current pending playdate; permission sensor only, no OS click proof.',flush=True);b.close()
