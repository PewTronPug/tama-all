"""No firmware. Check all locked controls, existing Meets Studio/Star Trail entry, and keyboard navigation."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
width=int(os.getenv('QA_WIDTH','390'))
height=int(os.getenv('QA_HEIGHT','844'))
root=Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as h,sync_playwright() as p:
 Thread(target=h.serve_forever,daemon=True).start()
 base=f'http://127.0.0.1:{h.server_port}/'
 b=p.webkit.launch(executable_path=os.environ['WEBKIT_RUN'])
 c=b.new_context(viewport={'width':width,'height':height},has_touch=True,service_workers='block')
 c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
 page=c.new_page();errors=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 page.goto(base,wait_until='load')
 models=('paradise','on','ps','idl','id','fouru','fouruplus','pluscolor','smart','tamago','friends','p1','p2','pix','pixparty')
 # Harmless labels model owned stores; no valid guest checkpoints or keys are used.
 game_db='''async (seed) => {
  const r=indexedDB.open('pocketpet-browser-v1',2);
  const db=await new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const stores=['saves','keys','meta'], tx=db.transaction(stores,seed?'readwrite':'readonly'), result={};
  const committed=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error);});
  for (const k of stores) {
   const os=tx.objectStore(k);
   if(seed) for(const tag of (k==='saves'?['CCP1','4UQ1','T7P1','NOR','paradise','pix']:['sentinel']))
     os.put({id:'companion-qa-'+tag,kind:k,marker:tag,bytes:[0,127,255]});
   const all=os.getAll();all.onsuccess=()=>{result[k]=all.result;};
  }
  await committed;db.close();
  const policy=(await import('/rtc-offline-settings.mjs'));
  if (seed) for (const model of ['paradise','fouru','smart','pix','pixparty']) policy.setOfflineRtcPaused(model,'qa-slot',true);
  result.rtc=Object.keys(localStorage).filter(k=>k.startsWith('tama-all:pause-offline-rtc:')).sort().map(k=>[k,localStorage.getItem(k)]);
  const {openParadiseJournal}=await import('/paradise-resume-storage.mjs');
  const j=await openParadiseJournal('paradise:'+'0'.repeat(64));
  if(seed)await j.stage('qa-anchor',15000,new Uint8Array([17,88]));
  const row=await j.read('qa-anchor');j.close();
  result.journal=row ? {...row,state:Array.from(row.state)} : null;
  return result;
 }'''
 canaries=page.evaluate(game_db,True)
 assert len(canaries['saves'])==6 and len(canaries['rtc'])==5 and canaries['journal']
 actions=0
 for model in models:
  if model in ('pix','pixparty'):page.goto(base+f'tests/pix/?model={model}',wait_until='domcontentloaded')
  else:
   if model!=models[0]:page.locator('#backHome').click()
   page.locator(f'.device[data-model={model}]').click();page.locator('#pearl-detail-primary').click()
  panel=page.locator('#companionWorkspace');panel.locator('summary').click()
  panel.locator('.companion-body :is(button,input,h3)').first.wait_for()
  transfer=panel.get_by_role('button',name='Transfer to Game',exact=True)
  if model in ('p1','p2'):
   assert transfer.count()==0
   panel.get_by_text('Read-Only Archive',exact=True).first.wait_for()
   gen='Gen 1' if model=='p1' else 'Gen 2'
   guide=panel.locator('.companion-classic-guide')
   guide.get_by_text(gen+' care guide',exact=True).tap()
   assert guide.get_by_role('link',name='Official care instructions').get_attribute('href').endswith('Original_webmanual.pdf'+('' if model=='p1' else '#page=10'))
   assert guide.get_by_text('Respond to a skull:',exact=True).is_visible()
   assert ('direction' if model=='p1' else 'A for lower and B for higher') in guide.inner_text()
  else:
   select=panel.get_by_label('Game transfer action',exact=True)
   ids=select.locator('option').evaluate_all('(o)=>o.map(x=>x.value)')
   before=set()
   for action in ids:
    select.select_option(action)
    assert transfer.get_attribute('data-receipt-only')=='true'
    help_text=panel.locator('#companion-transfer-status').inner_text()
    assert len(help_text)>42
    before.add(help_text)
    transfer.tap()
    msg=panel.locator('.companion-lock-receipt').inner_text()
    assert 'nothing was sent.' in msg and help_text in msg and 'backups were not changed.' in msg
    actions+=1
   assert len(ids)==len(before)
   assert panel.get_by_role('button',name='Undo last Companion change').count()==0
  if model=='on':
   panel.get_by_role('button',name='Open Star Trail',exact=True).tap()
   assert page.locator('#meetsTrialPanel').is_visible()
   assert page.locator('#meetsTrialMount iframe').get_attribute('src')=='./star-trail/studio/?embedded=1'
   panel.get_by_role('button',name='Open Meets Studio',exact=True).tap()
   assert page.locator('#meetsLivePanel').is_visible() and page.locator('#meetsTrialPanel').is_hidden()
   assert page.locator('#meetsStudio [data-companion-station]').count()==1
  if model=='smart':
   selected=panel.get_by_role('button',name='Catalog / Creator',exact=True)
   selected.focus();page.keyboard.press('End')
   assert panel.get_by_role('button',name='Transfer Log').get_attribute('aria-pressed')=='true'
   panel.get_by_text('No Companion actions recorded.',exact=True).wait_for()
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
  assert page.evaluate(game_db,False)==canaries, model+' changed the synthetic game store, keyring, policy or replay journal'
  print(model+' control check passed',flush=True)
 assert actions==22 and not errors,errors
 b.close()
 print('PASS: unchanged generated game-save, keyring, metadata, RTC preference and Paradise replay-journal canaries after every workspace. No valid stock checkpoint was opened.',flush=True)
 print(f'PASS: all 15 workspaces, 22 blocked transfer receipts, 2 read-only archives, and real Meets Studio/Star Trail navigation in {width}×{height} Linux WebKit.',flush=True)
