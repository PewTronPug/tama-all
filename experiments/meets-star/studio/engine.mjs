import {tick, begin, awaitReady, visit, returnHome, marry, disconnect, commit, checkRecord} from '../replay/tg18-replay.mjs';
import {labProposal} from '../replay/tg18-lab-partner.mjs';

// Caller owns the original save. This engine never persists any bytes.
export class StudioEngine {
  constructor(core) { this.core=core; this.phase='home'; this.next='visit'; this.guest=null; this.held=0; }
  enabled(...phases) { if(!phases.includes(this.phase)) throw Error('Action not available now'); }
  button(mask) {
    this.enabled('home','out','waiting','out-animation','review');
    if(![1,2,4].includes(mask) || this.held) throw Error('Unsupported button');
    this.core.input(mask,0); this.held=140;
  }
  advance(ms) {
    this.enabled('home','out','waiting','out-animation','review');
    if(!Number.isSafeInteger(ms)||ms<0||ms>100)throw Error('Invalid pump step');
    const down=Math.min(ms,this.held);
    if(down){tick(this.core,down);this.held-=down;if(!this.held)this.core.input(0,0);}
    tick(this.core,ms-down);
  }
  arm() {
    this.enabled('home','out');
    begin(this.core);
    this.phase='waiting';
  }
  run(mode) {
    this.enabled('waiting');
    if(this.next==='visit'?mode!=='visit':!['return','direct-star'].includes(mode)) throw Error('Invalid command for this leg');
    if(this.held)throw Error('Wait for the button to release before starting.');
    this.phase='busy';
    try {
      awaitReady(this.core,4000);
      let result=null;
      if(mode==='visit') this.guest=visit(this.core);
      else {
        const reply=mode==='return'?returnHome(this.core,this.guest.visitor):marry(this.core,this.guest.visitor,labProposal(this.guest.visit.sex));
        const op=mode==='return'?21:22;
        const record=checkRecord(reply);
        if(reply.length!==260||record[76]!==op||record[94]!==(mode==='return'?55:57))throw Error('Unexpected final guest record');
        result=mode;
      }
      this.core.input(0,0);
      tick(this.core,250); disconnect(this.core);tick(this.core,2200);commit(this.core);
      this.next='finish';
      this.guest=mode==='visit'?this.guest:null;
      this.phase=mode==='visit'?'out-animation':'review';
      this.result=result;
    } catch {
      this.guest=null;
      this.core.meets_link_abort();
      this.phase='discard';
      throw Error('Local exchange could not be confirmed. Discard this copy; do not retry it.');
    }
  }
  confirmOut() { this.enabled('out-animation'); this.phase='out'; }
  frame() { return this.core.frame(); }
}
