export function pixSwipeDirection({x0,y0,x1,y1,width,gutter=0}) {
  if (![x0,y0,x1,y1,width,gutter].every(Number.isFinite)||width<=0) return 0;
  const dx=x1-x0,dy=y1-y0,limit=Math.max(24,width*0.46);
  if(Math.abs(dx)<limit||Math.abs(dy)>Math.abs(dx)*0.6||x1< -gutter||x1>width+gutter)return 0;
  return Math.sign(dx);
}
export function createPixSwipe({duration=90000,gap=400000}={}) {
  let order=[],elapsed=0,index=0,cooldown=0;
  return {
    enqueue(dir){ if(order.length||cooldown||![-1,1].includes(dir))return false;
      order=dir<0?[4,2,1]:[1,2,4]; index=0;elapsed=0;return true; },
    get mask(){return order[index]??0;},
    advance(us){
      if(!order.length){cooldown=Math.max(0,cooldown-us);return;}
      elapsed+=us;
      while(elapsed>=duration&&index<order.length){elapsed-=duration;index++;}
      if(index===order.length){order=[];index=0;cooldown=Math.max(0,gap-elapsed);}
    },
    cancel(){order=[];index=0;elapsed=0;cooldown=0;}
  };
}
