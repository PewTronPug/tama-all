"""Actual browser localStorage + inbox DB; notification API sensor, no OS delivery."""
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
 b=launch_test_browser(p);ctx=b.new_context(service_workers='block');page=ctx.new_page();page.goto(origin+'/social/')
 result=page.evaluate("""async()=>{
 const m=await import('/social/invite-notifications.mjs'),id='11111111-1111-4111-8111-111111111111',second='44444444-4444-4444-8444-444444444444',room='33333333-3333-4333-8333-333333333333',friendId='22222222-2222-4222-8222-222222222222';
 const notifications=[],worker=new Map(),closed=[],opened=[];
 Object.defineProperty(window,'Notification',{configurable:true,value:class{static permission='granted';constructor(title,opts){this.tag=opts.tag;this.data=opts.data;this.closed=false;notifications.push(this);}close(){this.closed=true;}}});
 let reg=null;Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{getRegistration:async()=>reg}});
 await m.enableNotificationsFromGesture();
 const put=async req=>m.putIncoming({wallDeadline:Date.now()+60000,monoDeadline:performance.now()+60000,request:req,room,friendId,edition:'Land'},()=>true,{ownerId:'66666666-6666-4666-8666-666666666666',policyRevision:1,friendFingerprint:null,ownerFingerprint:null});
 await put(id);await m.notifyIncoming(id,x=>opened.push(x));const alert=notifications[0];if(!alert)throw Error('fallback missing');
 const wrong={room,friendId:'99999999-9999-4999-8999-999999999999'},stale=m.finishIncoming(id,'declined',wrong);wrong.friendId=friendId;await stale;
 if(alert.closed)throw Error('wrong identity closed notification');
 await m.finishIncoming(id,'declined',{room,friendId});
 const closedAtTerminal=alert.closed;await alert.onclick();await new Promise(r=>setTimeout(r,20));
 reg={showNotification:async(_,opts)=>{worker.set(opts.tag,{tag:opts.tag,data:opts.data,close(){closed.push(opts.tag);worker.delete(opts.tag);}});},getNotifications:async opts=>[...worker.values()].filter(x=>!opts?.tag||x.tag===opts.tag)};
 const unrelated={tag:'care-alert:pet',close(){closed.push(this.tag);worker.delete(this.tag);}};worker.set(unrelated.tag,unrelated);
 await put(second);await m.notifyIncoming(second,()=>{});await m.finishIncoming(second,'canceled',{room,friendId});
 const workerInvitePresent=worker.has('tama-invite:'+second);
 const third='55555555-5555-4555-8555-555555555555';await put(third);await m.notifyIncoming(third,()=>{});m.disableNotifications();for(let i=0;i<100&&worker.has('tama-invite:'+third);i++)await new Promise(r=>setTimeout(r,5));
 return {closedAtTerminal,opened,workerInvitePresent,optOutInvitePresent:worker.has('tama-invite:'+third),unrelatedPresent:worker.has(unrelated.tag),closed};
 }""")
 assert result==dict(closedAtTerminal=True,opened=[],workerInvitePresent=False,optOutInvitePresent=False,unrelatedPresent=True,closed=['tama-invite:44444444-4444-4444-8444-444444444444','tama-invite:55555555-5555-4555-8555-555555555555']),result
 b.close();print(LABEL+': real inbox terminal transitions close exact generated direct/SW alert, no stale click or unrelated care alert closure. No native OS alert proof.',flush=True)
