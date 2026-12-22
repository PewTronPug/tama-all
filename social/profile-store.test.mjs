import {test} from 'node:test';import assert from 'node:assert/strict';
import {identity,parseCard,parseFriendLink,cardJson,cardV2Json,cardV3Json,cardV4Json,parseBackup,backupJson,reduceSocial} from './profile-store.mjs';
const id1='11111111-1111-4111-8111-111111111111',id2='22222222-2222-4222-8222-222222222222',id3='33333333-3333-4333-8333-333333333333';
const state=()=>({revision:0,profile:{id:id1,username:'Alice',tag:'1234',bio:'private'},friends:{},blocked:{}});
const bob=cardJson({id:id2,username:'Bob',tag:'2345',bio:'hello'},{shareBio:true});
test('identity exact tag, valid local label, bounded plain bio',()=>{
 assert.deepEqual(identity('Alice','0001','<b>literal</b>'),{username:'Alice',tag:'0001',bio:'<b>literal</b>'});
 for(const args of [['x','0001'],['Alice#','0001'],['Alice','123'],['Alice',1234],['Alice','1234','x'.repeat(161)],['Alice','1234','\u202e']])assert.throws(()=>identity(...args));
});
test('friend card opt-in bio only, exact schema and duplicate/collision rules',()=>{
 const s=state();assert.equal(parseCard(cardJson(s.profile)).bio,'');assert.equal(parseCard(cardJson(s.profile,{shareBio:true})).bio,'private');
 const foreign={id:id3,username:'bob',tag:'2345',bio:''};
 reduceSocial(s,{kind:'import',text:bob});assert.equal(s.friends[id2].playdates,false);
 for(const text of [bob,cardJson(foreign),cardJson(s.profile),JSON.stringify({...JSON.parse(bob),extra:true}),'x'.repeat(2049)])assert.throws(()=>reduceSocial(s,{kind:'import',text}));
 assert.throws(()=>reduceSocial(s,{kind:'profile',username:'BOB',tag:'2345',bio:''}));
});
test('block survives removal and backup restore; permissions explicit',()=>{
 const s=state();reduceSocial(s,{kind:'import',text:bob});
 assert.throws(()=>reduceSocial(s,{kind:'preferences',id:id2,favorite:true}));
 reduceSocial(s,{kind:'preferences',id:id2,favorite:true,playdates:true,gifts:false,profileVisible:false});
 let b=parseBackup(backupJson(s));assert.deepEqual(b.friends,s.friends);
 reduceSocial(s,{kind:'block',id:id2});assert.equal(s.friends[id2],undefined);
 b=parseBackup(backupJson(s));assert.equal(b.blocked[id2],true);assert.throws(()=>reduceSocial(b,{kind:'import',text:bob}));
 reduceSocial(b,{kind:'unblock',id:id2});reduceSocial(b,{kind:'import',text:bob});assert.equal(b.friends[id2].playdates,false);
 const wrong=JSON.parse(backupJson(b));wrong.friends[0].favorite='true';assert.throws(()=>parseBackup(JSON.stringify(wrong)));
});

test('share links accept canonical v1 text only and reject crafted v2 or corrupt links',()=>{
 const encode=t=>'#card='+Buffer.from(t,'utf8').toString('base64url');
 assert.equal(parseFriendLink(encode(bob)),bob);
 assert.throws(()=>parseFriendLink(encode(cardV2Json(state().profile))),/text-only v1/);
 for(const link of [encode(bob)+'=','#card=x','#card=____','#card='+('a'.repeat(3001))])assert.throws(()=>parseFriendLink(link));
});

test('reviewed text profile refresh preserves existing permissions and cached local avatar policy',()=>{
 const s=state();reduceSocial(s,{kind:'import',text:bob});reduceSocial(s,{kind:'preferences',id:id2,favorite:true,playdates:false,gifts:true,profileVisible:true});
 const update=cardV2Json({id:id2,username:'Bobby',tag:'2345',bio:'private'},{shareBio:false,top:[{model:'pix',edition:'Declared',minutes:6}]});
 reduceSocial(s,{kind:'refresh-friend',id:id2,text:update});const row=s.friends[id2];assert.deepEqual([row.id,row.username,row.bio,row.favorite,row.gifts,row.playdates,row.profileVisible,row.avatar],[id2,'Bobby','',true,true,false,true,null]);
 assert.deepEqual(row.top,[{model:'pix',edition:'Declared',minutes:6}]);assert.deepEqual(parseBackup(backupJson(s)).friends[id2],row);
 for(const text of [cardJson({id:id3,username:'Other',tag:'5555',bio:''}),cardJson({id:id2,username:'Alice',tag:'1234',bio:''}),JSON.stringify({...JSON.parse(update),slot:'secret'})]){const prior=structuredClone(s);assert.throws(()=>reduceSocial(s,{kind:'refresh-friend',id:id2,text}));assert.deepEqual(s,prior);}
 s.friends[id2].profileVisible=false;assert.throws(()=>reduceSocial(s,{kind:'refresh-friend',id:id2,text:update}));
});

test('older backups cannot downgrade or replace a locally pinned friend',async()=>{
 const {generateLocalProof}=await import('./peer-proof.mjs'),first=await generateLocalProof(),other=await generateLocalProof();
 const s=state();reduceSocial(s,{kind:'import',text:bob});const beforePin=backupJson(s);
 const card=cardV3Json({id:id2,username:'Bob',tag:'2345',bio:'hello'},first.proof);
 assert.throws(()=>reduceSocial(s,{kind:'pin-friend',text:card,pin:false}));reduceSocial(s,{kind:'pin-friend',text:card,pin:true});const exact=backupJson(s);
 reduceSocial(s,{kind:'restore',text:beforePin});assert.equal(s.friends[id2].proof.fingerprint,first.proof.fingerprint);
 const conflicted=JSON.parse(exact);conflicted.friends[0].proof=other.proof;const baseline=structuredClone(s);
 assert.throws(()=>reduceSocial(s,{kind:'restore',text:JSON.stringify(conflicted)}),/conflicts/);assert.deepEqual(s,baseline);
 reduceSocial(s,{kind:'remove',id:id2});assert.throws(()=>reduceSocial(s,{kind:'import',text:bob}),/no downgrade/);
 reduceSocial(s,{kind:'import',text:card,pin:true});assert.equal(s.friends[id2].proof.fingerprint,first.proof.fingerprint);
 const fresh=state();assert.throws(()=>reduceSocial(fresh,{kind:'restore',text:exact}),/Review each/);reduceSocial(fresh,{kind:'restore',text:exact,reviewedPins:[{id:id2,fingerprint:first.proof.fingerprint}]});assert.equal(fresh.friends[id2].proof.fingerprint,first.proof.fingerprint);
 reduceSocial(s,{kind:'forget-friend-pin',id:id2,fingerprint:first.proof.fingerprint,confirm:true});assert(!s.friends[id2].proof);
});

test('restoring old backups never resurrects blocked friends or grants permissions',()=>{
 const s=state();reduceSocial(s,{kind:'import',text:bob});
 reduceSocial(s,{kind:'preferences',id:id2,favorite:true,playdates:true,gifts:true,profileVisible:true});
 const old=backupJson(s);
 reduceSocial(s,{kind:'preferences',id:id2,favorite:true,playdates:false,gifts:true,profileVisible:false});
 reduceSocial(s,{kind:'restore',text:old});
 assert.deepEqual(['playdates','gifts','profileVisible','favorite'].map(k=>s.friends[id2][k]),[false,true,false,true]);
 reduceSocial(s,{kind:'block',id:id2});
 reduceSocial(s,{kind:'restore',text:old});assert.equal(s.blocked[id2],true);assert.equal(s.friends[id2],undefined);
 const other=state();other.profile.id=id3;other.profile.username='Carol';
 assert.throws(()=>reduceSocial(s,{kind:'restore',text:backupJson(other)}),/one owner/);assert.equal(s.blocked[id2],true);
 reduceSocial(s,{kind:'restore',text:old});assert.equal(s.blocked[id2],true);assert.equal(s.friends[id2],undefined);
 reduceSocial(s,{kind:'unblock',id:id2});reduceSocial(s,{kind:'restore',text:old});assert.equal(s.blocked[id2],undefined);
 assert.deepEqual(['playdates','gifts','profileVisible'].map(k=>s.friends[id2][k]),[false,false,false]);
 const fresh={revision:0,profile:null,friends:{},blocked:{}};reduceSocial(fresh,{kind:'restore',text:old});assert.deepEqual(['playdates','gifts','profileVisible'].map(k=>fresh.friends[id2][k]),[false,false,false]);
});

test('single-owner browser privacy prevents backup rebinding and no-profile reset',()=>{
 const s=state();reduceSocial(s,{kind:'import',text:bob});assert.equal(s.localOwnerId,id1);
 const other=state();other.profile.id=id3;other.profile.username='Carol';const baseline=structuredClone(s);
 assert.throws(()=>reduceSocial(s,{kind:'restore',text:backupJson(other)}),/one owner/);assert.deepEqual(s,baseline);
 const blank={revision:0,profile:null,friends:{},blocked:{}};assert.throws(()=>reduceSocial(s,{kind:'restore',text:backupJson(blank)}),/one owner/);assert.deepEqual(s,baseline);
 reduceSocial(blank,{kind:'restore',text:backupJson(other)});assert.equal(blank.localOwnerId,id3);
});

test('offline showcase exact model binding, no live refresh or QR media, backup round trip and block',()=>{
 const profile={id:id2,username:'Bob',tag:'2345',bio:''},top=[{model:'pix',edition:'Generated',minutes:6}];
 // Minimal generated JPEG SOF header, schema-only; actual browser re-encodes/decode tests separately.
 const b=Uint8Array.from([255,216,255,192,0,17,8,0,96,0,128,3,1,17,0,2,17,0,3,17,0,255,217,0,0]);
 const thumbnail='data:image/jpeg;base64,'+Buffer.from(b).toString('base64');
 const one={model:'pix',edition:'Generated',capturedAt:100,thumbnail},card=cardV4Json(profile,{top,showcase:[one]});
 const s=state();reduceSocial(s,{kind:'import',text:card});assert.deepEqual(s.friends[id2].showcase,[one]);assert.deepEqual(parseBackup(backupJson(s)).friends[id2],s.friends[id2]);
 reduceSocial(s,{kind:'preferences',id:id2,favorite:false,playdates:false,gifts:false,profileVisible:true});
 assert.throws(()=>reduceSocial(s,{kind:'refresh-friend',id:id2,text:card}));assert.throws(()=>parseFriendLink('#card='+Buffer.from(card).toString('base64url')));
 for(const bad of [[{...one,model:'id'}],[{...one,model:['pix']}],[one,one],[{...one,thumbnail:'https://example.org/x'}],[{...one,slot:'secret'}]])assert.throws(()=>cardV4Json(profile,{top,showcase:bad}));
 reduceSocial(s,{kind:'refresh-friend',id:id2,text:cardJson(profile)});assert.equal(s.friends[id2].showcase,undefined);
 reduceSocial(s,{kind:'block',id:id2});assert.throws(()=>reduceSocial(s,{kind:'import',text:card}));
});

test('reviewed offline refresh replaces cached data only, preserves prior permissions, refuses rename, pin and block',async()=>{
 const s=state();reduceSocial(s,{kind:'import',text:bob});
 reduceSocial(s,{kind:'preferences',id:id2,favorite:true,playdates:true,gifts:false,profileVisible:true});
 const p={id:id2,username:'Bob',tag:'2345',bio:'new text'},top=[{model:'pix',edition:'Generated',minutes:6}];
 const media=cardV2Json(p,{shareBio:true,top});
 reduceSocial(s,{kind:'refresh-offline',id:id2,text:media});
 assert.equal(s.friends[id2].bio,'new text');assert.deepEqual(s.friends[id2].top,top);
 assert.deepEqual(['favorite','playdates','gifts','profileVisible'].map(k=>s.friends[id2][k]),[true,true,false,true]);
 const before=structuredClone(s);
 assert.throws(()=>reduceSocial(s,{kind:'refresh-offline',id:id2,text:cardJson({...p,username:'Bobby'})}));assert.deepEqual(s,before);
 assert.throws(()=>reduceSocial(s,{kind:'refresh-offline',id:id2,text:cardJson({...p,id:id3})}));assert.deepEqual(s,before);
 reduceSocial(s,{kind:'refresh-offline',id:id2,text:cardJson(p)});assert.equal(s.friends[id2].top,null);assert.equal(s.friends[id2].bio,'');
 const {generateLocalProof}=await import('./peer-proof.mjs'),pinned=await generateLocalProof();
 reduceSocial(s,{kind:'pin-friend',text:cardV3Json(p,pinned.proof),pin:true});
 const pinnedState=structuredClone(s);assert.throws(()=>reduceSocial(s,{kind:'refresh-offline',id:id2,text:media}),/unpinned/);assert.deepEqual(s,pinnedState);
 reduceSocial(s,{kind:'block',id:id2});assert.throws(()=>reduceSocial(s,{kind:'refresh-offline',id:id2,text:media}));
});
