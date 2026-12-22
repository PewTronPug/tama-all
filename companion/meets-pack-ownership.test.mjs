import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync} from 'node:zlib';
import {makeMeetsWallpaper,readMeetsPack,parseMeetsRecord} from '../meets-content.mjs';
const make=(value,name)=>makeMeetsWallpaper(new Uint8Array(128*128*4).fill(value),name).bytes;
// Minimal generated ZIP with two legitimate local records, first deflated and
// second stored. No external files or firmware, only authored pixels.
function zip(records){
 const local=[],central=[],payloadOffsets=[];let offset=0;
 for(let i=0;i<records.length;i++){
  const raw=records[i],name=Buffer.from('item'+i+'.txt'),method=i===0?8:0,payload=method?deflateRawSync(raw):Buffer.from(raw);
  let crc=0xffffffff;for(const b of raw){crc^=b;for(let j=0;j<8;j++)crc=(crc>>>1)^((-(crc&1))&0xedb88320);}
  crc=(~crc)>>>0;
  const l=Buffer.alloc(30);l.writeUInt32LE(0x04034b50);l.writeUInt16LE(20,4);l.writeUInt16LE(method,8);l.writeUInt32LE(crc,14);l.writeUInt32LE(payload.length,18);l.writeUInt32LE(raw.length,22);l.writeUInt16LE(name.length,26);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(method,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(payload.length,20);c.writeUInt32LE(raw.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(offset,42);
  payloadOffsets.push(offset+l.length+name.length);local.push(l,name,payload);central.push(c,name);offset+=l.length+name.length+payload.length;
 }
 const directory=Buffer.concat(central),e=Buffer.alloc(22);
 e.writeUInt32LE(0x06054b50);e.writeUInt16LE(records.length,8);e.writeUInt16LE(records.length,10);e.writeUInt32LE(directory.length,12);e.writeUInt32LE(offset,16);
 return {bytes:new Uint8Array(Buffer.concat([...local,directory,e])),payloadOffsets};
}
test('raw parsed content never aliases mutable caller bytes',async()=>{
 const original=make(255,'Original'),input=new Uint8Array(original);
 const parsed=parseMeetsRecord(input),pending=readMeetsPack(input);input.fill(0);
 assert.deepEqual(parsed.bytes,original);
 assert.deepEqual((await pending).records[0].bytes,original);
});
test('ZIP directory and later records stay bound to the original input during asynchronous decompression',async()=>{
 const first=make(255,'First'),second=make(64,'Second'),other=make(180,'Changed');
 const {bytes,payloadOffsets}=zip([first,second]),pending=readMeetsPack(bytes);
 bytes.set(other,payloadOffsets[1]); // while first entry awaits stream read
 const result=await pending;assert.equal(result.skipped,0);assert.equal(result.records.length,2);
 assert.deepEqual(result.records[0].bytes,first);
 assert.deepEqual(result.records[1].bytes,second);
});
