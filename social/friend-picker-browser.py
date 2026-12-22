"""Actual local browser friend picker against self-reported generated profile cards."""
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
 b=launch_test_browser(p,args=['--no-sandbox']);c=b.new_context(service_workers='block');page=c.new_page();page.goto(origin+'/social/?playdate=1&model=paradise')
 page.locator('#username').fill('Alice');page.locator('#tag').fill('1234');page.locator('#profile button').click();expect(page.locator('#identity')).to_contain_text('Alice#1234')
 for name,id,tag,top in [('Bob','22222222-2222-4222-8222-222222222222','2222',[dict(model='paradise',edition='Land',minutes=6)]),('Carol','33333333-3333-4333-8333-333333333333','3333',[dict(model='paradise',edition='Neon Planets',minutes=2)]),('Dan','44444444-4444-4444-8444-444444444444','4444',None)]:
  card=json.dumps(dict(kind='tama-friend-card',version=2,id=id,username=name,tag=tag,bio=None,avatar=None,top=top))
  page.locator('#cardIn').fill(card);page.locator('#review').click();page.locator('#accept').click();expect(page.locator('#friends')).to_contain_text(name+'#'+tag)
 page.locator('#planet').select_option('Land');expect(page.locator('#peerFriend option')).to_have_count(4)
 expect(page.locator('#peerFriend')).to_contain_text('shared matching Paradise history');expect(page.locator('#peerFriend')).to_contain_text('Paradise history unconfirmed')
 page.locator('#matchingFriends').check();expect(page.locator('#peerFriend option')).to_have_count(2);expect(page.locator('#peerFriend')).to_contain_text('Bob#2222');expect(page.locator('#peerFriend')).not_to_contain_text('Carol#3333')
 page.locator('#peerFriend').select_option(index=1);page.locator('#reviewPeer').check()
 page.locator('#planet').select_option('Neon Planets');expect(page.locator('#peerFriend option')).to_have_count(2);expect(page.locator('#peerFriend')).to_contain_text('Carol#3333');expect(page.locator('#peerFriend')).to_have_value('');assert not page.locator('#reviewPeer').is_checked()
 page.locator('#matchingFriends').uncheck();expect(page.locator('#peerFriend option')).to_have_count(4);expect(page.locator('#matchingFriendStatus')).to_contain_text('self-reported')
 assert not page.locator('#sendInvite').is_enabled();b.close();print(LABEL+': actual private generated cards: exact declared Paradise match filter, unknown-history visible, stale selection/review clears, no connection or guest mutation.')
