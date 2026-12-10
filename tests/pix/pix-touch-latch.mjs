// The Pix scans/debounces A/B/C in guest time. A fast host tap can otherwise
// press and release between two guest scans, especially below realtime.
export const PIX_MIN_TOUCH_US = 90_000;
export function createPixTouchLatch() {
  let requested=0, applied=0, us=0;
  const expires=[0,0,0];
  function update() {
    let next=requested;
    for(let i=0;i<3;i++)if(us<expires[i])next|=1<<i;
    const prior=applied;applied=next;
    return prior!==next?next:null;
  }
  return {
    set(mask,touchMask=0) {
      const rising=(mask&touchMask)&~requested;
      requested=mask;
      for(let i=0;i<3;i++)if(rising&(1<<i))expires[i]=us+PIX_MIN_TOUCH_US;
      return update();
    },
    advance(elapsed) {us+=elapsed;return update();},
    clear() {requested=0;expires.fill(0);return update();},
    get mask() {return applied;},
  };
}
