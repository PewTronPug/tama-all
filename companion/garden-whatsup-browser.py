"""Paradise Garden What’s Up browser flow."""
import json
import os
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

root = Path(__file__).resolve().parent.parent
with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=root)) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.webkit.launch(executable_path=os.getenv('WEBKIT_RUN'))
        ctx = browser.new_context(accept_downloads=True, service_workers='block',
                                  viewport={'width': 390, 'height': 844}, has_touch=True)
        ctx.add_init_script("try{localStorage.setItem('tama-all-tour-v1','seen')}catch{}")
        ctx.add_init_script("""window.__moodNotes=[];
        Object.defineProperty(window,'AudioContext',{configurable:true,value:class {
          currentTime=1; destination={}; resume(){return Promise.resolve();} close(){}
          createOscillator(){return {frequency:{},connect(){},start(){window.__moodNotes.push(this.frequency.value);},stop(){if(this.onended)this.onended();}};}
          createGain(){return {connect(){},gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}}};}
        }});""")
        page = ctx.new_page()
        page.set_default_timeout(15000)
        page.goto(f'http://127.0.0.1:{server.server_port}/', wait_until='domcontentloaded')
        page.locator('.device[data-model=paradise]').click()
        page.locator('#pearl-detail-primary').click()
        panel = page.locator('#companionWorkspace')
        panel.locator('summary').click()
        def click(name):
            panel.get_by_role('button', name=name, exact=True).click()
        def snapshot():
            click('Backup')
            with page.expect_download() as downloaded:
                click('Download Companion backup')
            return json.loads(downloaded.value.path().read_text())

        baseline=snapshot()
        def start():
            click('Jobs / Garden Games')
            click('What’s Up?')
        names=['Happy','Sad','Surprised']
        def play(misses,test_sound=False):
            for row in range(4):
                assert panel.get_by_role('button',name='B · Confirm',exact=True).count()==0
                if test_sound and row==0:
                    assert page.evaluate('window.__moodNotes.length')==0
                    click('Play sound')
                    assert page.evaluate('window.__moodNotes.length')==3
                    assert panel.locator('[data-mood-clue]').count()==0
                click('Read silent clue')
                text=panel.locator('[data-mood-clue]').inner_text()
                expected=0 if 'upward' in text else 1 if 'downward' in text else 2
                selected=(expected+1)%3 if row<misses else expected
                if row%2:
                    panel.get_by_role('button',name='A · Move',exact=True).focus()
                    for _ in range(selected): page.keyboard.press('a')
                    assert panel.get_by_role('button',name=names[selected],exact=True).get_attribute('aria-pressed')=='true'
                    page.keyboard.press('b')
                else:
                    panel.get_by_role('button',name=names[selected],exact=True).tap()
                    click('B · Confirm')
        start()
        play(2,True)
        panel.get_by_text('Round over. No materials earned.',exact=False).wait_for()
        assert snapshot()==baseline
        start()
        play(1)
        panel.get_by_text('3 correct · 4/4 moods',exact=False).wait_for()
        panel.get_by_role('button',name='Claim 6 local materials').focus()
        page.keyboard.press('Enter')
        page.keyboard.press('Enter')
        panel.get_by_text('Earned 6 local materials.').wait_for()
        earned=snapshot()
        assert earned['data']['coins']==6 and len(earned['data']['log'])==1
        assert not earned['data']['log'][0]['acceptedByGuest']
        assert not earned['data']['log'][0]['persistedAfterReload']
        page.reload(wait_until='domcontentloaded')
        page.locator('.device[data-model=paradise]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        assert snapshot()==earned
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        browser.close()
print('390px Linux WPE WebKit: explicit cue scheduled three stubbed notes; silent clues, touch and A/B crossed four moods. Loss made no write; one reward reloaded.')
