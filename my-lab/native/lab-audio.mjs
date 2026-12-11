// GPL-3.0-only. Host bridge; caller supplies genuine guest output.
const MAX_AGE_MS=85, MAX_GAIN=0.12;
export const TIMER_CLOCK_HZ=96_000_000; // My Lab guest clock; board recording parity pending.
export function pwmSignal(regs){
 const [div,period,compare]=regs;
 if(!Number.isInteger(div)||div<1||!Number.isInteger(period)||!Number.isInteger(compare)||compare<=0||compare>=period)return null;
 const hz=TIMER_CLOCK_HZ/(div*period),duty=1-compare/period;
 return Number.isFinite(hz)&&hz>=80&&hz<=9000 ? {hz,duty} : null;
}
export function pulseCoefficients(duty,harmonics){
 const real=new Float32Array(harmonics+1),imag=new Float32Array(harmonics+1);
 for(let n=1;n<=harmonics;n++)real[n]=2*Math.sin(Math.PI*n*duty)/(Math.PI*n);
 return {real,imag};
}

export class LabAudio {
  constructor({Audio=globalThis.AudioContext??globalThis.webkitAudioContext,now=()=>performance.timeOrigin+performance.now(),clock=globalThis}={}){
    Object.assign(this,{Audio,now,clock});this.generation=0;this.on=false;this.silent=true;this.volume=1;
  }
  async enable(){
    if(this.on&&this.ctx?.state==='running')return true;
    if(!this.Audio)return false;
    if(this.ctx&&this.ctx.state==='closed'){this.ctx=null;this.tone=null;}
    const serial=++this.generation;
    try{
      if(!this.ctx){
        this.ctx=new this.Audio();
        this.master=this.ctx.createGain();this.master.gain.value=0;
        this.master.connect(this.ctx.destination);
        this.tone=this.ctx.createOscillator();this.waveKey=null;
        this.tone.frequency.value=0;this.tone.connect(this.master);this.tone.start();
      }
      // Called directly by the explicit sound button's trusted gesture.
      await this.ctx.resume();
      if(serial!==this.generation||this.ctx?.state!=='running')return false;
      this.on=true;this.silent=true;
      return true;
    }catch{
      // A stopped preview may reject after a new audio session is active.
      // Let only the still-current attempt mute the bridge.
      if(serial===this.generation)this.mute();
      return false;
    }
  }
  setVolume(value){
    if(!Number.isFinite(value))return;
    this.volume=Math.max(0,Math.min(1,value));
    if(this.on&&!this.silent&&this.ctx?.state==='running'){
      this.master.gain.setTargetAtTime(MAX_GAIN*this.volume,this.ctx.currentTime,0.0015);
    }
  }
  frame({hz,duty,stamp}){
    if(!this.on||!this.ctx||this.ctx.state!=='running')return;
    const now=this.now();
    if(!Number.isFinite(stamp)||now-stamp>MAX_AGE_MS||stamp>now+32)return;
    if(!Number.isFinite(hz)||hz<80||hz>9000||!Number.isFinite(duty)||duty<=0||duty>=1){
      this.quiet();return;
    }
    this.silent=false;
    const at=this.ctx.currentTime;
    const rounded=Math.round(duty*1000)/1000;
    const harmonics=Math.max(1,Math.min(40,Math.floor(this.ctx.sampleRate*0.46/hz)));
    const key=rounded+':'+harmonics;
    if(this.waveKey!==key){
      const {real,imag}=pulseCoefficients(rounded,harmonics);
      this.tone.setPeriodicWave(this.ctx.createPeriodicWave(real,imag,{disableNormalization:true}));
      this.waveKey=key;
    }
    this.tone.frequency.setValueAtTime(hz,at);
    this.master.gain.setTargetAtTime(MAX_GAIN*this.volume,at,0.0015);

    this.clock.clearTimeout(this.timer);
    this.timer=this.clock.setTimeout(()=>this.quiet(),MAX_AGE_MS);
  }
  quiet(){
    this.clock.clearTimeout(this.timer);
    if(!this.ctx||!this.master)return;
    const at=this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(at);
    this.master.gain.setValueAtTime(0,at);
    this.silent=true;
  }
  mute(){this.generation++;this.on=false;this.quiet();}
  close(){
    this.mute();
    this.tone?.stop();this.tone?.disconnect();this.master?.disconnect();
    const ctx=this.ctx;this.ctx=null;this.master=null;this.tone=null;
    ctx?.close().catch(()=>{});
  }
}
