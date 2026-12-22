"""Real controlling browser SW, native crypto and actual IDB.
Test-only dispatch and OS-display sensor, no Web Push transport or OS claim.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
PROBE="""let generatedDisplays=[];Object.defineProperty(self.registration,'showNotification',{configurable:true,value:async(title,opts)=>{generatedDisplays.push({title,opts});}});Object.defineProperty(self.registration,'getNotifications',{configurable:true,value:async()=>[]});
self.addEventListener('message',e=>{if(e.data?.kind==='test-signed-wake'&&e.ports?.[0])e.waitUntil(handleSignedWake(e.data.wake).then(v=>e.ports[0].postMessage({result:v,displays:generatedDisplays.length,last:generatedDisplays.at(-1)??null})));});"""
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path.split('?')[0]=='/sw.js':
   data=((ROOT/'sw.js').read_text()+'\n'+PROBE).encode();self.send_response(200);self.send_header('Content-Type','text/javascript');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
  super().do_GET()
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p);ctx=b.new_context();page=ctx.new_page();page.goto(origin+'/social/');page.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000)
 result=page.evaluate("""async()=>{
  const m=await import('/social/invite-notifications.mjs'),s=await import('/social/profile-store.mjs'),k=await import('/social/identity-key-store.mjs'),p=await import('/social/peer-proof.mjs');await import('/social/push-wake.js');const w=TamaSocialWake;
  let state=await s.localSocial();async function op(v){state=await s.localSocial({op:v,seen:state.revision});}
  await op({kind:'profile',username:'WakeOwner',tag:'1234',bio:''});const owner=state.profile.id,friend='22222222-2222-4222-8222-222222222222',room='33333333-3333-4333-8333-333333333333';
  const remote=await p.generateLocalProof(),local=await k.createIdentityKey(owner);await op({kind:'import',text:s.cardV3Json({id:friend,username:'WakePeer',tag:'5678',bio:''},remote.proof),pin:true});await op({kind:'preferences',id:friend,favorite:false,playdates:true,gifts:false,profileVisible:false});
  Object.defineProperty(window,'Notification',{configurable:true,value:class{static permission='granted';}});await m.enableNotificationsFromGesture();
  const make=()=>w.sign({id:crypto.randomUUID(),room,from:friend,to:owner,edition:'Land',privateKey:remote.privateKey});
  const probe=wake=>new Promise(resolve=>{const ch=new MessageChannel(),timer=setTimeout(()=>resolve('timeout'),5000);ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data);};navigator.serviceWorker.controller.postMessage({kind:'test-signed-wake',wake},[ch.port2]);});
  window.prepareFreshWakeForTest=async()=>{await k.createIdentityKey(owner);const v=await make(),r=await probe(v);return {id:v.id,room:v.room,ok:r.result};};
  const v=await make(),bad=await make();const tampered=await probe({...bad,edition:'Sky'});const valid=await probe(v),row=await m.getIncoming(v.id);const duplicate=await probe(v);
  await m.disableNotifications();const disabled=await probe(await make());await m.enableNotificationsFromGesture();await op({kind:'preferences',id:friend,favorite:false,playdates:false,gifts:false,profileVisible:false});const revoked=await probe(await make());
  await op({kind:'preferences',id:friend,favorite:false,playdates:true,gifts:false,profileVisible:false});await k.forgetIdentityKey(owner,local.proof.fingerprint);const forgotten=await probe(await make());
  return {tampered:tampered.result,valid:valid.result,duplicate:duplicate.result,disabled:disabled.result,revoked:revoked.result,forgotten:forgotten.result,displays:forgotten.displays,correctTag:valid.last?.opts?.tag==='tama-invite:'+v.id,version:valid.last?.opts?.data?.v,wakeOnly:row?.wakeOnly===true,routing:row?.routing?.friendFingerprint===remote.proof.fingerprint,room:row?.room===room,nativeChange:!!row?.guestVerified};
 }""")
 assert result==dict(tampered=False,valid=True,duplicate=False,disabled=False,revoked=False,forgotten=False,displays=1,correctTag=True,version=2,wakeOnly=True,routing=True,room=True,nativeChange=False),result
 # Restore generated local identity, prepare a new signed wake and prove
 # that the actual social inbox is cached-only (never accepts a live invite).
 route=page.evaluate('window.prepareFreshWakeForTest()');assert route['ok'],route
 page.goto(origin+'/social/?invite='+route['id']);expect(page.locator('#inbox')).to_contain_text('Cached wake only');expect(page.locator('#inbox')).to_contain_text(route['room']);assert not page.locator('#acceptInvite').is_enabled()
 page.evaluate("""async()=>{const m=await import('/social/profile-store.mjs'),s=await m.localSocial(),id=Object.keys(s.friends)[0];await m.localSocial({op:{kind:'block',id},seen:s.revision});}""");page.reload();expect(page.locator('#inbox')).to_contain_text('no longer authorized');assert not page.locator('#acceptInvite').is_enabled()
 print(LABEL+': real controlling worker signed wake admission, pinned identity and durable consent, exact cached inbox, tamper/replay/opt-out/revoked key rejected. Generated display sensor only; no external Web Push, OS click or stock.',flush=True);b.close()
