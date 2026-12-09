import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const [input,output]=process.argv.slice(2);
const bytes=readFileSync(input);
if(bytes.subarray(0,8).toString('hex')!=='0061736d01000000')throw Error('Bad WASM header');
let i=8;
function size(){
  let n=0;
  for(let bit=0;bit<=28;bit+=7){
    if(i>=bytes.length)throw Error('Truncated LEB');
    const b=bytes[i++];
    n+=(b&127)*2**bit;
    if(!(b&128))return n;
  }
  throw Error('Invalid LEB');
}
const keep=[bytes.subarray(0,8)];
const removed=[];
while(i<bytes.length){
  const start=i,id=bytes[i++];
  const length=size(),end=i+length;
  if(end>bytes.length)throw Error('Truncated section');
  let name='';
  if(id===0){
    const nameSize=size();
    if(i+nameSize>end)throw Error('Truncated custom name');
    name=bytes.toString('utf8',i,i+nameSize);
  }
  if(name.startsWith('.debug_'))removed.push(name);
  else keep.push(bytes.subarray(start,end));
  i=end;
}
const clean=Buffer.concat(keep);
const hash=buffer=>createHash('sha256').update(buffer).digest('hex');
const api=buffer=>{
  const module=new WebAssembly.Module(buffer);
  return [WebAssembly.Module.imports(module),WebAssembly.Module.exports(module)];
};
const sameApi=JSON.stringify(api(bytes))===JSON.stringify(api(clean));
console.log(JSON.stringify({testedHash:hash(bytes),candidateHash:hash(clean),removed,sameApi},null,2));
if(!sameApi||!removed.length)throw Error('Sanitization did not meet acceptance checks');
writeFileSync(output,clean,{flag:'wx'});
