import {assertParadiseReady} from '../devices/paradise.mjs'

export const paradiseProfiles=Object.freeze({
  'diagnostic/paradise/gift/1':'Send Item',
  'diagnostic/paradise/playdate/1':'Playdate',
  'diagnostic/paradise/food/1':'Send Food',
  'diagnostic/paradise/lab/1':'Lab Invite'
})
export const uartFrame=(tag,seq)=>Uint8Array.of(tag,seq+1,tag^(seq+1))

// One bounded slot in each direction. A port must represent a disposable core.
// Only validated guest ticks reach the port. Network arrival never ticks it.
export function createUartBridge({epoch,expected,core,report=()=>{},now=()=>performance.now()}){
  let phase='waiting',seq=0,tx=null,rx=null,disposed=false
  const deadline=now()+30000
  function abort(){
    if(disposed)return
    disposed=true
    phase='closed'
    tx=rx=null
    core.discard()
  }
  function verify(ok,reason='FRAME_REJECTED'){
    if(!disposed&&now()>=deadline){abort();throw Error('TIMEOUT')}
    if(!ok||disposed){abort();throw Error(reason)}
  }
  function readiness(){
    try{assertParadiseReady(expected,core.readiness())}
    catch(error){abort();throw error}
  }
  readiness()
  const paused=core.cycles()
  return {
    cycles:()=>core.cycles(),
    propose(id){
      verify(id===epoch&&phase==='waiting'&&core.cycles()===paused)
      readiness()
      phase='proposed'
    },
    commit(id){
      verify(id===epoch&&phase==='proposed'&&core.cycles()===paused)
      readiness()
      phase='running'
    },
    transmit(n){
      verify(phase==='running'&&n===seq&&n<4&&!tx)
      const frame=core.nextFrame(seq)
      verify(frame instanceof Uint8Array&&frame.length===3)
      tx=frame.slice()
      return tx.slice()
    },
    advance(id,n,bytes){
      verify(id===epoch&&phase==='running'&&n===seq&&tx&&!rx&&
        bytes instanceof Uint8Array&&bytes.length===3&&tx.every((v,i)=>bytes[i]===v))
      rx=bytes.slice()
      try{
        core.tickReceive(rx,seq)
        seq++
        report(core.cycles(),seq)
        return 'queued'
      }catch(error){abort();throw error}
      finally{tx=rx=null}
    },
    abort
  }
}

export function virtualGuest(epoch,tag,report,options={}){
  const {edition='Land',action='Send Item',role=0}=options
  const expected={edition,action,role}
  const opening=Object.freeze({items:role===0?1:0,visits:0})
  let inventory={...opening},cycles=0
  const core={
    readiness:()=>({...expected,screen:'waiting-for-peer',fixture:'paradise-synthetic-v1'}),
    cycles:()=>cycles,
    nextFrame:n=>uartFrame(tag,n),
    tickReceive(_bytes,n){
      cycles+=1000
      if(n!==3)return
      if(['Send Item','Send Food'].includes(action))inventory.items+=role===0?-1:1
      if(['Playdate','Lab Invite'].includes(action))inventory.visits++
    },
    discard(){inventory={...opening};cycles=0}
  }
  return Object.assign(createUartBridge({epoch,expected,core,report,now:options.now}),{
    inventory:()=>({...inventory}),
    evidence:()=>({before:{...opening},after:{...inventory}})
  })
}
