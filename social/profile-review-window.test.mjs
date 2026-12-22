import {test} from 'node:test';import assert from 'node:assert/strict';
import {createProfileReviewWindow as start} from './profile-review-window.mjs';
test('review expires on monotonic elapsed, wall rewind or wall expiry and never resurrects',()=>{
 for(const [w,m] of [[-1,1],[1,60000],[60000,1],[1,-1]]){
  let wall=100000,mono=1000;const review=start({wall:()=>wall,mono:()=>mono});
  assert(review.open());wall+=w;mono+=m;assert(!review.open());wall=100001;mono=1001;assert(!review.open());assert.equal(review.remaining(),0);
 }
});
test('remaining review window does not restart; earliest deadline wins',()=>{
 let wall=10000,mono=400;const review=start({wall:()=>wall,mono:()=>mono});
 wall+=1500;mono+=2000;assert.equal(review.remaining(),58000);
 wall+=58000;mono+=57000;assert.equal(review.remaining(),500);assert(review.open());
 wall+=500;assert(!review.open());
});
