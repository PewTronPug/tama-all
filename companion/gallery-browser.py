"""Phone-width browser QA for the actual gallery and its allowed public-source boundaries."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
root=Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as h,sync_playwright() as p:
 Thread(target=h.serve_forever,daemon=True).start()
 base=f'http://127.0.0.1:{h.server_port}/'
 b=p.webkit.launch(executable_path=os.environ['WEBKIT_RUN'])
 c=b.new_context(viewport={'width':390,'height':844},has_touch=True,service_workers='block')
 stray=[];errors=[]
 c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else (stray.append(r.request.url),r.abort()))
 c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
 page=c.new_page()
 page.on('pageerror',lambda err:errors.append(str(err)))
 page.goto(base,wait_until='load')
 def show(model,reset=True):
  if reset:page.locator('#backHome').click()
  page.locator(f'.device[data-model={model}]').click()
  page.locator('#pearl-detail-primary').click()
  panel=page.locator('#companionWorkspace');panel.locator('summary').click()
  region=panel.get_by_role('region',name='Reference imagery')
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
  return panel,region
 for model,title,credit,photoWidth in [('ps','P’s Aikatsu! edition','MIKI Yoshihito',574),('friends','European Friends device','Cpd1009',495)]:
  panel,region=show(model,reset=model!='ps')
  button=region.get_by_role('button',name=title,exact=False)
  assert button.locator('img').evaluate('img => img.decode().then(() => img.naturalWidth)')==photoWidth
  button.tap()
  region.get_by_text(credit,exact=False).wait_for()
  assert region.get_by_role('link',name='Original photo').get_attribute('href').startswith('https://commons.wikimedia.org/')
  region.get_by_label('Artwork',exact=True).select_option('offline')
  expect(region.get_by_role('status')).to_have_text('1 result')
  region.get_by_label('Category',exact=True).select_option('hardware')
  assert region.get_by_label('Item or pack to preview').locator('option').count()==1
  region.get_by_label('Search the catalog').fill('no such result 234')
  region.get_by_text('No matches.',exact=False).wait_for()
  assert region.locator('.companion-reference-gallery').is_hidden()
  assert panel.get_by_role('button',name='Transfer to Game').get_attribute('data-receipt-only')=='true'
  print(model+': local photo, credit, find, filter, no hotlinks',flush=True)
 panel,region=show('paradise')
 region.get_by_label('Artwork',exact=True).select_option('online')
 region.get_by_label('Search the catalog').fill('Tiara')
 expect(region.get_by_role('status')).to_have_text('1 result')
 region.get_by_role('link',name='Bandai · Paradise gifts and My Lab').first.wait_for()
 region.get_by_text('Asset Needed',exact=True).click()
 region.get_by_text('assets/companion/paradise/lab-item/party-tiara.png',exact=True).wait_for()
 panel.get_by_label('Lab template').select_option('lantern')
 assert region.get_by_label('Search the catalog').input_value()==''
 assert region.get_by_label('Artwork',exact=True).input_value()=='all'
 assert region.get_by_label('Item or pack to preview').input_value()=='craft:lantern'
 assert not stray,stray
 assert not errors,errors
 # A corrupt/missing cached image must not leave a blank clickable tile or pretend it is available.
 failed_path='assets/companion/ps/hardware/aikatsu-device.webp'
 c.route(base+failed_path,lambda r:r.fulfill(status=404,body='fixture missing'))
 page.goto(base,wait_until='load')
 panel,region=show('ps',reset=False)
 region.get_by_label('Category',exact=True).select_option('hardware')
 region.get_by_text('Asset Needed',exact=True).click()
 region.get_by_text(failed_path,exact=True).wait_for()
 assert region.locator('.companion-reference-gallery').is_hidden()
 assert panel.get_by_role('button',name='Transfer to Game').get_attribute('data-receipt-only')=='true'
 assert not stray and not errors,(stray,errors)
 print('PASS: failed hardware image hides the empty tile and exposes the exact local path, with no network fallback.',flush=True)
 panel,region=show('smart')
 region.get_by_label('Category',exact=True).select_option('stock-card')
 picker=region.get_by_label('Item or pack to preview')
 assert picker.locator('option').all_text_contents()==['1996 Friends','Rainbow Friends','Sweets Friends','Pastel Friends','Melody Friends','Sanrio Characters','Pixar Friends','Gourmet Friends']
 region.get_by_label('Artwork',exact=True).select_option('offline')
 assert picker.is_disabled()
 expect(region.get_by_role('status')).to_have_text('0 results')
 region.get_by_label('Artwork',exact=True).select_option('online')
 expect(region.get_by_role('status')).to_have_text('8 results')
 picker.select_option('stock-card:pastel-friends')
 assert region.locator('.companion-reference-result a').get_attribute('href')=='https://toy.bandai.co.jp/ja/topics/01_17214/'
 for ident,num in [('melody-friends','17211'),('sanrio-characters','17338'),('pixar-friends','17739'),('gourmet-friends','17155')]:
  picker.select_option('stock-card:'+ident)
  assert region.locator('.companion-reference-result a').get_attribute('href').endswith('01_'+num+'/')
  assert not panel.locator('select').filter(has=panel.locator(f'option[value="{ident}"]')).count()
 assert region.locator('.companion-reference-gallery').is_hidden()
 assert panel.get_by_role('button',name='Transfer to Game').get_attribute('data-receipt-only')=='true'
 assert not stray and not errors,(stray,errors)
 print('PASS: artwork filters and all eight Smart stock references, no card slot payload or remote images.',flush=True)
 c.unroute(base+failed_path)
 panel,region=show('ps')
 region.get_by_label('Category',exact=True).select_option('pierce')
 region.get_by_label('Item or pack to preview').select_option('pierce:miraculize')
 assert region.locator('.companion-reference-result a').get_attribute('href').endswith('4543112764607000')
 assert panel.get_by_role('button',name='Transfer to Game').get_attribute('data-receipt-only')=='true'
 panel,region=show('tamago')
 region.get_by_label('Category',exact=True).select_option('figure')
 for key,number in [('mame','101'),('meme','110'),('kuchi','120')]:
  region.get_by_label('Item or pack to preview').select_option('figure:'+key)
  ref=region.locator('.companion-reference-result a')
  assert ref.inner_text().endswith('#'+number)
  assert ref.get_attribute('href').startswith('https://www.tamatalk.com/')
 assert panel.get_by_role('button',name='Transfer to Game').get_attribute('data-receipt-only')=='true'
 assert not stray and not errors,(stray,errors)
 print('PASS: Miracrise and three full-size Tama-Go figure references are online only, not guest installs.',flush=True)
 b.close()
 print('PASS: 390px Linux WebKit official reference, two locally licensed photos, no remote assets or JavaScript errors.',flush=True)
