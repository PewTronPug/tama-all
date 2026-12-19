import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';
const root=await fs.mkdtemp(path.join(os.tmpdir(),'paradise-browser-'));
await fs.cp('overlay',root,{recursive:true});
await fs.writeFile(path.join(root,'link-room.css'),'canvas{display:block}');
await fs.writeFile(path.join(root,'pocketpet_wasm.js'),`
export default async()=>{};
export class BrowserCore {
  n=0; wired=false; rx=0;
  load_paradise(){}
  width(){return 128;}
  frame(){const b=new Uint8ClampedArray(128*128*4);b[0]=this.rx;b[3]=255;return b;}
  wire_clear(){this.wired=!this.wired;return true;}
  tick(){this.n++;}
  wire_take(){return this.wired?Uint8Array.of(13):new Uint8Array(0);}
  wire_rx(b){if(b.length!==1 || b[0]!==13)throw Error('frame');this.rx=Math.min(this.rx+1,255);return true;}
  input(){} free(){}
}`);
const server=spawn('python',['browser-fixture.py',root]);
let browser;
try {
  const port=String((await once(server.stdout,'data'))[0]).trim();
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  const a=await (await browser.newContext({viewport:{width:390,height:844},isMobile:true})).newPage();
  const b=await (await browser.newContext({viewport:{width:390,height:844},isMobile:true})).newPage();
  const errors=[];const pages=[a,b];
  for(const p of pages) p.on('pageerror',e=>errors.push(e.message));
  for(const p of pages) {
    await p.goto('http://127.0.0.1:'+port+'/network.html');
    await p.locator('#file').setInputFiles({name:'synthetic.bin',mimeType:'application/octet-stream',buffer:Buffer.alloc(16777216)});
    await p.waitForFunction(()=>document.querySelector('#status').textContent==='Paradise ready.');
  }
  await a.locator('#create').click();
  const code=await a.locator('#code').inputValue();
  await b.locator('#code').fill(code);
  await a.locator('#join').click();await b.locator('#join').click();
  for(const p of pages) {
    await p.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Cable ready.'));
    await p.waitForFunction(()=>document.querySelector('#lcd').getContext('2d').getImageData(0,0,1,1).data[0]>=8);
  }
  await a.locator('#leave').click();
  await b.waitForFunction(()=>document.querySelector('#status').textContent==='Peer disconnected.');
  assert.deepEqual(errors,[]);
  console.log('Two Chromium mobile-size browser workers linked over real WebSockets, each received at least eight exact synthetic UART frames, and peer disconnect cleared the session.');
} finally {if(browser)await browser.close();server.kill();await fs.rm(root,{recursive:true,force:true});}
