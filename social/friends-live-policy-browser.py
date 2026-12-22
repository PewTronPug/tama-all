"""Real same-origin tabs. No external peer or actual friend data."""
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
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p);ctx=b.new_context(service_workers='block');a=ctx.new_page();a.goto(origin+'/social/')
 a.locator('#username').fill('Alice');a.locator('#tag').fill('1234');a.locator('#bio').fill('Original');a.locator('#profile button').click();expect(a.locator('#identity')).to_contain_text('Alice#1234')
 card=json.dumps(dict(kind='tama-friend-card',version=1,id='22222222-2222-4222-8222-222222222222',username='Bob',tag='2345',bio='Generated friend'))
 a.locator('#cardIn').fill(card);a.locator('#review').click();a.locator('#accept').click();expect(a.locator('#friends')).to_contain_text('Bob#2345')
 d=ctx.new_page();d.goto(origin+'/social/');expect(d.locator('#friends')).to_contain_text('Bob#2345')
 expect(d.locator('#peerFriend option')).to_have_count(2);d.locator('#peerFriend').select_option(index=1);d.locator('#reviewPeer').check()
 d.locator('#bio').fill('Unsubmitted local draft');d.locator('#exportCard').click();expect(d.locator('#cardOut')).not_to_be_empty()
 a.get_by_role('button',name='Block',exact=True).click();expect(a.locator('#blocked')).to_contain_text('Blocked card ID')
 expect(d.locator('#friends')).not_to_contain_text('Bob#2345');expect(d.locator('#blocked')).to_contain_text('Blocked card ID')
 expect(d.locator('#peerFriend option')).to_have_count(1);assert not d.locator('#reviewPeer').is_checked()
 expect(d.locator('#bio')).to_have_value('Unsubmitted local draft')
 a.locator('#bio').fill('Other-tab authoritative bio');a.locator('#profile button').click();expect(a.locator('#status')).to_contain_text('Saved locally')
 expect(d.locator('#cardOut')).to_have_value('');expect(d.locator('#bio')).to_have_value('Unsubmitted local draft')
 d.locator('#profile button').click();expect(d.locator('#status')).to_contain_text('changed')
 saved=d.evaluate("async()=> (await (await import('/social/profile-store.mjs')).localSocial()).profile.bio")
 assert saved=='Other-tab authoritative bio'
 d.reload();expect(d.locator('#bio')).to_have_value('Other-tab authoritative bio');expect(d.locator('#blocked')).to_contain_text('Blocked card ID');expect(d.locator('#friends')).not_to_contain_text('Bob#2345')
 b.close();print(LABEL+': cross-tab block clears friend display, draft preserved, conflicting profile edit refused, cold reload authoritative.',flush=True)
