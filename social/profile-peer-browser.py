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
 # Delay just the approved profile send after onPending, before real
 # packing/checksum. The final transport authorization must recheck consent.
 source=(ROOT/'social/peer-link.mjs').read_text();needle='const raw=await pack('
 assert needle in source;source=source.replace(needle,"if(action==='profile-request'&&profileCard&&globalThis.__delayProfileSend){globalThis.__delayProfileSend=false;await new Promise(r=>globalThis.__releaseProfileSend=r);}"+needle,1)
 d.route('**/social/peer-link.mjs',lambda r:r.fulfill(content_type='text/javascript',body=source))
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
 d.locator('#acceptInvite').click();expect(a.locator('#profilePreview')).to_be_visible();expect(a.locator('#profilePreviewText')).to_contain_text('Bobby#2345');expect(a.locator('#profilePreviewText')).to_contain_text('no bio shared')
 expect(a.locator('#friends')).to_contain_text('Bob#2345');a.locator('#applyProfileUpdate').click();expect(a.locator('#friends')).to_contain_text('Bobby#2345');expect(a.locator('#friends input').first).to_be_checked()
 # A separate consent click for bio and coarse Top3 only.
 d.evaluate("""async()=>{const p=await import('/social/play-observer.mjs');await p.commitPlay({session:crypto.randomUUID(),model:'pix',edition:'Generated Pix',slot:'PRIVATE-SLOT-HASH',slotLabel:'PRIVATE-SLOT-LABEL',ms:360000,lastPlayed:Date.now()});}""")
 a.locator('#sendInvite').click();expect(d.locator('#acceptInvite')).to_be_enabled();d.locator('#peerShareBio').check();d.locator('#peerShareTop').check();d.locator('#acceptInvite').click()
 expect(a.locator('#profilePreviewText')).to_contain_text('Private Bob');expect(a.locator('#profilePreviewText')).to_contain_text('pix Generated Pix 6 min');assert 'PRIVATE-SLOT' not in a.locator('#profilePreviewText').inner_text()
 a.locator('#applyProfileUpdate').click();expect(a.locator('#friends')).to_contain_text('Private Bob');expect(a.locator('#friends')).to_contain_text('6 min')
 # Explicit checkbox revocation still applies after click during hash/send awaits.
 a.locator('#sendInvite').click();expect(d.locator('#acceptInvite')).to_be_enabled();d.locator('#peerShareBio').check()
 d.evaluate('window.__delayProfileSend=true');d.locator('#acceptInvite').click();d.wait_for_function('typeof window.__releaseProfileSend==="function"')
 d.locator('#peerShareBio').uncheck();d.evaluate('window.__releaseProfileSend()')
 expect(d.locator('#peerStatus')).to_contain_text('revoked',timeout=10000);expect(a.locator('#profilePreview')).to_be_hidden()
 a.locator('#closePeer').click();d.locator('#closePeer').click()
 for page in (a,d):
  page.locator('#peerFriend').focus();page.locator('#peerFriend').select_option(index=1);page.locator('#reviewPeer').check()
 a.locator('#makeRelay').click();expect(a.locator('#relayCode')).not_to_be_empty(timeout=10000);d.locator('#relayIn').fill(a.locator('#relayCode').inner_text());d.locator('#joinRelay').click()
 for page in (a,d):expect(page.locator('#peerStatus')).to_contain_text('Reachable',timeout=20000)
 # Fourth request revoked while waiting for explicit consent, from same-origin tab.
 a.locator('#sendInvite').click();expect(d.locator('#acceptInvite')).to_be_enabled()
 revoker=c2.new_page();revoker.goto(origin+'/social/');expect(revoker.locator('#friends')).to_contain_text('Alice#1234');revoker.locator('#friends input').nth(3).uncheck()
 expect(d.locator('#peerStatus')).to_contain_text('permission revoked');expect(d.locator('#incomingPanel')).to_be_hidden();expect(a.locator('#profilePreview')).to_be_hidden()
 a.reload();expect(a.locator('#friends')).to_contain_text('Bobby#2345');expect(a.locator('#friends input').first).to_be_checked();expect(a.locator('#friends')).to_contain_text('6 min')
 state=a.evaluate("""async()=>Object.values((await (await import('/social/profile-store.mjs')).localSocial()).friends)[0]""");assert state['favorite'] and state['profileVisible'] and not state['playdates'] and not state['gifts'] and state['avatar'] is None and 'PRIVATE-SLOT' not in str(state)
 a.locator('#similarOnly').check();expect(a.locator('#friends')).to_contain_text('No matching')
 a.evaluate("""async()=>{const p=await import('/social/play-observer.mjs');await p.commitPlay({session:crypto.randomUUID(),model:'pix',edition:'Generated',slot:'LOCAL-A',slotLabel:'Generated local',ms:20000,lastPlayed:Date.now()});}""")
 a.get_by_role('button',name='Refresh playtime').click();expect(a.locator('#friends')).to_contain_text('Bobby#2345');expect(a.locator('#friends')).to_contain_text('1 shared Top Tama')
 b.close();print(LABEL+':'+' actual two contexts: independent profile permission, explicit text-only share and cache update, Top3 privacy, cross-tab revocation, persistence PASS. No external service or guest transfer.')
