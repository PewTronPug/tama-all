// Coalesce LCD frames if the main thread cannot consume them promptly. This never
// changes emitted guest instructions, camera data, latches, or saved elapsed time.
export class PixFrameGate {
  #serial=0; #pending=0; #last=-Infinity; #forced=false;
  offer(now, force=false, periodMs=33.33){
    this.#forced ||= force;
    if(this.#pending || (!this.#forced && now-this.#last<periodMs))return 0;
    this.#last=now; this.#forced=false; return this.#pending=++this.#serial;
  }
  request(){ this.#forced=true; }
  show(id){
    if(id!==this.#pending||!id)return false;
    this.#pending=0;
    return this.#forced;
  }
}
