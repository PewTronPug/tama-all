import {StudioEngine} from './engine.mjs';
import {OutScreenSettle} from './lcd-settle.mjs';
import {CAPS,OP,encodeReceipt,equalDigest,hash,parseReceipt} from './replay-receipt.mjs';

const initialGeneration=core=>{
 const p=core.meets_replay_lifecycle();
 return p.length===4&&p[0]===4&&p[1]>0&&p[1]<65535&&p[2]===1&&!p[3]?p[1]:null;
};
export class ReplayTrial {
  constructor(core, identity) {
    this.engine=new StudioEngine(core);this.identity=identity;this.start=initialGeneration(core);
    this.out=new OutScreenSettle();this.outMs=0;this.elapsed=0;
    this.steps=this.start?[]:null;this.anchor=null;this.baby=null;
  }
  note(op,arg=0){
    if(!this.steps||this.anchor)return;
    if(this.steps.length>=CAPS.steps||this.elapsed>CAPS.elapsed){this.steps=null;return;}
    this.steps.push([op,arg]);
  }
  action(type,mask) {
    const e=this.engine;
    switch(type){
      case 'input':e.button(mask);if(e.phase==='out-animation'||e.phase==='review')this.steps=null;else this.note(OP.input,mask);break;
      case 'arm':e.arm();this.note(OP.arm);break;
      case 'visit':e.run('visit');this.note(OP.visit);break;
      case 'direct-star':e.run('direct-star');this.note(OP.star);break;
      case 'return':e.run('return');this.steps=null;break;
      case 'confirmOut':
        if(!this.out.ready)throw Error('Wait for the out screen to settle before confirming.');
        e.confirmOut();this.note(OP.confirm);this.out.reset();break;
      default:throw Error('Unsupported Studio action.');
    }
  }
  pump(ms) {
    this.engine.advance(ms);this.elapsed+=ms;this.note(OP.tick,ms);
    if(this.engine.phase==='out-animation')this.outMs+=ms;
  }
  observe(rgba) {
    this.note(OP.observe);
    if(this.engine.phase!=='out-animation')return false;
    const stable=this.out.observe(rgba,this.outMs);
    return stable;
  }
  // A genuine awake next-generation newborn, never a protocol ACK/opaque timer.
  prove(frame) {
    if(this.engine.phase!=='review'||this.engine.result!=='direct-star'||this.engine.held)return false;
    const c=this.engine.core,p=c.meets_replay_lifecycle();
    return this.start!==null&&p.length===4&&p[0]===1&&p[1]===this.start+1&&p[2]===1&&!p[3]&&
      frame.length===65536&&frame.some((x,i)=>i%4!==3&&x!==frame[i%4]);
  }
  capture(frame){
    if(!this.anchor&&this.steps&&this.prove(frame)){
      this.anchor={start:this.start,next:this.start+1,steps:this.steps.slice(),frame:frame.slice()};
      try{
        const state=this.engine.core.save();
        if(state instanceof Uint8Array&&state.byteLength>8388608&&state.byteLength<=41943040)
          this.baby=state.slice().buffer;
      }catch{ /* receipt remains available even if promotion is unsupported */ }
    }
  }
  get eligible(){return !!this.anchor;}
  async keepBaby(){
    if(!this.anchor||!this.baby)throw Error('Wait for a proven hatch before keeping the baby.');
    const hex=b=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join('');
    return {romHash:hex(this.identity.rom),lcdHash:hex(await hash(this.anchor.frame)),gen:this.anchor.next,state:this.baby.slice(0)};
  }
  async receipt(){
    if(!this.anchor)throw Error('No verified hatch to replay yet.');
    const {start,next,steps,frame}=this.anchor;
    return encodeReceipt({...this.identity,start,next,steps,lcd:await hash(frame)});
  }
  async restore(receipt,progress=()=>{}){
    const recipe=await parseReceipt(receipt,this.identity);
    return this.restoreChecked(recipe,progress);
  }
  async restoreChecked(recipe,progress=()=>{}){
    let frame;
    if(recipe.start!==this.start)throw Error('Replay did not begin from the verified awake adult.');
    for(const [i,[op,arg]] of recipe.steps.entries()){
      if(op===OP.tick)this.pump(arg);
      else if(op===OP.observe){frame=this.engine.frame();this.observe(frame);}
      else this.action(['','input','arm','visit','confirmOut','direct-star'][op],arg);
      if(i%64===0){progress(i,recipe.steps.length);await new Promise(resolve=>setTimeout(resolve,0));}
    }
    if(!frame||!this.prove(frame)||!equalDigest(await hash(frame),recipe.lcd))throw Error('Replay could not reproduce the verified newborn. Discard it without changing any original.');
    this.capture(frame);
  }
}
