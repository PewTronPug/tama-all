"""Real two-browser local relay text profile approval, generated identities only."""
import os,subprocess,sys,atexit
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
relay=subprocess.Popen([sys.executable,'-B',str(ROOT/'labs/social-local-relay/server.py')],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True);atexit.register(relay.terminate)
assert 'desktop test only' in relay.stdout.readline()
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p,args=['--no-sandbox']);c1=b.new_context();c2=b.new_context();a=c1.new_page();d=c2.new_page()
 def profile(page,name,tag):
  page.goto(origin+'/social/');page.locator('#username').fill(name);page.locator('#tag').fill(tag);page.locator('#bio').fill('Private '+name);page.locator('#profile button').click();expect(page.locator('#identity')).to_contain_text(name+'#'+tag);page.locator('#exportCard').click();return page.locator('#cardOut').input_value()
 ca=profile(a,'Alice','1234');cd=profile(d,'Bob','2345')
 for page,card in ((a,cd),(d,ca)):
  page.locator('#cardIn').fill(card);page.locator('#review').click();page.locator('#accept').click();expect(page.locator('#friends article')).to_have_count(1)
  page.locator('#friends input').nth(3).check();page.wait_for_function("async()=>Object.values((await (await import('/social/profile-store.mjs')).localSocial()).friends)[0]?.profileVisible===true")
  page.locator('#peerFriend').focus();expect(page.locator('#peerFriend option')).to_have_count(2);page.locator('#peerFriend').select_option(index=1);page.locator('#reviewPeer').check()
 a.locator('#friends input').first.check();a.wait_for_function("async()=>Object.values((await (await import('/social/profile-store.mjs')).localSocial()).friends)[0]?.favorite===true")
 a.locator('#makeRelay').click();expect(a.locator('#relayCode')).not_to_be_empty(timeout=10000);d.locator('#relayIn').fill(a.locator('#relayCode').inner_text());d.locator('#joinRelay').click()
 for page in (a,d):expect(page.locator('#peerStatus')).to_contain_text('Reachable',timeout=20000)
 d.locator('#username').fill('Bobby');d.locator('#profile button').click();expect(d.locator('#identity')).to_contain_text('Bobby#2345')
 a.locator('#requestKind').select_option('profile-request');expect(a.locator('#sendInvite')).to_be_enabled();a.locator('#sendInvite').click()
 expect(d.locator('#incomingText')).to_contain_text('profile update request');expect(d.locator('#acceptInvite')).to_be_enabled();assert not d.locator('#peerShareBio').is_checked() and not d.locator('#peerShareTop').is_checked()
 expect(a.locator('#profilePreview')).to_be_hidden();expect(a.locator('#friends')).to_contain_text('Bob#2345')
 d.locator('#acceptInvite').click();expect(a.locator('#profilePreview')).to_be_visible();expect(a.locator('#profilePreviewText')).to_contain_text('Bobby#2345')
 # Simulate background-throttled timer and wall clock rewind while monotonic time advanced.
 a.evaluate("""()=>{const wall=Date.now.bind(Date),mono=performance.now.bind(performance);window.__restoreClock=()=>{Date.now=wall;delete performance.now;};Date.now=()=>wall()-120000;Object.defineProperty(performance,'now',{value:()=>mono()+61000,configurable:true});}""")
 a.locator('#applyProfileUpdate').click()
 a.wait_for_timeout(250)
 state=a.evaluate("""async()=>Object.values((await (await import('/social/profile-store.mjs')).localSocial()).friends)[0]""")
 print('stored username after expired review:',state['username'])
 assert state['username']=='Bob', 'Expired cached profile review applied'
 expect(a.locator('#profilePreview')).to_be_hidden()
 a.evaluate('window.__restoreClock()')
 # A fresh review arrives; hold a real social IDB writer while Apply begins.
 a.locator('#sendInvite').click();expect(d.locator('#acceptInvite')).to_be_enabled();d.locator('#acceptInvite').click()
 expect(a.locator('#profilePreview')).to_be_visible()
 a.evaluate("""async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('tama-social-v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  let stop=false,started=false;window.__releaseSocial=()=>stop=true;
  const tx=db.transaction('state','readwrite'),store=tx.objectStore('state');
  window.__socialHeld=new Promise(resolve=>tx.oncomplete=()=>{db.close();resolve();});
  function spin(){const r=store.get('hold');r.onsuccess=()=>{started=true;if(!stop)spin();};}spin();
  while(!started)await new Promise(r=>setTimeout(r,0));
 }""")
 a.locator('#applyProfileUpdate').click()
 a.wait_for_timeout(100)
 a.evaluate("""()=>{const mono=performance.now.bind(performance);Object.defineProperty(performance,'now',{value:()=>mono()+61000,configurable:true});window.__releaseSocial();}""")
 expect(a.locator('#profilePreview')).to_be_hidden(timeout=10000)
 state=a.evaluate("""async()=>Object.values((await (await import('/social/profile-store.mjs')).localSocial()).friends)[0]""")
 assert state['username']=='Bob', 'Expired queued social write applied'
 a.reload();expect(a.locator('#friends')).to_contain_text('Bob#2345')
 b.close();print(LABEL+': expired profile review rejected under wall-clock rewind, held real IndexedDB write, cold reload preserved old profile.')
