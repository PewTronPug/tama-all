import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {registry} from './registry.mjs';

// Audit production Companion sources for browser-only radio/network dependencies.
test('Companion code contains no direct remote requests or Web Bluetooth surfaces',()=>{
 const root=new URL('./',import.meta.url);
 const modules=readdirSync(root,{recursive:true,withFileTypes:true})
  .filter(x=>x.isFile()&&x.name.endsWith('.mjs')&&!x.name.endsWith('.test.mjs')&&!x.name.startsWith('build-'));
 assert(modules.length>25);
 for(const {parentPath,name} of modules){
  const source=readFileSync(parentPath+'/'+name,'utf8');
  assert.doesNotMatch(source,/navigator\s*(?:\.\s*bluetooth|\[\s*['"]bluetooth)|\bnew\s+(?:WebSocket|EventSource|RTCPeerConnection)\s*\(|\bfetch\s*\(\s*['"`](?:https?:)?\/\//,name);
 }
});
test('all assets used for offline Companion artwork are available to the production caches',()=>{
 const root=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
 const pix=readFileSync(new URL('../tests/pix/sw.js',import.meta.url),'utf8');
 // The audited JSON files are build inventory; live views read the local JS registry.
 for(const asset of ['companion/asset-manifest.mjs','companion/art-sources.mjs',
  ...Object.keys(registry).map(id=>'device-icons/'+id+'.svg'),
  'assets/companion/ps/hardware/aikatsu-device.webp','assets/companion/friends/hardware/eu-device.webp']){
  assert(root.includes('./'+asset),asset);
  assert(pix.includes('../../'+asset),asset);
 }
});
