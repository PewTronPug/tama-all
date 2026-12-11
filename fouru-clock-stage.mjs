import {replayOfflineClock} from './offline-clock-replay.mjs';
export const resumeFouruClock = options => replayOfflineClock({...options,stepMs:16,
  canRetrySave:error=>/safe checkpoint/.test(String(error?.message))});
