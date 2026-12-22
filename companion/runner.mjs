export const badge='Synthetic Diagnostic Only — Retail Multiplayer Locked'

export function createSession({profile,guards,make,notify=()=>{},now=()=>performance.now(),timeout=30000}){
  const sessionId=crypto.randomUUID()
  const deadline=now()+timeout
  let stage='IDLE', peers=[], counts=[0,0], paused, bytes=0, reason=null, timer
  const history=['IDLE']
  const receipt=()=>Object.freeze({
    sessionId,device:profile.device,edition:profile.edition,actionType:profile.action,
    peerACyclesPaused:paused,bytesOrFramesExchanged:bytes,teardownReason:reason,
    shelfSaveUntouched:true,stage,history:[...history],receiveCounts:[...counts]
  })
  function transition(next){
    stage=next
    history.push(next)
    notify(receipt())
  }
  function close(why){
    if(reason)return receipt()
    reason=why
    clearTimeout(timer)
    for(const peer of peers)peer.abort()
    peers=[]
    transition(why==='COMPLETE'?'LCD_RENDER_COMPLETE':'DISCARDED_ON_DIVERGENCE')
    return receipt()
  }
  function check(){
    const failure=guards()||(now()>=deadline?'TIMEOUT':null)
    if(failure)throw Error(failure)
  }
  function execute(fn){
    if(reason)return receipt()
    try{check();fn()}catch(error){return close(error.message)}
    return receipt()
  }
  const normalize=frame=>typeof frame==='number'?Uint8Array.of(frame):frame
  return {
    receipt, cancel:close,
    arm(){return execute(()=>{
      if(stage!=='IDLE')throw Error('ALREADY_ARMED')
      peers.push(make(sessionId,0))
      paused=peers[0].cycles()
      timer=setTimeout(()=>close('TIMEOUT'),timeout)
      transition('WAITING_FOR_PEER')
    })},
    confirm(){return execute(()=>{
      if(stage!=='WAITING_FOR_PEER')throw Error('NOT_WAITING')
      if(peers[0].cycles()!==paused)throw Error('WAIT_CYCLE_DIVERGENCE')
      transition('EDITION_CHECK')
      profile.validate()
      peers.push(make(sessionId,1))
      transition('SCREEN_SIGNAL_SIMULATED')
      transition('SNAPSHOT_CAPTURED')
      for(const peer of peers)peer.propose(sessionId)
      for(const peer of peers)peer.commit(sessionId)
      transition('TIMED_FRAME_EXCHANGE')
    })},
    step(fault){return execute(()=>{
      if(stage!=='TIMED_FRAME_EXCHANGE'||counts[0]!==counts[1])throw Error('RECEIVE_DIVERGENCE')
      const round=counts[0]
      const frames=peers.map(peer=>normalize(peer.transmit(round)))
      for(let i=0;i<2;i++){
        check()
        const frame=frames[1-i].slice()
        if(fault==='wrong-byte'&&i===1)frame[0]^=255
        peers[i].advance(sessionId,round,frame)
        counts[i]++
        bytes+=frame.length
        if(fault==='cancel-between'&&i===0)return close('CANCELLED_WITH_DIVERGENCE')
      }
      if(counts[0]===profile.rounds)close('COMPLETE')
      else notify(receipt())
    })}
  }
}
