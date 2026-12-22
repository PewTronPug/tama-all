"""Two real separate browser contexts; generated gameplay canvases only."""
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
 b=launch_test_browser(p,args=['--no-sandbox']);c=b.new_context(service_workers='block');q=b.new_context(service_workers='block');a=c.new_page();d=q.new_page()
 for page,name,tag in [(a,'Alice','1234'),(d,'Bob','2345')]:
  page.goto(origin+'/social/');page.locator('#username').fill(name);page.locator('#tag').fill(tag);page.locator('#profile button').click();expect(page.locator('#identity')).to_contain_text(name+'#'+tag)
 a.locator('#autoCapture').check()
 for model,color,ms in [('pix','green',600000),('smart','red',480000),('paradise','blue',360000),('id','yellow',240000)]:
  assert a.evaluate("""async ([model,color,ms])=>{const {createPlayObserver,commitPlay}=await import('/social/play-observer.mjs'),{readCaptureGallery}=await import('/social/profile-media.mjs');const before=await readCaptureGallery();let t=0;const canvas=document.createElement('canvas');canvas.width=160;canvas.height=96;canvas.getContext('2d').fillStyle=color;canvas.getContext('2d').fillRect(0,0,160,96);const o=createPlayObserver({clock:()=>t,wall:()=>Date.now(),interval:1e9});const v={session:{},model,slot:'private-slot-'+model,slotLabel:'private label',edition:'Generated',active:true,canvas};o.step(v);for(let x=0;x<11000;x+=500){t+=500;o.step(v);}await o.flush();await commitPlay({session:crypto.randomUUID(),slot:'private-slot-'+model,slotLabel:'private label',model,edition:'Generated',ms,lastPlayed:Date.now()});for(let n=0;n<100;n++){const g=await readCaptureGallery();if(g.revision!==before.revision)return true;await new Promise(r=>setTimeout(r,20));}return false;}""",[model,color,ms])
 a.locator('#exportCard').click();expect(a.locator('#cardOut')).not_to_have_value('');assert json.loads(a.locator('#cardOut').input_value())['version']==1
 a.locator('#shareShowcase').check();a.locator('#exportCard').click();assert not a.locator('#cardOut').input_value()
 a.locator('#shareTop').check();a.locator('#exportCard').click();expect(a.locator('#cardOut')).not_to_have_value('')
 card=a.locator('#cardOut').input_value();j=json.loads(card);assert j['version']==4 and len(j['showcase'])==3 and [x['model'] for x in j['showcase']]==['pix','smart','paradise'] and 'private-slot-' not in card and 'private label' not in card
 # Mismatch and non-image payload rejected, no visible review.
 bad=json.loads(card);bad['showcase'][0]['model']='id';d.locator('#cardIn').fill(json.dumps(bad));d.locator('#review').click();expect(d.locator('#reviewPanel')).to_be_hidden()
 bad=json.loads(card);bad['showcase'][0]['thumbnail']='data:image/svg+xml;base64,PHN2Zz4=';d.locator('#cardIn').fill(json.dumps(bad));d.locator('#review').click();expect(d.locator('#reviewPanel')).to_be_hidden()
 d.locator('#cardIn').fill(card);d.locator('#review').click();expect(d.locator('#reviewPanel')).to_be_visible();expect(d.locator('#reviewText')).to_contain_text('3 gameplay thumbnails');d.locator('#accept').click();expect(d.locator('#friends img')).to_have_count(3);d.reload();expect(d.locator('#friends img')).to_have_count(3)
 d.locator('#exportBackup').click();backup=d.locator('#backupOut').input_value();assert len(json.loads(backup)['friends'][0]['showcase'])==3
 # Old link/QR still text-only after explicit screenshot sharing.
 a.locator('#shareLink').click();assert len(a.locator('#linkOut').input_value())<3000
 import base64
 payload=a.locator('#linkOut').input_value().split('#card=')[1];assert json.loads(base64.urlsafe_b64decode(payload+'='*((4-len(payload)%4)%4)))['version']==1
 b.close();print(LABEL+': three generated gameplay thumbnails in explicit offline v4 card, bad model/image refused, separate friend context cold reload and backup, links text-only, no slot IDs PASS.')
