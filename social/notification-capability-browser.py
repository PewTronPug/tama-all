"""Browser capability/gesture test only. iPhone and Android profiles are not devices."""
import os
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
 b=launch_test_browser(p)
 for label,device in [('iPhone-profile','iPhone 13'),('Android-profile','Pixel 7')]:
  opts=dict(p.devices[device]);opts.pop('default_browser_type',None)
  ctx=b.new_context(**opts,service_workers='block');page=ctx.new_page()
  # Observe whether page requests permission on load; no mock grant.
  page.add_init_script("""window.requests=0;if(window.Notification?.requestPermission){const request=window.Notification.requestPermission.bind(window.Notification);window.Notification.requestPermission=(...args)=>{window.requests++;return request(...args);};}""")
  page.goto(origin+'/social/');expect(page.locator('#notificationStatus')).not_to_be_empty()
  result=page.evaluate("""async()=>{const mod=await import('/social/invite-notifications.mjs');return {cap:mod.notificationCapability(),requests:window.requests};}""")
  assert result['requests']==0,result
  if label=='iPhone-profile':
   expect(page.locator('#notificationStatus')).to_contain_text('Home Screen')
   page.locator('#enableInviteNotifications').click();expect(page.locator('#notificationStatus')).to_contain_text('Home Screen')
   assert page.evaluate('window.requests')==0
  else:
   assert 'System notifications' in page.locator('#notificationStatus').inner_text()
  print(LABEL,label, result['cap'], 'no automatic permission prompt, explicit setup/fallback checked; not a physical device')
  ctx.close()
 b.close()
