"""Generated social profile media card export/import across two browser contexts."""
import io,os,json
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
 b=launch_test_browser(p,args=['--no-sandbox'])
 c=b.new_context(service_workers='block');q=b.new_context(service_workers='block');a=c.new_page();d=q.new_page()
 for page,name,tag in [(a,'Alice','1234'),(d,'Bob','2345')]:
  page.goto(origin+'/social/');page.locator('#username').fill(name);page.locator('#tag').fill(tag);page.locator('#profile button').click();expect(page.locator('#identity')).to_contain_text(name+'#'+tag)
 out=io.BytesIO();Image.new('RGB',(200,100),'red').save(out,'PNG');a.locator('#avatarFile').set_input_files({'name':'generated.png','mimeType':'image/png','buffer':out.getvalue()});
 try:expect(a.locator('#avatarPreview')).to_be_visible()
 except Exception:print('Media status:',a.locator('#mediaStatus').inner_text());raise
 a.evaluate("""async()=>{const m=await import('/social/play-observer.mjs');await m.commitPlay({session:crypto.randomUUID(),slot:'secret-local-slot',slotLabel:'secret label',model:'pix',edition:'Generated',ms:360000,lastPlayed:100000});}""")
 a.locator('#exportCard').click();expect(a.locator('#cardOut')).not_to_have_value('');assert json.loads(a.locator('#cardOut').input_value())['version']==1
 a.locator('#shareAvatar').check();a.locator('#shareTop').check();a.locator('#exportCard').click();expect(a.locator('#cardOut')).not_to_have_value('')
 card=a.locator('#cardOut').input_value();j=json.loads(card);assert j['version']==2 and j['avatar'].startswith('data:image/jpeg;base64,') and j['top']==[{'model':'pix','edition':'Generated','minutes':6}] and 'secret' not in card
 d.locator('#cardIn').fill(card);d.locator('#review').click();expect(d.locator('#reviewPanel')).to_be_visible();d.locator('#accept').click();expect(d.locator('#friends img')).to_be_visible();expect(d.locator('#friends')).to_contain_text('6 min')
 d.reload();expect(d.locator('#friends img')).to_be_visible();expect(d.locator('#friends')).to_contain_text('6 min')
 d.locator('#exportBackup').click();backup=d.locator('#backupOut').input_value();assert json.loads(backup)['friends'][0]['avatar'].startswith('data:image/jpeg')
 a.locator('#shareAvatar').uncheck();assert a.locator('#cardOut').input_value()==''
 a.locator('#shareLink').click();assert len(a.locator('#linkOut').input_value())<3000
 b.close();print(LABEL+':'+' actual v2 opt-in avatar/Top3, private default, sanitize import, cold reload, text-only link PASS.')
