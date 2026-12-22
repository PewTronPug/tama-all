import {supportsGameCheckpointExport} from './game-checkpoint-export.mjs';
import {mountCompanion} from './workspace-tab.mjs';
export function createCompanionHook(root){
 let current=null, dispose=null;
 return function sync({device,romId,visible,profileRestricted,openNativeLab,openMeetsView,useMeetsPoints,readMeetsPoints,readClassicCheckpoint,openPixCameraControls,probePixNativeScan,saveSmartBeforeCard,readSmartCardDiagnostics,readParadiseDiagnostics,exportGameCheckpoint}) {
  if(!root)return;
  if(!visible||profileRestricted){dispose?.();dispose=null;current=null;return;}
  const scope=romId?'slot:'+romId:'draft';
  const key=JSON.stringify([device,scope]);
  if(key===current)return;
  const hasMeetsSlot=device==='on'&&Boolean(romId);
  dispose?.();dispose=mountCompanion(root,{id:device,scope,openNativeLab:device==='paradise'?openNativeLab:undefined,openMeetsView:device==='on'?openMeetsView:undefined,useMeetsPoints:hasMeetsSlot?useMeetsPoints:undefined,readMeetsPoints:hasMeetsSlot?readMeetsPoints:undefined,readClassicCheckpoint:romId&&(device==='p1'||device==='p2')?readClassicCheckpoint:undefined,openPixCameraControls:romId&&device==='pix'?openPixCameraControls:undefined,probePixNativeScan:romId&&(device==='pix'||device==='pixparty')?probePixNativeScan:undefined,saveSmartBeforeCard:romId&&device==='smart'?saveSmartBeforeCard:undefined,readSmartCardDiagnostics:romId&&device==='smart'?readSmartCardDiagnostics:undefined,readParadiseDiagnostics:romId&&device==='paradise'?readParadiseDiagnostics:undefined,exportGameCheckpoint:romId&&supportsGameCheckpointExport(device)?exportGameCheckpoint:undefined});current=key;
 };
}
