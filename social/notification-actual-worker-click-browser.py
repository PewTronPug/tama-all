"""Actual Chromium worker handler and real browser clients; synthetic click dispatch,
no native OS delivery or user-activation claim. Only test server instrumentation."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
# Capture the actual registered handler, record actual calls and delegate to real
# WindowClient and Clients APIs. No fake clients, no fake IDB, no focus result.
BEFORE="""const d2Register=self.addEventListener.bind(self);let d2Click;
self.addEventListener=(type,fn,...args)=>{if(type==='notificationclick')d2Click=fn;return d2Register(type,fn,...args);};"""
AFTER="""self.addEventListener('message',e=>{if(e.data?.kind!=='d2-synthetic-click'||!e.ports?.[0])return;
 e.waitUntil((async()=>{const out=[],original=WindowClient.prototype.focus,open=Clients.prototype.openWindow,match=Clients.prototype.matchAll;let pending;
 WindowClient.prototype.focus=async function(){out.push(['focus',this.id]);try{const result=await original.call(this);out.push(['focus-result',result?.id??null]);return result;}catch(error){out.push(['focus-refused',error.name]);throw error;}};
 Clients.prototype.openWindow=async function(url){out.push(['open',url]);try{return await open.call(this,url);}catch(error){out.push(['open-refused',error.name]);throw error;}};
 Clients.prototype.matchAll=async function(...args){const actual=await match.apply(this,args);out.push(['match',actual.map(v=>[v.id,v.url])]);return actual;};
 try{d2Click({notification:{data:e.data.payload,close(){out.push(['close']);}},waitUntil(p){pending=p;}});if(pending)try{await pending;}catch(error){out.push(['handler-rejected',error.name]);}}
 finally{WindowClient.prototype.focus=original;Clients.prototype.openWindow=open;Clients.prototype.matchAll=match;e.ports[0].postMessage(out);}
 })());});"""
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path.split('?')[0]=='/sw.js':
   src=(ROOT/'sw.js').read_text();data=(BEFORE+'\n'+src+'\n'+AFTER).encode();self.send_response(200);self.send_header('Content-Type','text/javascript');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
  super().do_GET()
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p);ctx=b.new_context();owner=ctx.new_page();other=ctx.new_page()
 for page in (owner,other):page.goto(origin+'/social/');page.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000)
 root=ctx.new_page();root.goto(origin+'/');root.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000)
 result=owner.evaluate("""async()=>{
  const s=await import('/social/profile-store.mjs'),m=await import('/social/invite-notifications.mjs');
  const friendId='22222222-2222-4222-8222-222222222222',room='33333333-3333-4333-8333-333333333333';let state=await s.localSocial();
  const op=async v=>state=await s.localSocial({op:v,seen:state.revision});
  await op({kind:'profile',username:'GeneratedOwner',tag:'1234',bio:''});await op({kind:'import',text:s.cardJson({id:friendId,username:'GeneratedPeer',tag:'5678',bio:''})});await op({kind:'preferences',id:friendId,favorite:false,playdates:true,gifts:false,profileVisible:false});
  // Headless shell cannot grant OS notifications. Seed durable opt-in without
  // claiming it was a real Chrome permission decision.
  Object.defineProperty(window,'Notification',{configurable:true,value:class{static permission='granted';}});await m.enableNotificationsFromGesture();
  const intent=localStorage.getItem('tama-social:invite-notify:v1:intent');
  const ask=data=>new Promise((resolve,reject)=>{const ch=new MessageChannel(),timer=setTimeout(()=>reject(Error('worker timeout')),10000);ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data)};navigator.serviceWorker.controller.postMessage(data,[ch.port2]);});
  const ownerClientId=(await ask({kind:'tama-invite-client',v:1})).clientId;
  const stage=async id=>m.putIncoming({wallDeadline:Date.now()+60000,monoDeadline:performance.now()+60000,request:id,edition:'Land',room,friendId},()=>true,{ownerId:state.profile.id,policyRevision:state.revision,friendFingerprint:null,ownerFingerprint:null});
  window.d2Stage=stage;window.d2Ask=ask;window.d2Payload={v:2,kind:'tama-invite',ownerClientId,intent,id:'11111111-1111-4111-8111-111111111111'};
  await stage(d2Payload.id);return d2Payload;
 }""")
 output=owner.evaluate("()=>d2Ask({kind:'d2-synthetic-click',payload:d2Payload})")
 assert [r for r in output if r[0]=='focus']==[['focus',result['ownerClientId']]],output
 assert any(r[0]=='match' and len(r[1])==3 for r in output),output
 assert not any(r[0]=='handler-rejected' for r in output),output
 assert owner.evaluate("async id=>(await (await import('/social/invite-notifications.mjs')).getIncoming(id))?.status",result['id'])=='pending'
 if any(r[0]=='focus-result' for r in output):
  expect(owner.locator('#inbox')).to_contain_text('Pending Land',timeout=10000)
 else:
  assert any(r[0]=='focus-refused' for r in output),output
  assert any(r[0]=='open' and r[1]==origin+'/social/?invite='+result['id'] for r in output),output
  assert any(r[0]=='open-refused' for r in output),output
  assert 'Pending Land' not in owner.locator('#inbox').inner_text()
  owner.goto(origin+'/social/?invite='+result['id']);expect(owner.locator('#inbox')).to_contain_text('Pending Land');assert owner.evaluate("async id=>(await (await import('/social/invite-notifications.mjs')).getIncoming(id))?.status",result['id'])=='pending'
  # Re-use the actual persisted local click setup after an ordinary explicit page reopen.
  owner.evaluate("""payload=>{window.d2Payload=payload;window.d2Ask=data=>new Promise((resolve,reject)=>{const ch=new MessageChannel(),timer=setTimeout(()=>reject(Error('worker timeout')),10000);ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data)};navigator.serviceWorker.controller.postMessage(data,[ch.port2]);});window.d2Stage=async id=>{const s=await import('/social/profile-store.mjs'),m=await import('/social/invite-notifications.mjs'),state=await s.localSocial();return m.putIncoming({wallDeadline:Date.now()+60000,monoDeadline:performance.now()+60000,request:id,edition:'Land',room:'33333333-3333-4333-8333-333333333333',friendId:'22222222-2222-4222-8222-222222222222'},()=>true,{ownerId:state.profile.id,policyRevision:state.revision,friendFingerprint:null,ownerFingerprint:null});};}""",result)
 # Revoked and terminal click must never attempt any real client focus or open.
 bad=owner.evaluate("""async()=>{const m=await import('/social/invite-notifications.mjs');await m.finishIncoming(d2Payload.id,'declined');const terminal=await d2Ask({kind:'d2-synthetic-click',payload:d2Payload});const id='44444444-4444-4444-8444-444444444444';await d2Stage(id);await m.disableNotifications();const revoked=await d2Ask({kind:'d2-synthetic-click',payload:{...d2Payload,id}});return {terminal,revoked};}""")
 assert bad=={'terminal':[['close']],'revoked':[['close']]},bad
 assert other.locator('#inbox').inner_text().find('Pending Land')==-1
 print(LABEL,'actual registered worker handler synthetic click, real browser clients/IDB, action trace:',output,'handled denial retained pending inbox; terminal/opt-out refused',flush=True)
 b.close()
