import {test} from 'node:test';
import assert from 'node:assert/strict';
import {classicQuickGuide,classicCare,classicGrowthReference} from './devices/classic-care.mjs';

test('Original guides keep Gen 1 turn guessing and Gen 2 buttons separate',()=>{
 const one=classicQuickGuide('p1'),two=classicQuickGuide('p2');
 assert.match(one.play,/direction/);
 assert.doesNotMatch(one.play,/lower|higher/);
 assert.match(two.play,/A for lower and B for higher/);
 assert.equal(new URL(one.manual).hostname,'tamagotchi-official.com');
 assert.equal(new URL(two.manual).hash,'#page=10');
 assert.notEqual(classicCare('p1').chart,classicCare('p2').chart);
 assert(![...one.steps,...two.steps].some(s=>/guarantee|care miss threshold/i.test(s.detail)));
 assert.throws(()=>classicQuickGuide('fouru'),/Unknown/);
});

test('official Gen 1/Gen 2 lineups and charts are distinct and no numeric thresholds are invented',()=>{
 const one=classicGrowthReference('p1'),two=classicGrowthReference('p2');
 assert.deepEqual(one.characters[3].names,['Mametchi','Ginjirotchi','Maskutchi','Kuchipatchi','Nyorotchi','Tarakotchi']);
 assert.deepEqual(two.characters[3].names,['Mimitchi','Pochitchi','Zukitchi','Hashizotchi','Takotchi','Kusatchi']);
 assert.equal(one.chart,classicCare('p1').chart);assert.equal(two.chart,classicCare('p2').chart);assert.notEqual(one.chart,two.chart);
 assert.equal(one.careMissThresholds,null);assert.equal(two.careMissThresholds,null);
 assert.match(one.careThresholdStatus,/Not established for Gen 1/);assert.match(two.careThresholdStatus,/Gen 1 thresholds cannot be reused/);
 assert(one.characters.flatMap(x=>x.names).every(n=>!two.characters.flatMap(x=>x.names).includes(n)));assert.throws(()=>classicGrowthReference('pix'),/Unknown/);
});
