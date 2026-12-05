// Standalone baseline JPEG entropy producer for a diagnostic 8-bit 4:2:2
// RGB source. It uses quantization and Huffman tables from the guest's
// already-generated header, never any bundled ROM data or persistent state.
const zig=[];
for(let sum=0;sum<15;sum++){
  const lo=Math.max(0,sum-7),hi=Math.min(7,sum);
  for(let s=lo;s<=hi;s++){
    const row=sum&1?s:sum-s,col=sum-row;
    zig.push(row*8+col);
  }
}
const matrix=Array.from({length:8},(_,u)=>Array.from({length:8},(_,x)=>
  (u===0?1/Math.SQRT2:1)/2*Math.cos((2*x+1)*u*Math.PI/16)
));
function huffmanTable(bytes,start){
 const out=new Map();
 let code=0,p=start+16;
 for(let k=0;k<16;k++){
   const n=bytes[start+k];
   if(!Number.isInteger(n)||p+n>bytes.length||code+n>1<<(k+1))throw new Error('Invalid JPEG Huffman lengths.');
   for(let j=0;j<n;j++)out.set(bytes[p++],[code++,k+1]);
   code<<=1;
 }
 return [out,p];
}
export function readBaselineHeader(data){
 if(data[0]!==255||data[1]!==216)throw new Error('Missing JPEG SOI.');
 let p=2,size=null,components=null,scan=null;
 const quant=new Map(),huff=new Map();
 while(p+3<data.length){
   if(data[p]!==255)throw new Error('Invalid JPEG header marker.');
   const mark=data[p+1],n=(data[p+2]<<8)|data[p+3],end=p+2+n;
   if(n<2||end>data.length)throw new Error('Invalid JPEG header segment.');
   const b=data.subarray(p+4,end);
   if(mark===219)for(let i=0;i<b.length;){
     const id=b[i++];
     if(id>3||i+64>b.length)throw new Error('Expected 8-bit quantization.');
     const val=b.slice(i,i+=64);
     if(val.includes(0))throw new Error('Zero quantization coefficient.');
     quant.set(id,val);
   }
   if(mark===196)for(let i=0;i<b.length;){
     const id=b[i++];
     const [codes,next]=huffmanTable(b,i);
     huff.set(id,codes);i=next;
   }
   if(mark===192){
     if(b.length!==15||b[0]!==8||b[5]!==3)throw new Error('Expected 3-channel baseline JPEG.');
     size=[(b[3]<<8)|b[4],(b[1]<<8)|b[2]];
     components=Array.from({length:3},(_,i)=>[...b.slice(6+3*i,9+3*i)]);
   }
   if(mark===221 && (b.length!==2||b[0]||b[1]))throw new Error('Restart intervals not supported by this diagnostic.');
   if(mark===218){
     if(b[0]!==3||b.length!==10||b[7]!==0||b[8]!==63||b[9]!==0)throw new Error('Expected interleaved baseline scan.');
     scan=Array.from({length:3},(_,i)=>[b[1+2*i],b[2+2*i]>>4,(b[2+2*i]&15)|16]);
     p=end;break;
   }
   p=end;
 }
 if(!size||!components||!scan||size[0]!==128||size[1]!==128 ||
    components.some(([id,sub,q],i)=>id!==i+1 || sub!==(i===0?0x21:0x11) ||
        !quant.has(q)||scan[i][0]!==id||!huff.has(scan[i][1])||!huff.has(scan[i][2])))
   throw new Error('Expected 128×128 baseline JPEG 4:2:2.');
 return {size,components,quant,huff,scan,offset:p};
}
export function encodeScanRgba(input,header) {
 const {size:[w,h],components,quant,huff,scan}=readBaselineHeader(header);
 if(input.length!==w*h*4)throw new Error('Wrong RGBA frame size.');
 const result=[]; let bucket=0,used=0;
 function bits(code,n) {
   for(let i=n-1;i>=0;i--){
     bucket=(bucket<<1)|((code>>i)&1);
     if(++used===8){
       result.push(bucket);
       if(bucket===255)result.push(0);
       used=bucket=0;
       if(result.length>32760)throw new Error('JPEG scan exceeds guest DMA buffer.');
     }
   }
 }
 function emit(table,k){
   const pair=table.get(k);
   if(!pair)throw new Error('JPEG Huffman symbol unavailable.');
   bits(...pair);
 }
 function len(v){return v===0?0:32-Math.clz32(Math.abs(v));}
 function amplitude(v,n){if(n)bits(v<0?v+(1<<n)-1:v,n);}
 const row=new Float64Array(64), block=new Float64Array(64), coeff=new Int16Array(64);
 const dc=[0,0,0];
 function convert(x,y,c) {
   const z=(y*w+x)*4,r=input[z],g=input[z+1],b=input[z+2];
   return c===0?.299*r+.587*g+.114*b-128 : c===1?-.168736*r-.331264*g+.5*b:.5*r-.418688*g-.081312*b;
 }
 function one(x,y,c){
   const q=quant.get(components[c][2]),ht0=huff.get(scan[c][1]),ht1=huff.get(scan[c][2]);
   for(let i=0;i<64;i++){
     const dx=i%8,dy=i>>3;
     block[i]=c===0?convert(x+dx,y+dy,c):(convert(x+2*dx,y+dy,c)+convert(x+2*dx+1,y+dy,c))/2;
   }
   for(let j=0;j<8;j++)for(let u=0;u<8;u++){
     let sum=0;
     for(let i=0;i<8;i++)sum+=block[j*8+i]*matrix[u][i];
     row[j*8+u]=sum;
   }
   for(let k=0;k<64;k++){
     const u=zig[k]%8,v=zig[k]>>3;
     let sum=0;
     for(let j=0;j<8;j++)sum+=row[j*8+u]*matrix[v][j];
     coeff[k]=Math.sign(sum)*Math.floor(Math.abs(sum)/q[k]+.5);
   }
   const diff=coeff[0]-dc[c];dc[c]=coeff[0];
   const nn=len(diff);emit(ht0,nn);amplitude(diff,nn);
   let zero=0;
   for(let k=1;k<64;k++){
     const v=coeff[k];
     if(!v){zero++;continue;}
     for(;zero>=16;zero-=16)emit(ht1,0xf0);
     const n=len(v);emit(ht1,zero*16+n);amplitude(v,n);zero=0;
   }
   if(zero)emit(ht1,0);
 }
 for(let y=0;y<h;y+=8)for(let x=0;x<w;x+=16){
   one(x,y,0);one(x+8,y,0);one(x,y,1);one(x,y,2);
 }
 if(used)bits((1<<(8-used))-1,8-used);
 result.push(255,217);
 return Uint8Array.from(result);
}
