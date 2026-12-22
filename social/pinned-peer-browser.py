"""Real generated two-context signed relay, pin consent and key reset isolation."""
import json,os,re,subprocess,sys,atexit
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
  page.goto(origin+'/social/');page.locator('#username').fill(name);page.locator('#tag').fill(tag);page.locator('#profile button').click();expect(page.locator('#identity')).to_contain_text(name+'#'+tag);page.locator('#createIdentityKey').click()
  expect(page.locator('#keyFingerprint')).to_have_text(re.compile('^[A-Za-z0-9_-]{43}$'));page.locator('#exportPinnedCard').click();expect(page.locator('#cardOut')).not_to_be_empty();card=page.locator('#cardOut').input_value();value=json.loads(card)
  assert value['version']==3 and set(value['proof'])=={'algorithm','publicKey','fingerprint'} and 'privateKey' not in card
  return card
 ca=profile(a,'Alice','1234');cd=profile(d,'Bob','2345')
 # Wrong fingerprint rejects before add review; correct pin requires explicit user review.
 wrong=json.loads(cd);wrong['proof']['fingerprint']=json.loads(ca)['proof']['fingerprint'];a.locator('#cardIn').fill(json.dumps(wrong));a.locator('#review').click();expect(a.locator('#status')).to_contain_text('fingerprint mismatch');expect(a.locator('#reviewPanel')).to_be_hidden()
 for page,card in ((a,cd),(d,ca)):
  page.locator('#cardIn').fill(card);page.locator('#review').click();expect(page.locator('#pinReview')).to_be_visible()
  page.locator('#accept').click();expect(page.locator('#status')).to_contain_text('explicitly approve')
  page.locator('#confirmPin').check();page.locator('#accept').click();expect(page.locator('#friends article')).to_have_count(1);expect(page.locator('#friends')).to_contain_text('Pinned public fingerprint')
  page.locator('#friends input').nth(1).check();page.wait_for_function("async()=>Object.values((await (await import('/social/profile-store.mjs')).localSocial()).friends)[0]?.playdates===true")
  page.locator('#peerFriend').focus();expect(page.locator('#peerFriend option')).to_have_count(2);page.locator('#peerFriend').select_option(index=1);page.locator('#reviewPeer').check()
 a.locator('#makeRelay').click();expect(a.locator('#relayCode')).not_to_be_empty(timeout=10000);d.locator('#relayIn').fill(a.locator('#relayCode').inner_text());d.locator('#joinRelay').click()
 for page in (a,d):expect(page.locator('#peerStatus')).to_contain_text('pinned key verified',timeout=20000);expect(page.locator('#friends')).to_contain_text('pinned key possession verified')
 a.locator('#planet').select_option('Neon Planets');a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Neon Planets');d.locator('#planet').select_option('Neon Planets');expect(d.locator('#acceptInvite')).to_be_enabled()
 assert d.evaluate("async()=>{const state=await (await import('/social/profile-store.mjs')).localSocial();const own=await (await import('/social/identity-key-store.mjs')).identityFingerprint(state.profile.id);const db=await new Promise((y,n)=>{const r=indexedDB.open('tama-social-inbox-v1');r.onsuccess=()=>y(r.result);r.onerror=n;});try{const rows=await new Promise((y,n)=>{const r=db.transaction('invites').objectStore('invites').getAll();r.onsuccess=()=>y(r.result);r.onerror=n;});const v=rows.find(x=>x.status==='pending'&&x.edition==='Neon Planets');return !!v&&v.routing?.ownerId===state.profile.id&&v.routing?.policyRevision===state.revision&&v.routing?.ownerFingerprint===own&&v.routing?.friendFingerprint===state.friends[v.friendId]?.proof?.fingerprint;}finally{db.close();}}")
 d.locator('#acceptInvite').click();expect(a.locator('#receipt')).to_contain_text('accepted');expect(d.locator('#receipt')).to_contain_text('accepted')
 a.locator('#exportBackup').click();backup=a.locator('#backupOut').input_value();assert 'privateKey' not in backup and json.loads(backup)['friends'][0]['proof']==json.loads(cd)['proof']
 # Older backup lacking a pin cannot silently downgrade a reviewed identity.
 old=json.loads(backup);old['friends'][0].pop('proof');a.locator('#backupIn').fill(json.dumps(old));a.locator('#reviewBackup').click();expect(a.locator('#restorePanel')).to_be_visible();a.locator('#restore').click();expect(a.locator('#friends')).to_contain_text('Pinned public fingerprint')
 conflict=json.loads(backup);conflict['friends'][0]['proof']=json.loads(ca)['proof'];a.locator('#backupIn').fill(json.dumps(conflict));a.locator('#reviewBackup').click();expect(a.locator('#status')).to_contain_text('conflicts');expect(a.locator('#restorePanel')).to_be_hidden()
 # Nonexportability verified only against self-generated local test identity.
 assert a.evaluate("""async()=>{const s=await (await import('/social/profile-store.mjs')).localSocial();const k=await (await import('/social/identity-key-store.mjs')).loadIdentityKey(s.profile.id);try{await crypto.subtle.exportKey('pkcs8',k.privateKey);return false;}catch{return k.privateKey.extractable===false;}}""")
 # Forget requires two distinct clicks; pin on friend remains, no legacy fallback.
 a.locator('#forgetIdentityKey').click();expect(a.locator('#forgetIdentityKey')).to_contain_text('Confirm forget')
 a.locator('#forgetIdentityKey').click();expect(a.locator('#keyFingerprint')).to_contain_text('No local pinned identity key');expect(a.locator('#peerStatus')).to_contain_text('pinned key changed');expect(d.locator('#peerStatus')).to_contain_text('disconnected',timeout=20000)
 a.reload();expect(a.locator('#friends')).to_contain_text('Pinned public fingerprint');a.locator('#peerFriend').focus();a.locator('#peerFriend').select_option(index=1);a.locator('#reviewPeer').check();a.locator('#makeRelay').click();expect(a.locator('#peerStatus')).to_contain_text('no unverified fallback');expect(a.locator('#relayCode')).to_be_empty()
 # Backup restores public pins only after separate per-friend review; it
 # cannot resurrect the other browser's private key.
 fresh=b.new_context();other=fresh.new_page();other.goto(origin+'/social/');other.locator('#backupIn').fill(backup);other.locator('#reviewBackup').click();expect(other.locator('#backupPinReviews input')).to_have_count(1);other.locator('#restore').click();expect(other.locator('#status')).to_contain_text('Review every new')
 other.locator('#backupPinReviews input').check();other.locator('#restore').click();expect(other.locator('#friends')).to_contain_text('Pinned public fingerprint');expect(other.locator('#keyFingerprint')).to_contain_text('No local pinned identity key')
 fresh.close()
 b.close();print(LABEL+':'+' actual local relay key pin, fresh mutual proof, signed request/accept, nonexportable key, public-only backup, explicit forget and no downgrade PASS. Not direct or globally authenticated identity.')
