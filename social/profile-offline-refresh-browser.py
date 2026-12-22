"""Actual two independent browser profiles; explicitly reviewed offline cache refresh only."""
import io,json
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from PIL import Image
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p,args=['--no-sandbox']);a=b.new_context(service_workers='block').new_page();d=b.new_context(service_workers='block').new_page()
 for page,name,tag in [(a,'Alice','1234'),(d,'Bob','2345')]:
  page.goto(origin+'/social/');page.locator('#username').fill(name);page.locator('#tag').fill(tag);page.locator('#profile button').click();expect(page.locator('#identity')).to_contain_text(name+'#'+tag)
 a.locator('#exportCard').click();expect(a.locator('#cardOut')).not_to_have_value('');original=a.locator('#cardOut').input_value()
 def paste(card):
  d.locator('#cardIn').fill(card);d.locator('#review').click()
 paste(original);expect(d.locator('#reviewPanel')).to_be_visible();d.locator('#accept').click();expect(d.locator('#friends article')).to_have_count(1)
 d.locator('#friends input').nth(0).check();d.wait_for_function("async()=>Object.values((await (await import('/social/profile-store.mjs')).localSocial()).friends)[0]?.favorite===true")
 d.locator('#friends input').nth(1).check();d.wait_for_function("async()=>Object.values((await (await import('/social/profile-store.mjs')).localSocial()).friends)[0]?.playdates===true")
 a.locator('#bio').fill('New profile content');a.locator('#profile button').click();expect(a.locator('#status')).to_contain_text('Saved locally')
 img=io.BytesIO();Image.new('RGB',(100,100),'purple').save(img,'PNG')
 a.locator('#avatarFile').set_input_files({'name':'generated.png','mimeType':'image/png','buffer':img.getvalue()});expect(a.locator('#avatarPreview')).to_be_visible()
 a.locator('#shareBio').check();a.locator('#shareAvatar').check();a.locator('#exportCard').click();expect(a.locator('#cardOut')).not_to_have_value('')
 update=a.locator('#cardOut').input_value()
 paste(update);expect(d.locator('#reviewText')).to_contain_text('Replace cached profile');expect(d.locator('#accept')).to_have_text('Update cached offline profile')
 # Cancel first: old cached data remains unchanged.
 d.locator('#decline').click();expect(d.locator('#friends img')).to_have_count(0)
 paste(update);expect(d.locator('#accept')).to_have_text('Update cached offline profile');d.locator('#accept').click();expect(d.locator('#friends')).to_contain_text('New profile content');expect(d.locator('#friends img')).to_have_count(1)
 d.reload();expect(d.locator('#friends img')).to_have_count(1);expect(d.locator('#friends')).to_contain_text('New profile content');assert d.locator('#friends input').nth(0).is_checked() and d.locator('#friends input').nth(1).is_checked()
 # Same UUID but changed display identity cannot silently retain trusted permissions.
 bad=json.loads(update);bad['username']='Impostor';paste(json.dumps(bad));expect(d.locator('#reviewPanel')).to_be_hidden();expect(d.locator('#status')).to_contain_text('identity changed')
 paste(original);expect(d.locator('#reviewPanel')).to_be_visible();d.locator('#accept').click();expect(d.locator('#friends img')).to_have_count(0);assert d.locator('#friends input').nth(1).is_checked()
 a.locator('#createIdentityKey').click();expect(a.locator('#exportPinnedCard')).to_be_enabled();a.locator('#exportPinnedCard').click();expect(a.locator('#cardOut')).not_to_have_value('');pinned=a.locator('#cardOut').input_value()
 paste(pinned);expect(d.locator('#pinReview')).to_be_visible();d.locator('#confirmPin').check();d.locator('#accept').click();expect(d.locator('#friends')).to_contain_text('Pinned public fingerprint')
 paste(update);expect(d.locator('#reviewPanel')).to_be_hidden();expect(d.locator('#status')).to_contain_text('pinned');expect(d.locator('#friends img')).to_have_count(0)
 b.close();print(LABEL+': reviewed offline refresh of existing friend, cancel and cold reload, identity unchanged, permissions retained, pinned downgrade refused PASS.')
