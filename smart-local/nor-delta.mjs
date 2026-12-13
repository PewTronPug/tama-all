// Local-only stock Smart save codec. No network or storage permission changes.
const IMAGE_BYTES = 16 * 1024 * 1024;
const MARK = 'GP-SPIF-HEADER--';
const LIMIT = 1 << 18;
const markAt = (source,offset) => {
  for(let i=0;i<MARK.length;i++)if(source[offset+i]!==MARK.charCodeAt(i))return false;
  return true;
};
function checkSource(source){
  if(!(source instanceof Uint8Array)||source.length!==IMAGE_BYTES)throw Error('Invalid Smart source image');
  if(markAt(source,0))return 0;
  if(markAt(source,1024))return 1024;
  throw Error('Unrecognized Smart source image');
}
export function makeDelta(source,flash,selected=null){
  const prefix=checkSource(source);
  if(!(flash instanceof Uint8Array)||flash.length!==IMAGE_BYTES)throw Error('Invalid emulated flash');
  if(selected!==null&&(!(selected instanceof Uint8Array)||selected.length!==4096))throw Error('Invalid tracked NOR pages');
  const maskAt=i=>(i+prefix<IMAGE_BYTES?source[i+prefix]:255)^flash[i];
  const walk=fn=>{
    for(let page=0;page<4096;page++){
      if(selected&&!selected[page])continue;
      for(let i=page*4096,end=i+4096;i<end;i++){
        const mask=maskAt(i);
        if(mask)fn(i,mask);
      }
    }
  };
  // Never preserve writes to the protected header or synthesize missing bytes.
  let n=0;
  walk(i=>{if(i<4096||i+prefix>=IMAGE_BYTES||++n>LIMIT)throw Error('Unsafe Smart NOR delta');});
  const result=new Uint8Array(5*n),out=new DataView(result.buffer);
  let j=0;
  walk((i,mask)=>{out.setUint32(j,i,true);result[j+4]=mask;j+=5;});
  return result;
}
export function withDelta(source,delta){
  const prefix=checkSource(source);
  if(!(delta instanceof Uint8Array)||delta.length%5||delta.length>5*LIMIT)throw Error('Malformed Smart NOR delta');
  const inView=new DataView(delta.buffer,delta.byteOffset,delta.byteLength);
  const result=source.slice();
  for(let j=0,prev=4095;j<delta.length;j+=5){
    const off=inView.getUint32(j,true),mask=delta[j+4];
    if(off<=prev||off+prefix>=IMAGE_BYTES||!mask)throw Error('Unsafe Smart NOR address');
    result[off+prefix]^=mask;prev=off;
  }
  return result;
}
export function saveRecord(romHash,delta){
  if(typeof romHash!=='string'||!(/^[\da-f]{64}$/.test(romHash)))throw Error('Smart image digest unavailable');
  if(!(delta instanceof Uint8Array)||delta.length%5||delta.length>5*LIMIT)throw Error('Malformed Smart NOR delta');
  return {version:1,romHash,delta:delta.slice()};
}
export function localReopen(source,romHash,record){
  if(!record)return source;
  if(record.version!==1||typeof romHash!=='string'||!(/^[\da-f]{64}$/.test(romHash))||romHash!==record.romHash)
    throw Error('Smart save belongs to a different image');
  return withDelta(source,record.delta);
}
