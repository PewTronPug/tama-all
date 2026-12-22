import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PIX_OFFICIAL_MISSION_REFERENCES,prepareOriginalPixMissionRaster as prepare} from './pix-official-mission-intake.mjs';
const args={model:'pix',action:'optical-reward',sourceReference:PIX_OFFICIAL_MISSION_REFERENCES[0],
 expectedImageSha256:'a'.repeat(64),localReviewAccepted:true,owns:()=>true,crop:{left:0,top:0,side:32,margin:4}};
test('blocks unknown, Party and unauthorized inputs before reading the image',async()=>{
 let read=0;
 const poison=Object.defineProperty(new Uint8Array(64),'length',{get(){read++;throw Error('not an intrinsic size');}});
 const pngBytes=poison;
 for(const override of [{model:'pixparty'},{localReviewAccepted:false},{action:'party-playdate'},
  {sourceReference:'https://tamagotchi-official.com/gb/news/02_412/?unreviewed'}]){
  await assert.rejects(prepare({...args,...override,pngBytes}),/locally reviewed original Pix/);
 }
 assert.equal(read,0);
});
test('early refuses stale session, side-effecting crop geometry and spoofed backing size',async()=>{
 let accessed=0;
 const crop={left:0,top:0,side:32,get margin(){accessed++;return 4;}};
 await assert.rejects(prepare({...args,owns:()=>false}),/canceled or changed/);
 await assert.rejects(prepare({...args,crop}),/plain reviewed crop/);
 assert.equal(accessed,0);
 const pngBytes=Object.defineProperty(new Uint8Array(8),'length',{value:16384});
 await assert.rejects(prepare({...args,pngBytes}),/bounded local PNG poster/);
});
