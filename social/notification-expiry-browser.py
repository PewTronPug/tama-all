"""Real browser IndexedDB and notification dispatch boundary; generated clock and constructor sensor, no OS alert."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p,args=['--no-sandbox']);ctx=b.new_context(service_workers='block');a=ctx.new_page();a.goto(origin+'/social/')
 result=a.evaluate("""async()=>{
  const m=await import('/social/invite-notifications.mjs');
  const realNow=Date.now,base=realNow();let fakeNow=base,constructors=0,shown=0,closed=0,calls=0;
  Date.now=()=>fakeNow;
  Object.defineProperty(window,'Notification',{configurable:true,value:class{static permission='granted';constructor(){constructors++;} close(){closed++;}}});
  await m.enableNotificationsFromGesture();
  const room='33333333-3333-4333-8333-333333333333',friendId='22222222-2222-4222-8222-222222222222';
  async function scenario(req,registration,settle){
   Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{getRegistration:async()=>registration}});
   fakeNow=base;calls=0;await m.putIncoming({wallDeadline:Date.now()+60000,monoDeadline:performance.now()+60000,request:req,edition:'Land',room,friendId},()=>true,{ownerId:'66666666-6666-4666-8666-666666666666',policyRevision:1,friendFingerprint:null,ownerFingerprint:null});
   const promise=m.notifyIncoming(req,()=>{},()=>true,async()=>{if(++calls===2){await settle(req);}return true;});
   return await promise;
  }
  try{
   // Expiry while the second asynchronous policy check is in flight.
   const exp=await scenario('11111111-1111-4111-8111-111111111111',null,async()=>{fakeNow=base+60001;});
   // Terminal row transitions during the same gap must also refuse SW dispatch.
   const reg={showNotification:async()=>{shown++;},getNotifications:async()=>[]};
   const done=await scenario('44444444-4444-4444-8444-444444444444',reg,async id=>{await m.finishIncoming(id,'declined');});
   // A row that becomes terminal while the show call is pending closes its own tag.
   const req='55555555-5555-4555-8555-555555555555';
   let pendingVisible=false;const pendingReg={showNotification:async()=>{shown++;await m.finishIncoming(req,'canceled');pendingVisible=true;},getNotifications:async opts=>opts.tag==='tama-invite:'+req&&pendingVisible?[{tag:opts.tag,close(){closed++;pendingVisible=false;}}]:[]};
   const late=await scenario(req,pendingReg,async()=>{});
   return {exp,done,late,constructors,shown,closed};
  }finally{Date.now=realNow;localStorage.removeItem('tama-social:invite-notify:v1');}
 }""")
 assert result==dict(exp=False,done=False,late=False,constructors=0,shown=1,closed=1),result
 b.close();print(LABEL+': actual disposable IndexedDB, generated clock/notification sensors: expired or terminal invite never dispatches after delayed policy; pending SW display closes exact stale tag. No OS alert proof.')
