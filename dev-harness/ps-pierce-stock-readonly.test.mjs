import {test} from 'node:test';import assert from 'node:assert/strict';
import{readFile}from'node:fs/promises';import{createHash}from'node:crypto';
import{instantiateAssertWasi}from'./assert-wasi-fixture.mjs';
import{generatedPsPierceReadFirmware}from'./s1c33-generated-ir-fixtures.mjs';
import{openPierceReadOnly,parsePierceReadOnlyReference}from'./ps-pierce-stock-readonly.mjs';
const binary=await readFile(new URL('./ps-pierce-stock-readonly.wasm',import.meta.url)),probe=await readFile(new URL('./ps-pierce-stock-probe.wasm',import.meta.url));
const hash=b=>createHash('sha256').update(b).digest('hex'),firmware=generatedPsPierceReadFirmware(),firmwareSha256=hash(firmware),media=new Uint8Array(0x40000);
media[7]=0x39;const mediaSha256=hash(media),ref={schema:'ps-original-pierce-readonly-v1',model:'ps',revision:'GENERATED',part:'generated test part',firmwareSha256,mediaSha256,jedecId:[18,52,18],idleStatus:28},json=x=>new TextEncoder().encode(JSON.stringify(x)),capture=json(ref);
const review={model:'ps',revision:'GENERATED',firmwareSha256,mediaSha256,captureSha256:hash(capture)};
async function nativeProbe(){
 assert.equal(hash(probe),'d422dff79604e89fe4b257526dbf40a8b0e994b2f6090ca7b951b16dfe55bf9c');
 const{instance:{exports:e}}=await instantiateAssertWasi(probe);e._initialize();const v=(p,n)=>new Uint8Array(e.memory.buffer,p,n);v(e.color_rom(),firmware.length).set(firmware);v(e.color_digest(),32).set(Buffer.from(firmwareSha256,'hex'));assert.equal(e.ps_stock_open(),1);return{e,v};
}
const {e,v}=await nativeProbe();assert.equal(e.ps_stock_probe_prepare(),1);const baseline=v(e.color_blob(),e.ps_stock_save()).slice();
const args={binary,firmware,media,capture,review,authorized:true,baseline,baselineSha256:hash(baseline),fixtureMode:'synthetic'};
test('SYNTHETIC TEST ONLY: original P’s actual CPU reads one authorized generated slot byte; exact detached checkpoints',async()=>{
 const g=await openPierceReadOnly(args);
 try{g.tick(100);const cp=await g.snapshot('baseline');assert(g.mount());assert(!g.mount());
  g.input(1);g.tick(100);g.input(0);g.tick(100);assert.equal(g.probe().offered,1);assert.equal(g.probe().consumed,1);assert.equal(g.probe().dataReads,1);assert(g.eject());assert(!g.mount());
  const after=await g.snapshot('post');assert.notEqual(cp.sha256,after.sha256);assert.deepEqual(await g.verifyFresh(),{baselineExact:true,displacedExact:true,browserColdReloadObserved:false,nativeMenuObserved:false,guestVerified:false,unlocks:false});
  const r=g.receipt();assert.equal(r.stamp,'SYNTHETIC TEST ONLY');assert.equal(r.mediaWrites,0);assert.equal(r.guestReads,1);assert(!r.unlocks&&!r.guestVerified);
 }finally{g.close();}
});
test('native selected data unread, WREN and overwrite fault; no post-fault checkpoint',async()=>{
 for(const mode of [0,1,2]){const{e}=await nativeProbe();assert.equal(e.ps_stock_probe(mode),1);}
});
test('independent P’s slot guard refuses changed baseline cycle or controls and wrong identity',async()=>{
 const g=await openPierceReadOnly(args);try{await g.snapshot('baseline');g.tick(100);assert(!g.mount());await g.snapshot('baseline');g.input(1);assert(!g.mount());g.input(0);await g.snapshot('baseline');assert(g.mount());await assert.rejects(g.snapshot('post'),/quiet detached/);}finally{g.close();}
 await assert.rejects(openPierceReadOnly({...args,review:{...review,model:'idl'}}),/authorized P/);
 await assert.rejects(openPierceReadOnly({...args,baselineSha256:'0'.repeat(64)}),/digest mismatch/);
 const other=baseline.slice();new DataView(other.buffer).setUint32(8,12,true);await assert.rejects(openPierceReadOnly({...args,baseline:other,baselineSha256:hash(other)}),/P’s CCP1/);
 assert.throws(()=>parsePierceReadOnlyReference(json({...ref,idleStatus:29})),/idle status/);
});
