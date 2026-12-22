"""Actual private setup UI, real local identity/crypto and file downloads.
Generated PushManager/permission sensors only; no external sending."""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p);ctx=b.new_context(service_workers='block',accept_downloads=True);page=ctx.new_page();page.goto(origin+'/social/')
 config=page.evaluate("""async()=>{const s=await import('/social/profile-store.mjs'),k=await import('/social/identity-key-store.mjs'),proof=await import('/social/peer-proof.mjs'),n=await import('/social/invite-notifications.mjs');let state=await s.localSocial();const op=async v=>state=await s.localSocial({op:v,seen:state.revision});await op({kind:'profile',username:'GeneratedOwner',tag:'1234',bio:''});const own=await k.createIdentityKey(state.profile.id),peer=await proof.generateLocalProof(),friend='22222222-2222-4222-8222-222222222222';await op({kind:'import',text:s.cardV3Json({id:friend,username:'GeneratedPeer',tag:'5678',bio:''},peer.proof),pin:true});await op({kind:'preferences',id:friend,favorite:false,playdates:true,gifts:false,profileVisible:false});Object.defineProperty(window,'Notification',{configurable:true,value:class{static permission='granted';}});await n.enableNotificationsFromGesture();const vapid=await proof.generateLocalProof(),other=await proof.generateLocalProof();return {owner:state.profile.id,proof:own.proof,key:vapid.proof.publicKey,other:other.proof.publicKey};}""")
 page.goto(origin+'/social/push-setup.html')
 page.evaluate("""config=>{const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)).buffer;const enc=x=>btoa(String.fromCharCode(...x)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');const sub=key=>({options:{applicationServerKey:decode(key)},toJSON:()=>({endpoint:'https://updates.push.services.mozilla.com/push/v1/generated',keys:{p256dh:config.key,auth:enc(new Uint8Array(16))}})});window.existing=sub(config.other);window.calls=0;window.held=null;Object.defineProperty(window,'Notification',{configurable:true,value:class{static permission='granted';}});Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{getRegistration:async()=>({active:{},pushManager:{getSubscription:async()=>window.existing,subscribe(opts){window.calls++;if(window.hold)return new Promise(resolve=>window.held=()=>resolve(sub(config.key)));return Promise.resolve(sub(config.key));}}})}});}""",config)
 page.locator('#vapidKey').fill(config['key']);page.locator('#prepare').click();expect(page.locator('#setupStatus')).to_contain_text('Different existing push subscription');assert page.evaluate('calls')==0
 page.evaluate('window.existing=null;window.hold=true');page.locator('#prepare').click();expect(page.locator('#subscribe')).to_be_enabled();assert page.evaluate('calls')==0
 page.locator('#subscribe').click();page.wait_for_function('Boolean(held)');page.locator('#vapidKey').fill(config['other']);page.evaluate('held()');page.wait_for_timeout(100);assert not page.locator('#exportSubscription').is_enabled()
 page.evaluate('window.hold=false');page.locator('#vapidKey').fill(config['key']);page.locator('#prepare').click();expect(page.locator('#subscribe')).to_be_enabled();page.locator('#subscribe').click();expect(page.locator('#setupStatus')).to_contain_text('Browser subscription obtained');assert not page.locator('#exportSubscription').is_enabled()
 page.locator('#exportConsent').check();expect(page.locator('#exportSubscription')).to_be_enabled()
 with page.expect_download() as dl:page.locator('#exportSubscription').click()
 exported=json.loads(dl.value.path().read_text());assert exported['ownerId']==config['owner'] and exported['serverKey']==config['key'] and set(exported)=={'kind','v','ownerId','serverKey','subscription'} and 'privateKey' not in json.dumps(exported)
 page.locator('#wakeFriend').select_option('22222222-2222-4222-8222-222222222222');page.locator('#wakeRoom').fill('33333333-3333-4333-8333-333333333333');page.locator('#prepareWake').click();expect(page.locator('#exportWake')).to_be_enabled()
 with page.expect_download() as dl:page.locator('#exportWake').click()
 wake=json.loads(dl.value.path().read_text());assert wake['from']==config['owner'] and wake['to']=='22222222-2222-4222-8222-222222222222' and wake['expires']-wake['issuedAt']==60000
 assert page.evaluate("async ([w,p])=>!!(await TamaSocialWake.verify(w,p))",[wake,config['proof']])
 print(LABEL+': private setup UI reviewed subscription sensor only, wrong existing key refused, stale review withdrawal, explicit private export; actual local pinned-key signed wake export verified. No actual browser push subscription or delivery.',flush=True);b.close()
