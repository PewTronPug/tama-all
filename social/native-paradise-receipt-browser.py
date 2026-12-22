"""Normal root generated CPU + real signed Friends picker + read-only advisory.
No production guest link, stock firmware, user keys, or physical iPhone claim."""
import os,re,socket,struct,sys,threading
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1];cross=os.getenv('TAMA_TEST_CROSS')=='1';revoke=os.getenv('TAMA_TEST_REVOKE_ROOT')=='1';paused=os.getenv('TAMA_TEST_PAUSE_REVIEW')=='1';block=os.getenv('TAMA_TEST_BLOCK_FRIEND')=='1';assert not(revoke and block)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
image=bytearray(16*1024*1024);struct.pack_into('<IIH',image,0,0x20001000,9,0xe7fe)
with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as stun,ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 stun.bind(('127.0.0.1',0));stun.settimeout(.2);stop=threading.Event()
 def respond():
  while not stop.is_set():
   try:msg,addr=stun.recvfrom(2048)
   except socket.timeout:continue
   except OSError:return
   if len(msg)<20 or msg[:2]!=b'\x00\x01' or msg[4:8]!=b'\x21\x12\xa4\x42':continue
   port=addr[1]^0x2112;ip=int.from_bytes(socket.inet_aton(addr[0]),'big')^0x2112a442
   stun.sendto(struct.pack('!HHI',0x0101,12,0x2112a442)+msg[8:20]+struct.pack('!HHBBHI',0x20,8,0,1,port,ip),addr)
 threading.Thread(target=respond,daemon=True).start();threading.Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port);url='stun:127.0.0.1:'+str(stun.getsockname()[1])
 b=launch_test_browser(p,args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns','--allow-loopback-in-peer-connection']);other=p.webkit.launch(headless=True) if cross else b
 cards=[];roots=[];pickers=[];baselines=[]
 save_read="""async()=>{const db=await new Promise((res,rej)=>{const r=indexedDB.open('pocketpet-browser-v1');r.onsuccess=()=>res(r.result);r.onerror=rej;});try{const rows=await new Promise((res,rej)=>{const r=db.transaction('saves').objectStore('saves').getAll();r.onsuccess=()=>res(r.result);r.onerror=rej;});const row=rows.find(x=>x.model==='paradise'&&x.id.startsWith('paradise:'));if(!row?.state)return null;const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',row.state)),x=>x.toString(16).padStart(2,'0')).join('');return {sha,bytes:row.state.byteLength,revision:row.storageRevision};}finally{db.close();}}"""
 def save_exact(root):
  previous=root.evaluate(save_read)
  if not root.locator('#saveNow').is_visible():root.locator('#backupPanel summary').click()
  root.locator('#saveNow').click()
  for _ in range(80):
   row=root.evaluate(save_read)
   if row and (not previous or row['revision']!=previous['revision']):return row
   root.wait_for_timeout(250)
  raise AssertionError(('no durable save',previous,row))
 for browser,name,tag in ((b,'Alice','1234'),(other,'Bob','2345')):
  c=browser.new_context(service_workers='block');c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')");page=c.new_page();page.goto(origin+'/social/')
  page.locator('#username').fill(name);page.locator('#tag').fill(tag);page.locator('#profile button').click();expect(page.locator('#identity')).to_contain_text(name+'#'+tag);page.locator('#createIdentityKey').click();expect(page.locator('#keyFingerprint')).to_have_text(re.compile('^[A-Za-z0-9_-]{43}$'));page.locator('#exportPinnedCard').click();expect(page.locator('#cardOut')).not_to_be_empty();cards.append(page.locator('#cardOut').input_value())
  page.goto(origin+'/');page.locator('.device[data-model="paradise"]').click();page.locator('#pearl-detail-primary').click();expect(page.locator('#friendsPlaydate')).to_be_hidden();page.locator('#romFile').set_input_files({'name':'generated-raw-cortex.bin','mimeType':'application/octet-stream','buffer':bytes(image)});expect(page.locator('#activeRom')).to_contain_text('generated-raw-cortex.bin',timeout=20000);page.locator('#launch').click();expect(page.locator('#friendsPlaydate')).to_be_visible(timeout=60000)
  with page.expect_popup() as popup:page.locator('#friendsPausePlaydate' if paused else '#friendsPlaydate').click()
  child=popup.value;expect(child.locator('#loadedEdition')).to_contain_text('A paused Paradise workspace was confirmed' if paused else 'A running Paradise workspace was confirmed',timeout=10000);expect(child.locator('#loadedEdition')).to_contain_text('cannot verify the loaded edition');roots.append(page);pickers.append(child)
  if paused:
   expect(page.locator('#play')).to_be_visible();expect(page.locator('#friendsPausePlaydate')).to_be_hidden();baselines.append(save_exact(page));assert baselines[-1]['bytes']>0
   page.get_by_role('button',name='Wheel up',exact=True).click();page.get_by_role('button',name='A',exact=True).click()
 for page,card in zip(pickers,cards[::-1]):
  page.locator('#cardIn').fill(card);page.locator('#review').click();expect(page.locator('#pinReview')).to_be_visible();page.locator('#confirmPin').check();page.locator('#accept').click();expect(page.locator('#friends article')).to_have_count(1);page.locator('#friends input').nth(1).check();page.wait_for_function("async()=>Object.values((await (await import('/social/profile-store.mjs')).localSocial()).friends)[0]?.playdates===true");page.locator('#peerFriend').focus();page.locator('#peerFriend').select_option(index=1);page.locator('#reviewPeer').check();page.locator('summary').filter(has_text='Optional ICE server').click();page.locator('#iceUrl').fill(url);page.locator('#iceEnabled').check()
 a,d=pickers;a.locator('#makeOffer').click();expect(a.locator('#signalOut')).not_to_be_empty(timeout=20000);d.locator('#signalIn').fill(a.locator('#signalOut').input_value());d.locator('#answerOffer').click();expect(d.locator('#signalOut')).not_to_be_empty(timeout=20000);a.locator('#signalIn').fill(d.locator('#signalOut').input_value());a.locator('#finishAnswer').click()
 for page in pickers:expect(page.locator('#peerStatus')).to_contain_text('pinned key verified',timeout=65000)
 a.locator('#planet').select_option('Land');a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Land');expect(d.locator('#declineInvite')).to_be_enabled();d.locator('#declineInvite').click()
 for page in pickers:expect(page.locator('#receipt')).to_contain_text('declined')
 for root in roots:expect(root.locator('#friendsPlaydateReceipt')).to_be_hidden()
 a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Land');a.locator('#cancelInvite').click()
 for page in pickers:expect(page.locator('#receipt')).to_contain_text('canceled')
 for root in roots:expect(root.locator('#friendsPlaydateReceipt')).to_be_hidden()
 a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Land');d.locator('#planet').select_option('Sky');expect(d.locator('#acceptInvite')).to_be_disabled()
 for root in roots:expect(root.locator('#friendsPlaydateReceipt')).to_be_hidden()
 if block:
  d.get_by_role('button',name='Block',exact=True).click();expect(d.locator('#blocked')).to_contain_text('Blocked card ID');expect(d.locator('#incomingPanel')).to_be_hidden();expect(a.locator('#incomingPanel')).to_be_hidden(timeout=20000)
  for root in roots:expect(root.locator('#friendsPlaydateReceipt')).to_be_hidden();expect(root.locator('#play' if paused else '#pause')).to_be_visible()
  expect(d.locator('#peerFriend option')).to_have_count(1);assert not d.locator('#sendInvite').is_enabled()
  if paused:
   for root,base in zip(roots,baselines):
    exact=save_exact(root);assert exact['sha']==base['sha'] and exact['bytes']==base['bytes'],(exact,base)
   print('Both explicitly paused native checkpoints exact after signed block',flush=True)
  print(('Chromium ↔ Linux WebKit' if cross else LABEL)+': actual block during pending signed invite closed peer, suppressed both launcher advisories; generated root guests stayed in their chosen review state. No guest mutation route.',flush=True)
  if cross:other.close()
  b.close();stop.set();sys.exit(0)
 if revoke:
  roots[1].bring_to_front();roots[1].locator('#play' if paused else '#pause').click();expect(roots[1].locator('#pause' if paused else '#play')).to_be_visible()
 d.locator('#planet').select_option('Land');expect(d.locator('#acceptInvite')).to_be_enabled();d.locator('#acceptInvite').click()
 for i,(page,root) in enumerate(zip(pickers,roots)):
  expect(page.locator('#receipt')).to_contain_text('no guest transfer');expect(root.locator('#activeRom')).to_contain_text('generated-raw-cortex.bin')
  if revoke and i==1:expect(root.locator('#friendsPlaydateReceipt')).to_be_hidden();expect(root.locator('#pause' if paused else '#play')).to_be_visible()
  else:expect(root.locator('#friendsPlaydateReceipt')).to_contain_text('accepted Land invitation (declared planet only). No game linked or changed.',timeout=10000);expect(root.locator('#play' if paused else '#pause')).to_be_visible()
 if paused:
  for i,root in enumerate(roots):
   if revoke and i==1:continue
   exact=save_exact(root);assert exact['sha']==baselines[i]['sha'] and exact['bytes']==baselines[i]['bytes'],(exact,baselines[i]);expect(root.locator('#play')).to_be_visible()
  print('Actual paused native durable checkpoint digest unchanged across peer wait/decline/cancel/accept:',[(b['bytes'],b['sha']) for i,b in enumerate(baselines) if not(revoke and i==1)],flush=True)
 # The advisory is one-shot, and cleared on pause; another invitation must
 # never follow the user into a paused or different workspace.
 for root in roots:
  root.bring_to_front()
  if paused and root.locator('#play').is_visible():root.locator('#play').click()
  if root.locator('#pause').is_visible():root.locator('#pause').click()
  expect(root.locator('#friendsPlaydateReceipt')).to_be_hidden()
 a.locator('#sendInvite').click();expect(d.locator('#incomingText')).to_contain_text('Incoming Land');d.locator('#acceptInvite').click();expect(a.locator('#receipt')).to_contain_text('accepted')
 for root in roots:expect(root.locator('#friendsPlaydateReceipt')).to_be_hidden();expect(root.locator('#play')).to_be_visible()
 print(('Chromium ↔ Linux WebKit' if cross else LABEL)+': actual generated native root boot and signed pinned picker; decline/cancel/mismatch suppressed, accepted declared Land advisory only, pause clears and later accept cannot update paused root. No guest linking or stock proof. Revoked before acceptance='+str(revoke),flush=True)
 if cross:other.close()
 b.close();stop.set()
