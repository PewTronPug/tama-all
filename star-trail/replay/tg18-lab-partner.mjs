/* Hand-designed test graphics. Structural offsets are the observed TG18 wire format.
   Direct-inherit test; not a gene-mixing or arbitrary character editor. */
import {makeRequest,set16,set32,seal} from './tg18-replay.mjs';
const partConfigs=[
  {base:1024,pointers:16,table:256,count:14,w:32,h:32},
  {base:14416,pointers:72,table:484,count:19,w:16,h:16},
  {base:21248,pointers:148,table:488,count:11,w:12,h:12},
  {base:29184,pointers:192,table:500,count:7,w:12,h:12},
];
const colors=[0x07e0,0x0113,0x6dff,0xff20,0xffffff&0xffff];
const text=s=>Uint8Array.from([...s].flatMap(ch=>{
  const code=ch===' '?0x086c:ch==='!'?0x085c:ch==='?'?0x085d:0x08e0+ch.charCodeAt(0)-97;
  return [code>>8,code&255];
}));
function frame(w,h,pixel){
  const start=6+2*colors.length,b=new Uint8Array((start+w*h/2+3)&~3);
  b.set([w,h,colors.length,0,1,255]);const v=new DataView(b.buffer);
  colors.forEach((c,i)=>v.setUint16(6+2*i,c,false));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p=w*y+x;
    b[start+(p>>1)]|=pixel(x,y)<<((p&1)*4);
  }
  return b;
}
function body(x,y){
  const d=Math.abs(x-15)+Math.abs(y-15);
  if(d>14)return 0;
  if(d>11)return 1;
  if(y===23 && x>=12 && x<=18)return 3;
  return y<15?2:4;
}
const eye=(x,y)=>(y>=6&&y<=10&&(x===4||x===10))?1:0;
const cap=(x,y)=>(y===2&&x>=2&&x<=9)||(y>2&&y<7&&x===5)?3:0;
function character(sex,id){
  const b=new Uint8Array(32768);
  const draw=[body,eye,cap,()=>0];
  for(let i=0;i<partConfigs.length;i++){
    const p=partConfigs[i];set32(b,4*i,p.table);set16(b,p.table+2,id);
    let cursor=p.base;
    for(let j=0;j<p.count;j++){
      const f=frame(p.w,p.h,draw[i]);set32(b,p.pointers+j*4,cursor);
      b.set(f,cursor);cursor+=f.length;
    }
  }
  b[262]=sex;
  b[256+18]=50;b[256+19]=15;b[256+23]=7;b[256+28]=1;
  b.set(text('hello friend?'),256+48);
  b.set(text('star pet!'),256+108);
  return b;
}
function parent(){
  return frame(48,40,(x,y)=>{
    const u=x-8,v=y-4;
    if(((u===11||u===19)&&v>=13&&v<=16))return 1;
    return body(u,v);
  });
}
export function labProposal(visitorSex,{childSex=0,childNumber=231}={}){
  if(![0,1].includes(visitorSex)||![0,1].includes(childSex)||!Number.isInteger(childNumber)||childNumber<220||childNumber>250)
    throw Error('Invalid test partner identity');
  const b=makeRequest(22,56,39334), partner=visitorSex^1, familyOffset=33036, portraitOffset=33176;
  const name=text('star');
  b.set([12,12,12],66);b[95]=partner;b.set(name,96);
  set16(b,116,childNumber);set16(b,122,2);b[124]=4;set16(b,138,257);
  // Observed direct-inherit (not mix) selector; keep recombination disabled.
  b[160]=255;b[161]=childSex;b.set([12,12,12],162);b.fill(partner?8:0,165,173);b[173]=255;
  set32(b,204,256);set32(b,208,familyOffset);set32(b,236,portraitOffset);
  set32(b,260,1);set32(b,264,32768);b.set(character(childSex,childNumber),268);
  set32(b,familyOffset,1);set32(b,familyOffset+4,1);set32(b,familyOffset+8,128);
  set16(b,familyOffset+12,partner);set16(b,familyOffset+14,3);
  set16(b,familyOffset+80,257);set16(b,familyOffset+82,2);
  b.set(name,familyOffset+84);b.set(name,familyOffset+104);
  set32(b,portraitOffset,8);set32(b,portraitOffset+4,1);set32(b,portraitOffset+8,6144);
  const art=parent();
  b.set(art,portraitOffset+12);b.set(art,portraitOffset+12+3072);
  return seal(b);
}
