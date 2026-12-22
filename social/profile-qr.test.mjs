import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeFriendShareLink,friendQrMatrix} from './profile-qr.mjs';
import {parseFriendLink,parseCard} from './profile-store.mjs';
const user={id:'11111111-1111-4111-8111-111111111111',username:'Alice',tag:'0001',bio:'private 💜'};
test('QR uses canonical text-only selected offline card; strips invite query and private media',()=>{
 const base='https://example.test/tama-all/social/?invite=secret#old';
 const link=makeFriendShareLink({...user,avatar:'do-not-share',top:['secret']},base);
 const url=new URL(link);assert.equal(url.search,'');assert.equal(url.pathname,'/tama-all/social/');
 assert.deepEqual(parseCard(parseFriendLink(url.hash)),{...user,bio:''});assert.equal(parseCard(parseFriendLink(new URL(makeFriendShareLink(user,base,{shareBio:true})).hash)).bio,user.bio);
 const m=friendQrMatrix(link);assert(m.length>=29&&m.length<=185);
 for(let i=0;i<m.length;i++){assert.equal(m[i].length,m.length);for(let j=0;j<4;j++)assert(!m[i][j]&&!m[i][m.length-1-j]&&!m[j][i]&&!m[m.length-1-j][i]);}
 assert(m[4][4]);assert.throws(()=>friendQrMatrix(base));assert.throws(()=>makeFriendShareLink(user,'javascript:alert(1)'));
});
