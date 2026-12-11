import {replayOfflineClock} from './offline-clock-replay.mjs';
export const classicClockModel = model => model === 'p1' || model === 'p2';
export const stageClassicClock = options => classicClockModel(options.saved?.model)
  ? replayOfflineClock({...options,stepMs:100}) : null;
