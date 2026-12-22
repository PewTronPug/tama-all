"""Actual cloud browser mobile-profile layout checks, not physical iPhone/Android."""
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
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port);b=launch_test_browser(p)
 for device in ('iPhone SE','iPhone 13','Pixel 7'):
  opts=dict(p.devices[device]);opts.pop('default_browser_type',None);ctx=b.new_context(**opts,service_workers='block');page=ctx.new_page();page.goto(origin+'/social/?playdate=1&model=paradise')
  page.locator('#username').fill('GeneratedMaxLengthName01');page.locator('#tag').fill('4821');page.locator('#profile button').click();expect(page.locator('#identity')).to_contain_text('GeneratedMaxLengthName01#4821')
  page.locator('#createIdentityKey').click();expect(page.locator('#keyFingerprint')).not_to_contain_text('No local pinned identity key')
  page.locator('#shareLink').click();expect(page.locator('#friendQr')).to_be_visible()
  page.locator('summary').filter(has_text='Optional ICE server').click()
  result=page.evaluate("""()=>{const vis=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';const controls=[...document.querySelectorAll('button,summary,select,input:not([type=checkbox]),label:has(input[type=checkbox])')].filter(vis);return {viewport:document.documentElement.clientWidth,inner:innerWidth,page:document.documentElement.scrollWidth,short:controls.filter(e=>e.getBoundingClientRect().height<43.5).map(e=>[e.id||e.textContent.slice(0,35),Math.round(e.getBoundingClientRect().height)]),overflow:[...document.querySelectorAll('main *')].filter(vis).filter(e=>e.getBoundingClientRect().right>document.documentElement.clientWidth+1).map(e=>e.id||e.tagName).slice(0,12)};}""")
  print(LABEL,device,result,flush=True)
  assert result['viewport']<=opts['viewport']['width']+1 and result['inner']<=opts['viewport']['width']+1 and result['page']<=result['viewport']+1 and not result['overflow'],result
  assert not result['short'],result
  page.locator('#matchingFriends').tap();expect(page.locator('#matchingFriends')).to_be_checked()
  expect(page.locator('#notificationStatus')).not_to_be_empty()
  ctx.close()
 b.close();print(LABEL+': mobile profile, all visible controls 44px and no overflow; touch filter works. Not physical phones.')
