// Guard only the confirmed out-animation step; does not identify firmware text.
// Caller must still verify the visible I'M OUT label. No ROM-derived image data.
const LCD_BYTES=128*128*4;
export class OutScreenSettle {
  constructor() { this.reset(); }
  reset(){ this.anchor=null;this.since=0;this.last=0;this.samples=0;this.ready=false; }
  observe(rgba,guestMs){
    if(rgba.length!==LCD_BYTES||!Number.isSafeInteger(guestMs)||guestMs<0) {
      this.reset();return false;
    }
    let nonuniform=false, differences=0;
    const r=rgba[0]>>4,g=rgba[1]>>4,b=rgba[2]>>4;
    for(let i=0;i<LCD_BYTES;i+=4){
      const rr=rgba[i]>>4,gg=rgba[i+1]>>4,bb=rgba[i+2]>>4;
      nonuniform ||= rr!==r||gg!==g||bb!==b;
      if(this.anchor&&(rr!==this.anchor[i]>>4||gg!==this.anchor[i+1]>>4||bb!==this.anchor[i+2]>>4)) differences++;
    }
    if(!nonuniform){this.reset();return false;}
    if(!this.anchor||guestMs<=this.last||guestMs-this.last>260||differences>95){
      this.anchor=rgba.slice();this.since=guestMs;this.samples=0;this.ready=false;
    }
    this.last=guestMs;
    this.samples++;
    this.ready=this.samples>=8&&guestMs-this.since>=1600;
    return this.ready;
  }
}

