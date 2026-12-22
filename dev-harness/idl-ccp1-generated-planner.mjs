// Synthetic test only. The fixed identities below admit no stock or user data.
export const IDL_GENERATED_IDENTITIES=Object.freeze({
 baseline:'59fc5d2b881c2ff28d20150d9b696239fde02b1fd9b99856245321e5da2589ed',
 rom:'3019db53dbbf014dbe181c1725efb0fc7e95b6c521d181af220185105ae61d82',
 meal:'3997bdf390ba0a64d660a8583f41fdf36369bdf3075d8f97e3c51b6e8df627ae',
});
const start=60+98064, size=0x2000, at=0x590000;
const fail=reason=>{throw Error('Generated iD L planner: '+reason);};
const hex=x=>Array.from(x,b=>b.toString(16).padStart(2,'0')).join('');
const sha=async x=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',x)));
const copy=(x,n,label)=>{
 if(!(x instanceof Uint8Array)||x.length!==n)fail(label+' length or type');
 return new Uint8Array(x);
};
const view=x=>new DataView(x.buffer,x.byteOffset,x.byteLength);
const magic=(x,k)=>String.fromCharCode(...x.subarray(0,k));
function crc32(b,n){
 let v=0xffffffff;
 for(let i=0;i<n;i++){
  v^=b[i];
  for(let j=0;j<8;j++)v=(v>>>1)^((-(v&1))&0xedb88320);
 }
 return (~v)>>>0;
}
export async function planGeneratedIdlCcp1({baseline,rom,record}){
 const b=copy(baseline,start+4,'baseline');
 const r=copy(rom,0x800000,'ROM');
 const m=copy(record,0x60,'record');
 const h=view(b), f=view(m);
 if(magic(b,4)!=='CCP1'||h.getUint32(4,true)!==1||h.getUint32(8,true)!==12||
    h.getUint32(12,true)!==r.length||h.getUint32(16,true)!==98064||
    h.getUint32(20,true)!==0||h.getUint32(24,true)!==0)fail('baseline envelope');
 if(hex(b.subarray(28,60))!==IDL_GENERATED_IDENTITIES.rom)fail('baseline ROM identity');
 if(h.getUint32(start,true)!==crc32(b,start))fail('baseline CRC');
 if(magic(m,6)!=='TAMAGO'||f.getUint32(0x48)!==m.length)fail('record envelope');
 if(m[0x4e]!==0x81||m[0x50]!==2||m[0x51]!==1)fail('iD L meal route');
 let sum=0;
 for(let i=0;i<m.length-2;i++)sum+=m[i];
 if(f.getUint16(m.length-2)!==(sum&0xffff))fail('record checksum');
 const sector=r.subarray(at,at+size);
 if(sector.some(v=>v!==255))fail('generated destination not blank');
 const [bh,rh,mh]=await Promise.all([sha(b),sha(r),sha(m)]);
 if(bh!==IDL_GENERATED_IDENTITIES.baseline)fail('baseline identity');
 if(rh!==IDL_GENERATED_IDENTITIES.rom)fail('ROM identity');
 if(mh!==IDL_GENERATED_IDENTITIES.meal)fail('record identity');
 const out=new Uint8Array(start+4+size+4),v=view(out);
 out.set(b.subarray(0,start));
 v.setUint32(20,1,true);
 v.setUint32(start,at,true);
 out.set(sector,start+4);
 out.set(m,start+4);
 v.setUint32(out.length-4,crc32(out,out.length-4),true);
 return out;
}
