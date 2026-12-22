"""Actual secure localhost Chromium notification API; no OS lockscreen or physical iPhone claim."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
 c=b.new_context();c.grant_permissions(['notifications'],origin=origin)
 page=c.new_page();page.add_init_script("""window.permissionCalls=0;const original=Notification.requestPermission.bind(Notification);Notification.requestPermission=(...a)=>{permissionCalls++;return original(...a)};""")
 page.goto(origin+'/social/');assert page.evaluate('permissionCalls')==0
 print('Initial Chromium API permission:',page.evaluate('Notification.permission'),flush=True)
 if page.evaluate('Notification.permission')!='granted':
  c.new_cdp_session(page).send('Browser.setPermission',{'permission':{'name':'notifications'},'setting':'granted','origin':origin})
  print('After CDP grant:',page.evaluate('Notification.permission'),flush=True)
 req='11111111-1111-4111-8111-111111111111'
 granted=page.evaluate('Notification.permission')=='granted'
 if granted:
  page.locator('#enableInviteNotifications').click();expect(page.locator('#notificationStatus')).to_contain_text('granted')
  page.wait_for_function("async()=>!!(await navigator.serviceWorker.getRegistration('../'))?.active",timeout=30000)
  result=page.evaluate("""async id=>{const m=await import('/social/invite-notifications.mjs');await m.putIncoming({wallDeadline:Date.now()+60000,monoDeadline:performance.now()+60000,request:id,edition:'Land',room:'33333333-3333-4333-8333-333333333333',friendId:'22222222-2222-4222-8222-222222222222'},()=>true,{ownerId:'66666666-6666-4666-8666-666666666666',policyRevision:1,friendFingerprint:null,ownerFingerprint:null});return m.notifyIncoming(id,()=>{});}""",req)
  assert result is True
  notifications=page.evaluate("""async()=> (await (await navigator.serviceWorker.getRegistration('../')).getNotifications()).map(n=>({tag:n.tag,title:n.title,data:n.data}))""")
  assert any(n['tag']=='tama-invite:'+req and n['data']['id']==req for n in notifications),notifications
  page.goto(origin+'/social/?invite='+req);expect(page.locator('#inbox')).to_contain_text('Pending Land')
  page.locator('#disableInviteNotifications').click()
  assert page.evaluate("""async id=>!(await (await import('/social/invite-notifications.mjs')).notifyIncoming(id,()=>{}))""",req)
  print('GRANTED API PASS: getNotifications confirmed real service worker notification; real OS click not tested.')
 else:
  print('GRANTED API BLOCKED: Chromium reports denied even after context/CDP grant; no OS notification assertion.')
 denied=b.new_context();q=denied.new_page();session=denied.new_cdp_session(q)
 session.send('Browser.setPermission',{'permission':{'name':'notifications'},'setting':'denied','origin':origin})
 q.add_init_script("""window.permissionCalls=0;const original=Notification.requestPermission.bind(Notification);Notification.requestPermission=(...a)=>{permissionCalls++;return original(...a)};""")
 q.goto(origin+'/social/');assert q.evaluate('permissionCalls')==0
 q.locator('#enableInviteNotifications').click();expect(q.locator('#notificationStatus')).to_contain_text('denied');assert q.evaluate('permissionCalls')==1
 q.evaluate("""async id=>{const m=await import('/social/invite-notifications.mjs');await m.putIncoming({wallDeadline:Date.now()+60000,monoDeadline:performance.now()+60000,request:id,edition:'Land',room:'33333333-3333-4333-8333-333333333333',friendId:'22222222-2222-4222-8222-222222222222'},()=>true,{ownerId:'66666666-6666-4666-8666-666666666666',policyRevision:1,friendFingerprint:null,ownerFingerprint:null});}""",req);q.goto(origin+'/social/?invite='+req);expect(q.locator('#inbox')).to_contain_text('Pending Land')
 assert q.evaluate("""async id=>{const m=await import('/social/invite-notifications.mjs');await m.finishIncoming(id,'declined');try{await m.putIncoming({wallDeadline:Date.now()+60000,monoDeadline:performance.now()+60000,request:id,edition:'Land',room:'33333333-3333-4333-8333-333333333333',friendId:'22222222-2222-4222-8222-222222222222'},()=>true,{ownerId:'66666666-6666-4666-8666-666666666666',policyRevision:1,friendFingerprint:null,ownerFingerprint:null});return false;}catch{return !await m.getIncoming(id);}}""",req)
 b.close();print('Actual Chromium DENIED permission gesture + local inbox route PASS. Real OS click/physical iPhone not exercised.')
