// TG18 guest flash layout cross-checked against Paramix Studio's measured
// T18Emu layout. This module writes only the running emulator's checkpoint.
const FLASH_BYTES = 0x800000, PARAM = 0x7fe000, ROOM = 0x6d0000;
const MAX_BANK = 0x10000;
const TAGS = new Map([
  [0x81010101,'meal'],[0x81010102,'snack'],[0x81042a01,'item'],[0x81042a03,'item'],
  [0x81023400,'accessory'],[0x81023500,'accessory'],[0x81071f00,'room'],
]);
const areas = {
  meal:{start:0x630000,size:0x800,n:22,skip:2,bits:0},
  snack:{start:0x630000,size:0x800,n:22,skip:2,bits:0},
  item:{start:0x680000,size:0x2000,n:24,skip:1,bits:53},
  accessory:{start:0x640000,size:0x2000,n:16,skip:0,bits:37},
};
export const meetLabels = {meal:'Meal',snack:'Snack',item:'Item',accessory:'Accessory',room:'Wallpaper',game:'Game',place:'Destination'};
const decoder = new TextDecoder();
const header = Uint8Array.of(84,65,77,65,71,79,0);
const isHeader = (b,o) => header.every((x,i)=>b[o+i]===x);
function checksum(b,n){ let sum=0; for(let i=0;i<n;i++)sum=(sum+b[i])&0xffff; return sum; }

export function parseMeetsRecord(input) {
  if (!(input instanceof Uint8Array) || input.length < 0x62 || input.length > MAX_BANK) throw Error('Not a valid MyMeets content file.');
  // Parsed data must not alias a caller-owned file or buffer.
  input=new Uint8Array(input);
  if(!isHeader(input,0))throw Error('Not a valid MyMeets content file.');
  const d = new DataView(input.buffer,input.byteOffset,input.byteLength);
  const n=d.getUint32(0x48), tag=d.getUint32(0x4e), id=d.getUint16(0x5a);
  let kind=TAGS.get(tag);
  if (!kind && (tag>>>16)===0x8101 && [1,2].includes(tag&255)) kind=(tag&255)===1?'meal':'snack';
  if (!kind && (tag>>>24)===0x94) kind=(tag>>>8&255)===0x5b?'game':'place';
  if (!kind) throw Error('This MyMeets content type isn’t supported.');
  if (!id || n<0x62 || n!==input.length || checksum(input,n-2)!==d.getUint16(n-2)) throw Error('The MyMeets file is incomplete or its checksum is invalid.');
  const officialName=decoder.decode(input.subarray(0x34,0x48)).split('\0')[0].replace(/[^\x20-\x7e]/g,'').trim();
  return {bytes:input,kind,id,name:officialName||meetLabels[kind]};
}

export function findMeetsContent(core, api) {
  const address = core.care_profile()>>>0;
  const flashBase=api.meets_flash_base?.()>>>0, ramBase=api.meets_sram_base?.()>>>0;
  const memory=api.memory.buffer;
  if (address<0xf800c000||address>0xf800f000||!flashBase||!ramBase||
      flashBase+FLASH_BYTES>memory.byteLength||ramBase+0x20000>memory.byteLength) throw Error('This Meets / On firmware’s content layout is not recognized.');
  const flash=new Uint8Array(memory,flashBase,FLASH_BYTES);
  const state=new Uint8Array(memory,ramBase+(address-0xf8000000),0x80);
  if (!flash.subarray(PARAM,PARAM+0x60).some(x=>x!==0&&x!==255) || !state.subarray(0,0x60).some(x=>x!==0&&x!==255)) throw Error('Finish setting up your pet and let the game save first.');
  return {flash,state};
}

export function planMeetsInstall(flash,state,record,copies=1) {
  const {bytes,kind,id}=parseMeetsRecord(record.bytes);
  if (flash.length!==FLASH_BYTES||state.length<0x80) throw Error('Invalid emulator storage.');
  if (!Number.isInteger(copies)||copies<1||copies>3) throw Error('Choose 1 to 3 copies.');
  const patches=[];
  // Apply only disjoint, validated writes. Each edit supports an exact rollback.
  function patch(mem,at,data){patches.push({bank:mem===flash?'flash':'state',at,before:mem.slice(at,at+data.length),data});}
  function replaceSlot(at,size){
    if (bytes.length>size) throw Error('This file is too large for the game’s slot.');
    const padded=new Uint8Array(size);padded.fill(255);padded.set(bytes);
    patch(flash,at,padded);
  }
  if (kind==='room') {
    replaceSlot(ROOM,0x4000);
    patch(flash,PARAM+0x70,Uint8Array.of(0));
    patch(state,0x70,Uint8Array.of(0));
  } else if (kind==='game'||kind==='place') {
    const banks=[0x710000,0x720000];
    const match=banks.find(o=>isHeader(flash,o)&&((flash[o+0x5a]<<8)|flash[o+0x5b])===id);
    const at=match??banks.find(o=>flash.subarray(o,o+MAX_BANK).every(v=>v===255));
    if(at===undefined)throw Error('Both download slots are occupied. This won’t overwrite another download.');
    replaceSlot(at,MAX_BANK);
  } else {
    const a=areas[kind];
    const counter=(s)=>{const i=a.bits+s;return {at:0x53+(i>>2),shift:2*(i&3)};};
    const occupied=(s)=>{const {at,shift}=counter(s);return (((state[at]|flash[PARAM+at])>>shift)&3)!==0;};
    let s=-1;
    for(let j=a.skip;j<a.n;j++){
      const at=a.start+j*a.size;
      if(isHeader(flash,at)&&((flash[at+0x5a]<<8)|flash[at+0x5b])===id){s=j;break;}
    }
    if(s<0)for(let j=a.skip;j<a.n;j++)if(!occupied(j)){s=j;break;}
    if(s<0) throw Error('There’s no free space for this kind of item.');
    replaceSlot(a.start+s*a.size,a.size);
    const {at,shift}=counter(s), mask=3<<shift;
    patch(state,at,Uint8Array.of((state[at]&~mask)|(copies<<shift)));
    patch(flash,PARAM+at,Uint8Array.of((flash[PARAM+at]&~mask)|(copies<<shift)));
  }
  return {
    apply(target={flash,state}){for(const x of patches)target[x.bank].set(x.data,x.at);},
    rollback(target={flash,state}){for(const x of patches)target[x.bank].set(x.before,x.at);},
  };
}

// Produce an independent TAMAGO wallpaper record from locally supplied RGBA
// pixels. Colors are reduced to 15 opaque BGR565 entries plus the key color.
export function makeMeetsWallpaper(rgba,label='Tama All',price=0) {
  if (rgba.length!==128*128*4||!Number.isInteger(price)||price<0||price>9999) throw Error('Use a 128 × 128 image and a price from 0 to 9,999.');
  const colors=new Map(), image=new Uint16Array(128*128);
  for(let i=0,j=0;i<rgba.length;i+=4,j++){
    const k=((rgba[i+2]>>3)<<11)|((rgba[i+1]>>2)<<5)|(rgba[i]>>3);
    image[j]=k;colors.set(k,(colors.get(k)??0)+1);
  }
  const pal=[...colors].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).map(([v])=>v).filter(v=>v!==0x07e0).slice(0,15);
  if (!pal.length) pal.push(0x07c0);
  while(pal.length<15)pal.push(pal.at(-1));
  pal.unshift(0x07e0);
  const idx=new Map();
  const n=0x222e,b=new Uint8Array(n),v=new DataView(b.buffer);
  b.set(header);v.setUint16(0x32,n);v.setUint32(0x48,n);v.setUint16(0x4c,0x0301);v.setUint32(0x4e,0x81071f00);
  const title=label.toUpperCase().replace(/[^A-Z0-9 ]/g,'').trim().slice(0,11)||'TAMA ALL';
  b.set(new TextEncoder().encode('bg19_bg6999_tama-all'),0x34);
  v.setUint16(0x5a,6999);v.setUint16(0x76,price);
  for(let i=0;i<title.length;i++){
    const c=title.charCodeAt(i);
    v.setUint16(0x5e+2*i,0x800+ (c===32?0x6c:c>=65?0xe0+c-65:0xc6+c-48));
  }
  v.setUint16(0x200,1);v.setUint16(0x202,0x2028);
  b.set([128,128,16,1,0,255],0x204);
  for(let i=0;i<pal.length;i++)v.setUint16(0x20a+2*i,pal[i]);
  function pick(c){
    if(idx.has(c))return idx.get(c);
    let closest=1,min=Infinity;
    for(let i=1;i<pal.length;i++){
      const p=pal[i],dist=((c&31)-(p&31))**2+(((c>>5&63)-(p>>5&63))/2)**2+((c>>11)-(p>>11))**2;
      if(dist<min){min=dist;closest=i;}
    }
    idx.set(c,closest);return closest;
  }
  for(let j=0;j<image.length;j+=2)b[0x22a+(j>>1)]=pick(image[j])|(pick(image[j+1])<<4);
  v.setUint16(n-2,checksum(b,n-2));
  return parseMeetsRecord(b);
}

const imageKinds={
  room:{dim:128,frames:1,tag:0x81071f00,prefix:'bg19_bg',id:6999},
  meal:{dim:24,frames:3,tag:0x81010d01,prefix:'tg19_gh',id:16601},
  snack:{dim:24,frames:3,tag:0x81010d02,prefix:'tg19_oy',id:16602},
  item:{dim:38,frames:5,tag:0x81042a01,prefix:'tg19_as',id:16603},
};
export const meetsImageSize = kind => imageKinds[kind]?.dim;
export function makeMeetsPicture(kind,rgba,name,price=0) {
  if(kind==='room')return makeMeetsWallpaper(rgba,name,price);
  const k=imageKinds[kind],dim=k?.dim;
  if(!k||rgba.length!==dim*dim*4||!Number.isInteger(price)||price<0||price>9999)throw Error('Invalid artwork or price.');
  const frames=[];
  for(let f=0;f<k.frames;f++){
    const pixels=new Uint16Array(dim*dim),freq=new Map();
    pixels.fill(0x07e0);
    for(let y=0;y<dim;y++)for(let x=0;x<dim;x++){
      if(kind!=='item'&&f&&x>=dim-Math.floor(f*dim/5)&&y>=Math.floor(dim/6))continue;
      const i=(y*dim+x)*4;
      if(rgba[i+3]<128)continue;
      let c=((rgba[i+2]>>3)<<11)|((rgba[i+1]>>2)<<5)|(rgba[i]>>3);
      if(c===0x07e0)c=0x07c0; // pure green is reserved for transparency
      pixels[y*dim+x]=c;freq.set(c,(freq.get(c)??0)+1);
    }
    if(!freq.size)throw Error('The image is transparent. Choose visible artwork.');
    const pal=[0x07e0,...[...freq].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,15).map(([v])=>v)];
    if(pal.length&1)pal.push(pal.at(-1));
    const bytes=new Uint8Array(10+pal.length*2+pixels.length/2),dv=new DataView(bytes.buffer);
    dv.setUint16(0,bytes.length-2);bytes.set([dim,dim,pal.length,1,0,255,0,0],2);
    for(let j=0;j<pal.length;j++)dv.setUint16(10+j*2,pal[j]);
    function closest(c){
      if(c===0x07e0)return 0;
      let at=1,min=Infinity;
      for(let j=1;j<pal.length;j++){
        const p=pal[j],dist=((c&31)-(p&31))**2+(((c>>5&63)-(p>>5&63))/2)**2+((c>>11)-(p>>11))**2;
        if(dist<min){min=dist;at=j;}
      }
      return at;
    }
    for(let j=0;j<pixels.length;j+=2)bytes[10+pal.length*2+(j>>1)]=closest(pixels[j])|(closest(pixels[j+1])<<4);
    frames.push(bytes);
  }
  const n=0x204+frames.reduce((total,c)=>total+c.length,0)+2,b=new Uint8Array(n),v=new DataView(b.buffer);
  b.set(header);v.setUint16(0x32,n);v.setUint32(0x48,n);v.setUint16(0x4c,0x0301);v.setUint32(0x4e,k.tag);
  const title=name.toUpperCase().replace(/[^A-Z0-9 ]/g,'').trim().slice(0,11)||'TAMA ALL';
  const id=k.id+(checksum(rgba,rgba.length)%4000);
  b.set(new TextEncoder().encode(k.prefix+id+'_tama-all').subarray(0,20),0x34);
  v.setUint16(0x5a,id);v.setUint16(0x76,price);
  for(let i=0;i<title.length;i++){
    const c=title.charCodeAt(i);
    v.setUint16(0x5e+2*i,0x800+(c===32?0x6c:c>=65?0xe0+c-65:0xc6+c-48));
  }
  if(kind==='item')b.set([0x2b,0x2b,4,0],0x78);
  v.setUint16(0x200,frames.length);
  let at=0x202;for(const bytes of frames){b.set(bytes,at);at+=bytes.length;}
  // The reference item and food records end immediately after the last frame.
  const out=b.slice(0,at+2), d=new DataView(out.buffer);
  d.setUint16(0x32,out.length);d.setUint32(0x48,out.length);
  d.setUint16(at,checksum(out,at));
  return parseMeetsRecord(out);
}

// Accept ordinary ZIP packs without extracting paths or writing files. Each
// entry is bounded to one guest slot, including during decompression.
export async function readMeetsPack(bytes) {
  if(!(bytes instanceof Uint8Array)||bytes.length>8*1024*1024)throw Error('Choose a content file or ZIP under 8 MB.');
  // The ZIP directory, local entries and payloads must be the same image
  // even while a compressed entry awaits streaming decompression.
  bytes=new Uint8Array(bytes);
  if(isHeader(bytes,0))return {records:[parseMeetsRecord(bytes)],skipped:0};
  if(bytes.length<22)throw Error('Choose a MyMeets .txt file or ZIP pack.');
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let e=bytes.length-22;
  for(;e>=Math.max(0,bytes.length-65557);e--)if(d.getUint32(e,true)===0x06054b50&&e+22+d.getUint16(e+20,true)===bytes.length)break;
  if(e<Math.max(0,bytes.length-65557)||d.getUint16(e+4,true)||d.getUint16(e+6,true))throw Error('This ZIP format isn’t supported.');
  const entries=d.getUint16(e+10,true),end=d.getUint32(e+12,true)+d.getUint32(e+16,true);
  let off=d.getUint32(e+16,true),skipped=0;const records=[];
  if(entries>150||end>e)throw Error('The ZIP is too large or damaged.');
  for(let i=0;i<entries;i++){
    if(off+46>end||d.getUint32(off,true)!==0x02014b50)throw Error('The ZIP directory is damaged.');
    const flags=d.getUint16(off+8,true),method=d.getUint16(off+10,true);
    const packed=d.getUint32(off+20,true),size=d.getUint32(off+24,true);
    const names=d.getUint16(off+28,true),extra=d.getUint16(off+30,true),comment=d.getUint16(off+32,true);
    const local=d.getUint32(off+42,true);
    if(off+46+names+extra+comment>end)throw Error('The ZIP directory is damaged.');
    const name=decoder.decode(bytes.subarray(off+46,off+46+names));
    off+=46+names+extra+comment;
    if(!/\.(txt|tamago|dlc)$/i.test(name)||name.startsWith('__MACOSX/'))continue;
    if((flags&1)||size>MAX_BANK||local+30>e||d.getUint32(local,true)!==0x04034b50){skipped++;continue;}
    const at=local+30+d.getUint16(local+26,true)+d.getUint16(local+28,true);
    if(at+packed>e){skipped++;continue;}
    try{
      let payload=bytes.subarray(at,at+packed);
      if(method===8){
        const reader=new Blob([payload]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        payload=new Uint8Array(size);let w=0;
        for(;;){
          const {value,done}=await reader.read();
          if(done)break;
          if(w+value.length>size){await reader.cancel();throw Error('ZIP entry exceeds its advertised size');}
          payload.set(value,w);w+=value.length;
        }
        if(w!==size)throw Error('Incomplete ZIP entry');
      } else if(method!==0||packed!==size)throw Error('Unsupported ZIP compression');
      const rec=parseMeetsRecord(payload);
      records.push({...rec,name:name.split('/').at(-1).replace(/\.(txt|tamago|dlc)$/i,'')});
    }catch{skipped++;}
  }
  if(!records.length)throw Error('No compatible MyMeets content files were found in this ZIP.');
  return {records,skipped};
}
