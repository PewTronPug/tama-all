import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dekaWheel,market,prepareFigureSwap,redeemTown,validateFinishBackup} from './devices/deka-town.mjs';
import {previewFriends} from './devices/friends.mjs';
import {classicCare} from './devices/classic-care.mjs';
import {registry} from './registry.mjs';
test('all 15 profiles are usable locally, but no guest path is verified',()=>{
 assert.equal(Object.keys(registry).length,15);
 assert.equal(Object.values(registry).filter(x=>x.available).length,15);
 assert.equal(Object.values(registry).filter(x=>x.flag==='verified-wire').length,0);
});
test('Home Deka Wheel is bounded and cannot turn figure or Friends records into market goods',()=>{
 assert.deepEqual(dekaWheel(2,.1),{points:0,won:false});
 assert.deepEqual(dekaWheel(2,.6),{points:4,won:true});
 assert.throws(()=>dekaWheel(1,.6));
 assert.throws(()=>validateFinishBackup('pluscolor',{slot:'mame',designs:[]}));
 assert.throws(()=>validateFinishBackup('pluscolor',{slot:null,designs:[{type:'deka-purchase',id:market[0].id},{type:'deka-purchase',id:market[0].id}]}));
});
test('Tama-Go slot replacement and local-only rewards reject unknown, repeat and hardware tokens',()=>{
 assert.throws(()=>prepareFigureSwap('mame','meme'),/Confirm/);
 assert.equal(prepareFigureSwap('mame','meme',true).next,'meme');
 assert.throws(()=>redeemTown('948211',[]));
 const x=redeemTown('TAMAALL-LOCAL-GARDEN',[]);
 assert.throws(()=>redeemTown(x.id,[x]),/already/);
 assert.throws(()=>validateFinishBackup('tamago',{slot:null,designs:[{type:'deka-purchase',id:market[0].id}]}));
});
test('Friends previews cannot link to 4U and Classics stay read-only with distinct references',()=>{
 assert.throws(()=>previewFriends({from:'friends',to:'fouru',kind:'text',value:'Hi'}),/Friends-only/);
 assert.throws(()=>previewFriends({from:'friends',to:'friends',kind:'points',value:20}));
 assert.throws(()=>previewFriends({from:'friends',to:'friends',kind:'text',value:'a'.repeat(25)}));
 assert.equal(previewFriends({from:'friends',to:'friends',kind:'text',value:'Hi'}).status,'preview-only');
 assert.notEqual(classicCare('p1').chart,classicCare('p2').chart);
 assert.equal(classicCare('p1',{age:2,weight:8,misses:1}).guestWrites,false);
 assert.throws(()=>classicCare('pix'));
});

test('Plus Color Pet House accepts only one local shape and an owned room',async()=>{
 const {arrangePetHouse}=await import('./devices/deka-town.mjs');
 const owned=['deka-curtain'];
 assert.throws(()=>arrangePetHouse({theme:'bogus',room:null,owned}),/theme/);
 assert.throws(()=>arrangePetHouse({theme:'moon',room:'deka-curtain',owned:[]}),/inventory/);
 assert.throws(()=>arrangePetHouse({theme:'moon',room:'deka-rice',owned:['deka-rice']}),/inventory/);
 const x=arrangePetHouse({theme:'moon',room:'deka-curtain',owned});
 const state={slot:null,designs:[x,{type:'deka-purchase',id:'deka-curtain'}]};
 validateFinishBackup('pluscolor',state);
 assert.throws(()=>validateFinishBackup('pluscolor',{slot:null,designs:[x]}));
 assert.throws(()=>validateFinishBackup('pluscolor',{slot:null,designs:[...state.designs,x]}));
 assert.throws(()=>validateFinishBackup('tamago',state),/foreign|Invalid/);
});

test('Tama-Go local Arcade maps five bounded challenges to the selected figure',async()=>{
 const {figureArcade}=await import('./devices/deka-town.mjs');
 assert.throws(()=>figureArcade(null,1));
 assert.throws(()=>figureArcade('friends',1));
 for(const [m,lookup] of Object.entries({
  mame:{'Factory gear (8 teeth)':0,'Clock gear (12 teeth)':1,'Lift gear (16 teeth)':2},
  meme:{'Rose ribbon (pink)':0,'Rain ribbon (blue)':1,'Sun ribbon (gold)':2},
  kuchi:{Peach:0,Roll:1,Lemonade:2}
 })){
  const a=figureArcade(m,42),bad=figureArcade(m,42);
  assert.equal(a.answer(42).turn,0);
  for(let i=0;i<5;i++){const n=lookup[a.view().prompt];assert.notEqual(n,undefined);a.answer(n);bad.answer((n+1)%3);}
  assert.equal(a.view().reward,5);assert.equal(a.answer(0).turn,5);assert.equal(bad.view().reward,0);
 }
});

test('Friends jewelry is strict local metadata, distinct from Bump and card backups',async()=>{
 const {styleJewelry,validateFriendsBackup}=await import('./devices/friends.mjs');
 const x=styleJewelry({base:'paper-star',band:'mint',gem:'gold'});
 validateFriendsBackup({slot:null,designs:[x]});
 assert.throws(()=>validateFriendsBackup({slot:null,designs:[x,x]}),/Duplicate/);
 assert.throws(()=>validateFriendsBackup({slot:null,designs:[{...x,packet:'a'}]}));
 assert.throws(()=>validateFriendsBackup({slot:'mame',designs:[x]}));
 assert.throws(()=>styleJewelry({...x,base:'garden-day'}));
 assert.throws(()=>styleJewelry({...x,gem:'__proto__'}));
});

test('Friends Bump drafts are optional local records, not transport payloads',async()=>{
 const {friendsBumpDraft,validateFriendsBackup,friendsDraftTitle,styleJewelry}=await import('./devices/friends.mjs');
 const args={from:'friends',to:'friends',kind:'text',value:' Hello! '};
 const message=friendsBumpDraft(args),gift=friendsBumpDraft({...args,kind:'jewelry',value:'paper-star'});
 assert.deepEqual(message,{type:'friends-bump-draft',kind:'text',value:'Hello!'});
 assert.equal(friendsDraftTitle(gift),'Paper Star Ring');
 const jewelry=styleJewelry({base:'paper-star',band:'mint',gem:'gold'});
 const check=(...designs)=>validateFriendsBackup({slot:null,designs});
 check(message,gift,jewelry);
 assert.throws(()=>friendsBumpDraft({...args,to:'fouru'}),/Friends-only/);
 assert.throws(()=>check(message,{...message,value:' Hello! '}),/Duplicate/);
 assert.throws(()=>check({...gift,bytes:[0,1]}),/Invalid/);
 assert.throws(()=>check({...gift,kind:'points'}));
 assert.throws(()=>check(...Array.from({length:21},(_,i)=>friendsBumpDraft({...args,value:'Test '+i}))),/full/);
 assert.throws(()=>validateFinishBackup('tamago',{slot:null,designs:[gift]}));
});
