"""Real headful Chromium and freedesktop Dunst notification action in isolated virtual X11.
Uses disposable generated profiles/invite; no physical mobile or external peer."""
import os,subprocess,tempfile,time
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
dunstctl=os.environ['DUNSTCTL']
def os_count():
 return int(subprocess.check_output([dunstctl,'count','displayed'],text=True).strip())
def wait_count(n):
 for _ in range(80):
  if os_count()==n:return
  time.sleep(.15)
 raise AssertionError(('OS notifications',os_count(),n))
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 with tempfile.TemporaryDirectory() as profile:
  c=p.chromium.launch_persistent_context(profile,executable_path=os.environ['CHROMIUM_DESKTOP'],headless=False,args=['--no-sandbox','--disable-gpu','--no-first-run','--disable-dev-shm-usage'])
  page=c.pages[0];page.add_init_script("""window.permissionCalls=0;const original=Notification.requestPermission.bind(Notification);Notification.requestPermission=(...a)=>{permissionCalls++;return original(...a)};""")
  page.goto(origin+'/social/');page.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000)
  assert page.evaluate('permissionCalls')==0
  c.new_cdp_session(page).send('Browser.setPermission',{'permission':{'name':'notifications'},'setting':'granted','origin':origin})
  assert page.evaluate('Notification.permission')=='granted'
  page.locator('#enableInviteNotifications').click();expect(page.locator('#notificationStatus')).to_contain_text('granted');page.wait_for_function("localStorage.getItem('tama-social:invite-notify:v1')==='yes'");assert page.evaluate('permissionCalls')==0
  setup="""async()=>{const s=await import('/social/profile-store.mjs');let state=await s.localSocial();const friendId='22222222-2222-4222-8222-222222222222';const op=async v=>state=await s.localSocial({op:v,seen:state.revision});await op({kind:'profile',username:'GeneratedOwner',tag:'1234',bio:''});await op({kind:'import',text:s.cardJson({id:friendId,username:'GeneratedPeer',tag:'5678',bio:''})});await op({kind:'preferences',id:friendId,favorite:false,playdates:true,gifts:false,profileVisible:false});return state.revision;}"""
  page.evaluate(setup)
  stage="""async id=>{const m=await import('/social/invite-notifications.mjs'),s=await import('/social/profile-store.mjs'),state=await s.localSocial();await m.putIncoming({wallDeadline:Date.now()+60000,monoDeadline:performance.now()+60000,request:id,edition:'Land',room:'33333333-3333-4333-8333-333333333333',friendId:'22222222-2222-4222-8222-222222222222'},()=>true,{ownerId:state.profile.id,policyRevision:state.revision,friendFingerprint:null,ownerFingerprint:null});return m.notifyIncoming(id,()=>{});}"""
  req='11111111-1111-4111-8111-111111111111';assert page.evaluate(stage,req)
  expect(page.locator('#inbox')).not_to_contain_text('Pending Land');wait_count(1)
  other=c.new_page();other.goto(origin+'/');other.bring_to_front()
  assert not page.evaluate('document.hasFocus()')
  subprocess.check_call([dunstctl,'action'])
  expect(page.locator('#inbox')).to_contain_text('Pending Land',timeout=15000)
  page.wait_for_function('document.hasFocus()',timeout=10000);wait_count(0)
  print('Real Dunst notification delivered; desktop daemon default action dispatched actual service-worker notificationclick, focused exact originating tab and opened pending invite.',flush=True)
  # Denied permission must not show any OS alert; durable inbox still works.
  c.new_cdp_session(page).send('Browser.setPermission',{'permission':{'name':'notifications'},'setting':'denied','origin':origin})
  page.reload();assert page.evaluate('permissionCalls')==0
  page.locator('#enableInviteNotifications').click();expect(page.locator('#notificationStatus')).to_contain_text('denied');assert page.evaluate('permissionCalls')==1
  second='44444444-4444-4444-8444-444444444444';assert not page.evaluate(stage,second);wait_count(0)
  page.goto(origin+'/social/?invite='+second);expect(page.locator('#inbox')).to_contain_text('Pending Land')
  print('Real headful Chromium denied-permission fallback: zero OS banners, exact durable inbox. Browser permission set by CDP, not a physical permission prompt.',flush=True)
  c.close()
