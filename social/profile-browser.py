"""Actual cloud Chromium, local profile-only, no real friends, firmware or permissions."""
import json,os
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
 Thread(target=server.serve_forever,daemon=True).start()
 origin='http://127.0.0.1:'+str(server.server_port)
 browser=launch_test_browser(p,args=['--no-sandbox'])
 ctx=browser.new_context(service_workers='block',viewport={'width':390,'height':844})
 page=ctx.new_page();page.goto(origin+'/social/')
 page.locator('#username').fill('Alice');page.locator('#tag').fill('1234');page.locator('#bio').fill('<b>local bio</b>');page.locator('#profile button').click();expect(page.locator('#identity')).to_contain_text('Alice#1234')
 page.locator('#exportCard').click();expect(page.locator('#cardOut')).not_to_have_value('');assert json.loads(page.locator('#cardOut').input_value())['bio']==''
 page.locator('#shareBio').check();page.locator('#exportCard').click();expect(page.locator('#cardOut')).not_to_have_value('');assert json.loads(page.locator('#cardOut').input_value())['bio']=='<b>local bio</b>';page.locator('#shareBio').uncheck();assert page.locator('#cardOut').input_value()==''
 page.locator('#shareLink').click();expect(page.locator('#linkOut')).not_to_have_value('');link=page.locator('#linkOut').input_value();assert '#card=' in link;expect(page.locator('#friendQr')).to_be_visible();expect(page.locator('#friendQrDownload')).to_have_attribute('href',__import__('re').compile('^data:image/png;base64,'));assert page.evaluate("""()=>{const c=document.querySelector('#friendQr'),ctx=c.getContext('2d');return c.width>=100&&c.width===c.height&&ctx.getImageData(0,0,1,1).data[0]===255&&ctx.getImageData(16,16,1,1).data[0]===0;}""")
 isolated=browser.new_context(service_workers='block');fresh=isolated.new_page();fresh.goto(link);expect(fresh.locator('#status')).to_contain_text('Review before adding');assert fresh.locator('#cardIn').input_value();assert fresh.locator('#friends article').count()==0;isolated.close();page.locator('#shareBio').check();expect(page.locator('#friendQr')).to_be_hidden();assert page.locator('#linkOut').input_value()=='';page.locator('#shareBio').uncheck()
 card=json.dumps(dict(kind='tama-friend-card',version=1,id='22222222-2222-4222-8222-222222222222',username='Bob',tag='2345',bio='<img onerror=alert(1)>'))
 page.locator('#cardIn').fill(card);page.locator('#review').click();expect(page.locator('#reviewText')).to_contain_text('Bob#2345');page.locator('#accept').click();expect(page.locator('#friends')).to_contain_text('Bob#2345');assert page.locator('#friends img').count()==0
 page.locator('#bio').fill('Unsubmitted draft');page.locator('#search').fill('Bob');assert page.locator('#bio').input_value()=='Unsubmitted draft';page.locator('#friends input').first.check();page.wait_for_function("async()=>Object.values((await (await import('/social/profile-store.mjs')).localSocial()).friends)[0]?.favorite===true")
 assert page.locator('#bio').input_value()=='Unsubmitted draft';page.reload();expect(page.locator('#friends')).to_contain_text('Bob#2345');expect(page.locator('#friends input').first).to_be_checked()
 page.locator('#cardIn').fill(card);page.locator('#review').click();expect(page.locator('#accept')).to_have_text('Update cached offline profile');page.locator('#accept').click();expect(page.locator('#status')).to_contain_text('Saved locally');expect(page.locator('#friends article')).to_have_count(1)
 collision=json.loads(card);collision['id']='44444444-4444-4444-8444-444444444444';page.locator('#cardIn').fill(json.dumps(collision));page.locator('#review').click();page.locator('#accept').click();expect(page.locator('#status')).to_contain_text('colliding')
 page.locator('#exportBackup').click();expect(page.locator('#backupOut')).not_to_have_value('');backup=page.locator('#backupOut').input_value();assert json.loads(backup)['friends'][0]['favorite']
 # Confirm a stale second-tab reviewed action cannot delete a newly changed row.
 stale=ctx.new_page();stale.goto(origin+'/social/');expect(stale.locator('#friends')).to_contain_text('Bob#2345');stale_remove=stale.get_by_role('button',name='Remove',exact=True).element_handle()
 page.locator('#friends input').nth(1).check();page.wait_for_function("async()=>Object.values((await (await import('/social/profile-store.mjs')).localSocial()).friends)[0]?.playdates===true")
 expect(stale.locator('#friends input').nth(1)).to_be_checked();stale_remove.evaluate('(button)=>button.click()');expect(stale.locator('#status')).to_contain_text('changed');expect(stale.locator('#friends')).to_contain_text('Bob#2345')
 page.get_by_role('button',name='Block',exact=True).click();expect(page.locator('#blocked')).to_contain_text('Blocked card ID');page.reload();expect(page.locator('#blocked')).to_contain_text('Blocked card ID')
 page.locator('#cardIn').fill(card);page.locator('#review').click();page.locator('#accept').click();expect(page.locator('#status')).to_contain_text('blocked')
 page.locator('#backupIn').fill(backup);page.locator('#reviewBackup').click();expect(page.locator('#restoreText')).to_contain_text('1 friend cards');page.locator('#restore').click();expect(page.locator('#status')).to_contain_text('Saved locally');expect(page.locator('#blocked')).to_contain_text('Blocked card ID');expect(page.locator('#friends article')).to_have_count(0)
 page.reload();expect(page.locator('#blocked')).to_contain_text('Blocked card ID')
 page.get_by_role('button',name='Unblock',exact=True).click();expect(page.locator('#blocked article')).to_have_count(0)
 page.locator('#backupIn').fill(backup);page.locator('#reviewBackup').click();page.locator('#restore').click();expect(page.locator('#friends')).to_contain_text('Bob#2345')
 page.reload();expect(page.locator('#friends input').first).to_be_checked()
 for i in (1,2,3):expect(page.locator('#friends input').nth(i)).not_to_be_checked()
 # Cross-owner backup cannot relabel this browser's playtime or captures.
 other=json.loads(backup);other['profile']['id']='33333333-3333-4333-8333-333333333333';other['profile']['username']='Other'
 page.locator('#backupIn').fill(json.dumps(other));page.locator('#reviewBackup').click();expect(page.locator('#status')).to_contain_text('one owner');expect(page.locator('#restorePanel')).to_be_hidden();expect(page.locator('#identity')).to_contain_text('Alice#1234')
 assert page.evaluate("""async text=>{const m=await import('/social/profile-store.mjs');const old=await m.localSocial();try{await m.localSocial({op:{kind:'restore',text},seen:old.revision});return false;}catch(e){return /one owner/.test(e.message)&&(await m.localSocial()).profile.id===old.profile.id;}}""",json.dumps(other))
 # New adult tabs link to friends but child lock redirects direct social page; no shelf access.
 page.goto(origin+'/');assert page.locator('#friendsMenuLink').get_attribute('href')=='./social/'
 page.goto(origin+'/tests/pix/?model=pixparty');assert page.locator('#friendsMenuLink').get_attribute('href')=='../../social/'
 assert page.evaluate("async()=> (await indexedDB.databases()).some(d=>d.name==='tama-social-v1')")
 page.evaluate("localStorage.setItem('tama-all:kids-lock:v1',JSON.stringify({active:true,profile:'111111111111111111111111'}))")
 page.goto(origin+'/social/');page.wait_for_url('**/kids/**');assert '/kids/' in page.url
 browser.close();print(LABEL+':'+' actual local profile/friends: identity, private-by-default card, literal bio, duplicate, favorite, cold reload, stale-tab refusal, block, backup/restore, entry links, direct Kids guard PASS.')
