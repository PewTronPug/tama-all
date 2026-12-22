// One deterministic virtual-cable slice per peer round. No wall-time catch-up
// while waiting; no guest or save bytes are logged by the transport.
const HEADER=8, LIMIT=4096, SLICE=1000;
const typedBytes=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype),'byteLength').get;
const bufferBytes=Object.getOwnPropertyDescriptor(ArrayBuffer.prototype,'byteLength').get;
export class NetWire {
  #core; #send; #closed=false; #seq=0; #waiting=false; #remote; #pulsing=false; #finishing=false;
  constructor(core, send) {
    this.#core=core; this.#send=send;
    if (core.wire_clear()!==true) throw Error('UART not available');
  }
  pulse() {
    if(this.#closed || this.#waiting || this.#pulsing || this.#finishing) return false;
    if(this.#seq===0xffffffff) return this.close('sequence exhausted');
    this.#pulsing=true;
    try {
      const result=this.#core.tick(SLICE);
      if(this.#closed)return false;
      if(result&&typeof result.then==='function')throw Error('UART tick must be synchronous');
      if(this.#closed)return false;
      const raw=this.#core.wire_take();
      if(this.#closed)return false;
      if(!(raw instanceof Uint8Array)||typedBytes.call(raw)>LIMIT) throw Error('UART output limit');
      const bytes=new Uint8Array(raw);
      const m=new Uint8Array(HEADER+bytes.length), head=new DataView(m.buffer);
      head.setUint32(0,this.#seq);head.setUint32(4,bytes.length);
      m.set(bytes,HEADER);this.#waiting=true;this.#send(m);
      if(this.#closed)return false;
      this.#finish();return !this.#closed;
    } catch(e) { return this.close(e.message); }
    finally{this.#pulsing=false;}
  }
  receive(buffer) {
    if(this.#closed) return false;
    if(!(buffer instanceof ArrayBuffer))return this.close('invalid frame size');
    const length=bufferBytes.call(buffer);
    if(length<HEADER||length>HEADER+LIMIT)return this.close('invalid frame size');
    const d=new DataView(buffer);
    if(this.#remote||d.getUint32(0)!==this.#seq||d.getUint32(4)!==length-HEADER)
      return this.close('invalid or repeated slice');
    this.#remote=new Uint8Array(buffer,HEADER).slice();return this.#finish();
  }
  #finish() {
    if(this.#closed||this.#finishing||!this.#waiting||!this.#remote) return false;
    this.#finishing=true;
    try {
      if(this.#remote.length&&this.#core.wire_rx(this.#remote)!==true) throw Error('UART receive saturated');
      if(this.#closed)return false;
      this.#remote=undefined;this.#waiting=false;++this.#seq;return true;
    } catch(e) { return this.close(e.message); }
    finally{this.#finishing=false;}
  }
  close(reason='detached') {
    if(!this.#closed) {
      this.#closed=true;this.#remote=undefined;this.#waiting=false;this.reason=reason;
      try{if(this.#core.wire_clear()!==true)throw Error('UART failed to clear');}catch(e){this.reason=String(reason)+'; discard guest: '+e.message;throw Error(this.reason);}
    }
    return false;
  }
  get completed(){return this.#seq}
  get closed(){return this.#closed}
}
