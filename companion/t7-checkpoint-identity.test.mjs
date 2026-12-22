import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createT7BrowserCore} from '../t7-local/t7-browser-core.mjs';
import {isT7Full} from '../t7-normal-core.mjs';
import {exportCompanionGameCheckpoint} from './game-checkpoint-export.mjs';
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const sha=async b=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',b)));
test('Tama-Go and Friends native checkpoints remain separately bound on Companion export and fresh restore',async()=>{
 // Self-generated blank firmware inputs with legal reset mapping; no guest instruction execution,
 // no copyrighted ROM/data, no stock game/card/Bump acceptance.
 const wasm=await WebAssembly.compile(await readFile(new URL('../t7-local/t7-local.wasm',import.meta.url)));
 const pairs=[];
 try{
   for(const [which,id,size,reset] of [['tamago',11,655360,0x3ffc],['friends',12,786432,0x7ffc]]){
    const bytes=new Uint8Array(size);bytes[reset+1]=0x40;
    const rom={id:which+':slot',model:which,hash:await sha(bytes),name:which};
    const core=await createT7BrowserCore({id,bytes,wasm});
    const state=(await core.save()).buffer;
    pairs.push({which,id,bytes,rom,core,state});
   }
   for(const f of pairs){
    const other=pairs.find(p=>p!==f);
    const good={id:f.rom.id,model:f.which,romHash:f.rom.hash,state:f.state};
    let row=good,current=true;const downloads=[];
    const opts={rom:f.rom,which:f.which,isCurrent:()=>current,load:async()=>row,isFull:isT7Full,deliver:s=>downloads.push(s)};
    await exportCompanionGameCheckpoint(opts);
    assert.deepEqual(new Uint8Array(downloads[0]),new Uint8Array(f.state));
    const restored=await createT7BrowserCore({id:f.id,bytes:f.bytes,wasm,checkpoint:new Uint8Array(downloads[0])});
    try{assert.deepEqual(restored.frame(),f.core.frame());assert.deepEqual(restored.battery(),f.core.battery());assert.deepEqual(await restored.save(),new Uint8Array(f.state));}finally{restored.free();}
    // The saved row's metadata can be correct while the binary belongs to the other T7 family.
    row={...good,state:other.state};
    await assert.rejects(exportCompanionGameCheckpoint(opts),/does not match|No full checkpoint/);
    await assert.rejects(createT7BrowserCore({id:f.id,bytes:f.bytes,wasm,checkpoint:new Uint8Array(other.state)}),/does not match/);
    const corrupt=f.state.slice(0);new Uint8Array(corrupt)[37]^=255;
    row={...good,state:corrupt};await assert.rejects(exportCompanionGameCheckpoint(opts),/integrity|does not match/);
    await assert.rejects(createT7BrowserCore({id:f.id,bytes:f.bytes,wasm,checkpoint:new Uint8Array(corrupt)}),/do not match/);
    row=good;let checks=0;
    await assert.rejects(exportCompanionGameCheckpoint({...opts,isCurrent:()=>++checks<3}),/slot changed/);
    assert.equal(downloads.length,1);
    assert.deepEqual(await f.core.save(),new Uint8Array(f.state));
   }
 }finally{for(const p of pairs)p.core.free();}
});
