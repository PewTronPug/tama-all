import {labColors} from './paradise.mjs';
export const planets=Object.freeze(['Land','Water','Sky','Neon']);
export const patterns=Object.freeze(['spots','stripe','waves']);
const shape=Object.freeze(['00011000','00111100','01111110','01111110','11111111','11111111','01111110','00111100']);
const check=(v,list)=>typeof v==='string'&&list.includes(v);
export function eggStudy({planet,first,second,pattern,name}={}){
 if(!check(planet,planets)||!check(first,Object.keys(labColors))||!check(second,Object.keys(labColors))||!check(pattern,patterns))throw Error('Choose a planet, two colors and an egg pattern.');
 if(typeof name!=='string'||!name.trim()||name.trim().length>44||/[<>]/.test(name))throw Error('Enter an observation name of up to 44 characters.');
 const row=(x,y)=>pattern==='spots'?(x+2*y)%4===0:pattern==='stripe'?y%2===0:(x+y+Math.floor(x/2))%4<2;
 const pixels=shape.map((s,y)=>Object.freeze([...s].map((on,x)=>on==='0'?null:labColors[row(x,y)?second:first])));
 const record=Object.freeze({type:'lab-study',planet,first,second,pattern,name:name.trim()});
 return Object.freeze({record,pixels:Object.freeze(pixels),mode:'fictional-local'});
}
export function validateStudy(record){
 if(Object.keys(record).sort().join()!=='first,name,pattern,planet,second,type'||record.type!=='lab-study')throw Error('Invalid local egg observation.');
 return eggStudy(record).record;
}
