export const editions=Object.freeze(['Land','Water','Sky','Jade Forest','Tropics','Glacier','Neon Planets'])
export const missingV53=Object.freeze([
  'Approved running-core UART bridge',
  'Verified connection-screen signal for edition and action',
  'Authorized stock fixture'
])
export const paradiseActions=Object.freeze(['Send Item','Playdate','Send Food','Lab Invite','Breeding preview','Lab / Researcher item','Shop / Microscope preview','Replay diff'])
export function checkParadise(a,b,action){
  if(!editions.includes(a)||a!==b)throw Error('EDITION_MISMATCH')
  if(!paradiseActions.includes(action))throw Error('UNKNOWN_ACTION')
  if(['Send Food','Lab Invite'].includes(action)&&a!=='Neon Planets')throw Error('NEON_ONLY')
}

export function assertParadiseReady(expected, observed){
  checkParadise(expected.edition,observed?.edition,expected.action)
  if(observed.action!==expected.action||observed.screen!=='waiting-for-peer'||
     observed.fixture!=='paradise-synthetic-v1'||observed.role!==expected.role)
    throw Error('NATIVE_READINESS_UNVERIFIED')
}
