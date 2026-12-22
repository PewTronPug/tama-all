"""Actual service-worker first offline private push setup, no native push prompt."""
import os,socket
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL,ENGINE
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 available=True
 def log_message(self,*args):pass
 def do_GET(self):
  if self.available:return super().do_GET()
  self.connection.shutdown(socket.SHUT_RDWR);self.close_connection=True
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p);ctx=b.new_context();page=ctx.new_page();page.goto(origin+'/social/');page.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000)
 if ENGINE=='webkit':Quiet.available=False
 else:ctx.set_offline(True)
 page.goto(origin+'/social/push-setup.html');expect(page.get_by_role('heading',name='Private closed-app push test setup')).to_be_visible();expect(page.locator('#setupStatus')).to_contain_text('No subscription inspected')
 assert not page.locator('#subscribe').is_enabled() and not page.locator('#exportSubscription').is_enabled()
 assert page.evaluate('Boolean(window.TamaSocialWake)')
 print(LABEL+': actual first-offline private setup loads via installed worker and remains inert until explicit review. No push permission or delivery.',flush=True);b.close()
