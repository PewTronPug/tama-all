export const stepUs=16_000;
export class EmulationClock {
 constructor(now){this.reset(now);}
 reset(now){this.last=Math.floor(now*1000);this.debt=0;}
 advance(now,tick,hasBudget=()=>true){
   const next=Math.floor(now*1000),elapsed=next-this.last;
   this.last=next;
   if(elapsed<0||elapsed>250_000){this.debt=0;return;}
   this.debt=Math.min(3*stepUs,this.debt+elapsed);
   for(let i=0;i<3&&this.debt>0;i++){
     if(i&&!hasBudget())break;
     const chunk=Math.min(stepUs,this.debt);
     tick(chunk);this.debt-=chunk;
   }
 }
}
