// Synthetic test only. The fixed identities below admit no stock or user data.
export const PS_GENERATED_IDENTITIES=Object.freeze({
 baseline:'3007fbdfa220c5258fb5c63de9da02721281e24a2c3e78902cf32ab242e4f0b6',
 rom:'32af25a6e67d57a6902e5c68d06e1f9d350df9e92da1fdd1844a1f4f19fc22ff',
 meal:'053e0110b623874fbc7aca819f3844c64d06084051e49e0e10a7e7bfc4dccffb',
});
const start=60+98064, size=0x2000, at=0x5a0000;
const fail=reason=>{throw Error('Generated P’s planner: '+reason);};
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
export async function planGeneratedPsCcp1({baseline,rom,record}){
 const b=copy(baseline,start+4,'baseline');
 const r=copy(rom,0x800000,'ROM');
 const m=copy(record,0x60,'record');
 const h=view(b), f=view(m);
 if(magic(b,4)!=='CCP1'||h.getUint32(4,true)!==1||h.getUint32(8,true)!==13||
    h.getUint32(12,true)!==r.length||h.getUint32(16,true)!==98064||
    h.getUint32(20,true)!==0||h.getUint32(24,true)!==0)fail('baseline envelope');
 if(hex(b.subarray(28,60))!==PS_GENERATED_IDENTITIES.rom)fail('baseline ROM identity');
 if(h.getUint32(start,true)!==crc32(b,start))fail('baseline CRC');
 if(magic(m,6)!=='TAMAGO'||f.getUint32(0x48)!==m.length)fail('record envelope');
 let sum=0;
 for(let i=0;i<m.length-2;i++)sum+=m[i];
 if(f.getUint16(m.length-2)!==(sum&0xffff))fail('record checksum');
 const [bh,rh,mh]=await Promise.all([sha(b),sha(r),sha(m)]);
 if(bh!==PS_GENERATED_IDENTITIES.baseline)fail('baseline identity');
 if(rh!==PS_GENERATED_IDENTITIES.rom)fail('ROM identity');
 if(mh!==PS_GENERATED_IDENTITIES.meal)fail('record identity');
 const sector=r.subarray(at,at+size);
 if(sector.some(v=>v!==255))fail('generated destination not blank');
 const out=new Uint8Array(start+4+size+4),v=view(out);
 out.set(b.subarray(0,start));
 v.setUint32(20,1,true);
 v.setUint32(start,at,true);
 out.set(sector,start+4);
 out.set(m,start+4);
 v.setUint32(out.length-4,crc32(out,out.length-4),true);
 return out;
}
