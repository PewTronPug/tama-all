// One deterministic virtual-cable slice per peer round. No wall-time catch-up
// while waiting; no guest or save bytes are logged by the transport.
const HEADER=8, LIMIT=4096, SLICE=1000;
export class NetWire {
  #core; #send; #closed=false; #seq=0; #waiting=false; #remote;
  constructor(core, send) {
    this.#core=core; this.#send=send;
    if (!core.wire_clear()) throw Error('UART not available');
  }
  pulse() {
    if(this.#closed || this.#waiting) return false;
    if(this.#seq===0xffffffff) return this.close('sequence exhausted');
    try {
      this.#core.tick(SLICE);
      const bytes=this.#core.wire_take();
      if(!(bytes instanceof Uint8Array)||bytes.length>LIMIT) throw Error('UART output limit');
      const m=new Uint8Array(HEADER+bytes.length), head=new DataView(m.buffer);
      head.setUint32(0,this.#seq);head.setUint32(4,bytes.length);
      m.set(bytes,HEADER);this.#waiting=true;this.#send(m);this.#finish();return true;
    } catch(e) { return this.close(e.message); }
  }
  receive(buffer) {
    if(this.#closed) return false;
    if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<HEADER||buffer.byteLength>HEADER+LIMIT)
      return this.close('invalid frame size');
    const d=new DataView(buffer);
    if(this.#remote||d.getUint32(0)!==this.#seq||d.getUint32(4)!==buffer.byteLength-HEADER)
      return this.close('invalid or repeated slice');
    this.#remote=new Uint8Array(buffer,HEADER).slice();return this.#finish();
  }
  #finish() {
    if(!this.#waiting||!this.#remote) return false;
    try {
      if(this.#remote.length&&!this.#core.wire_rx(this.#remote)) throw Error('UART receive saturated');
      this.#remote=undefined;this.#waiting=false;++this.#seq;return true;
    } catch(e) { return this.close(e.message); }
  }
  close(reason='detached') {
    if(!this.#closed) {
      this.#closed=true;this.#remote=undefined;this.#waiting=false;
      if(!this.#core.wire_clear()) throw Error('Discard guest: UART failed to clear');
    }
    this.reason=reason; return false;
  }
  get completed(){return this.#seq}
  get closed(){return this.#closed}
}
