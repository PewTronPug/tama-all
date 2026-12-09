// Diagnostic passive bridge. No socket, no firmware processing, no packet edits.
export class Wire {
  #a;#b;#live=false;#counts=[0,0];#echo=[0,0];#tail=['',''];
  constructor(a,b){if(!a||!b||a===b)throw Error('Two independent guests required');this.#a=a;this.#b=b;}
  arm(onReady = () => {}) {
    this.disarm();
    if (!this.#a.wire_clear()) throw Error('First endpoint has no compatible emulated UART');
    onReady('lab');
    if (!this.#b.wire_clear()) throw Error('Paradise endpoint has no compatible emulated UART');
    this.#live = true;
    onReady('para');
  }
  disarm(){this.#live=false;this.#counts=[0,0];this.#echo=[0,0];this.#tail=['',''];}
  #observe(i,data){
    this.#counts[i]+=data.length;
    for(const byte of data){
      const s=(this.#tail[i]+String.fromCharCode(byte)).slice(-10);
      this.#tail[i]=s;
      if(s.endsWith('ECHO REP\r\n'))this.#echo[i]++;
    }
  }
  tick(us){
    if(!Number.isSafeInteger(us)||us<0||us>40000)throw Error('Invalid guest time step');
    for(let left=us;left;){
      const n=Math.min(left,1000);left-=n;
      this.#a.tick(n);this.#b.tick(n);
      if(!this.#live)continue;
      const a=this.#a.wire_take(), b=this.#b.wire_take();this.#observe(0,a);this.#observe(1,b);
      if(a.length&&!this.#b.wire_rx(a)||b.length&&!this.#a.wire_rx(b)){
        this.disarm();throw Error('Emulated wire saturated');
      }
    }
  }
  status(){return {attached:this.#live,tx:[...this.#counts],echoReplies:[...this.#echo]};}
}
