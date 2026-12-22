"""Actual generated Chromium adult-route/canonical link rejection; no guest or real account."""
import base64,json,os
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
 b=launch_test_browser(p,args=['--no-sandbox']);c=b.new_context(service_workers='block');a=c.new_page();a.goto(origin+'/social/')
 a.locator('#username').fill('Alice');a.locator('#tag').fill('1234');a.locator('#profile button').click();expect(a.locator('#identity')).to_contain_text('Alice#1234')
 result=a.evaluate("""async()=>{const {localSocial,cardJson}=await import('/social/profile-store.mjs');const original=await localSocial();const text=cardJson({id:crypto.randomUUID(),username:'Bob',tag:'2345',bio:''});let checks=0,blocked=false;try{await localSocial({op:{kind:'import',text},seen:original.revision,owns:()=>++checks<=2});}catch(e){blocked=e.message.includes('workspace changed');}const after=await localSocial();let opened=0;try{await localSocial({idb:{open(){opened++;throw Error('bad');}},owns:()=>false});}catch{}return {blocked,checks,opened,unchanged:JSON.stringify(original)===JSON.stringify(after)};}""")
 assert result=={'blocked':True,'checks':3,'opened':0,'unchanged':True},result
 card=dict(kind='tama-friend-card',version=2,id='22222222-2222-4222-8222-222222222222',username='Bob',tag='2345',bio=None,avatar=None,top=None)
 token=base64.urlsafe_b64encode(json.dumps(card).encode()).decode().rstrip('=')
 a.goto(origin+'/social/#card='+token);expect(a.locator('#status')).to_contain_text('text-only v1');assert a.locator('#cardIn').input_value()=='';assert '#card=' not in a.url
 a.evaluate("""()=>{localStorage.setItem('tama-all:kids-lock:v1',JSON.stringify({active:true,profile:'111111111111111111111111'}));document.querySelector('#username').value='BadName';document.querySelector('#profile').requestSubmit();}""")
 assert a.evaluate("""async()=> (await (await import('/social/profile-store.mjs')).localSocial()).profile.username""")=='Alice'
 b.close();print(LABEL+':'+' actual: revoked ownership at durable read aborts unchanged; no DB open if revoked; crafted v2 fragment rejected/removed; same-tab Kids-lock submit refused.')
