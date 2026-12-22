import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {prepareLabHandoff} from './lab-handoff.mjs';
import {prepareRootGameDeparture} from '../root-game-departure.mjs';

// Exercise the actual public host handoff and navigation handlers in isolation.
// No guest firmware is loaded and no guest execution is simulated as proof.
const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
const cut=(start,end)=>app.slice(app.indexOf(start),app.indexOf(end,app.indexOf(start)));
function fixture(){
 const els=new Map();const el=s=>{if(!els.has(s))els.set(s,{hidden:false,addEventListener(type,handler){this[type]=handler;}});return els.get(s);};
 const events=[];let resolveSave;
 const ctx=vm.createContext({$:el,model:'paradise',core:{},activeRom:{id:'one'},running:true,raf:1,
  launchPending:false,rtcChangePending:false,paradiseLongController:null,protectCheckpoint:false,recoveryPreview:false,
  companionPointsOwner:null,smartSession:null,window:{scrollY:12},performance:{now:()=>0},prepareLabHandoff,prepareRootGameDeparture,
  cancelAnimationFrame:()=>{},releaseAllButtons:()=>{},stopParadiseVoices:()=>{},stopLegacyToneForParadise:()=>{},
  updateStatus:v=>events.push(v),requestAnimationFrame:()=>2,loop:()=>{},toast:v=>events.push(v),
  openLab:opts=>events.push(opts),saveState:()=>new Promise(r=>{resolveSave=r;}),renderRtcInfo:()=>{},
  stop:()=>events.push('stop'),show:()=>events.push('show'),refreshShelf:()=>{},resumeAudio:()=>{},
  durableModel:()=>true});
 vm.runInContext(cut('let labNavigationPending = false;','function requestLabExit()')+
  cut('let rootDeparturePending=false;','function renderRtcInfo()')+
  cut("$('#backHome').onclick = async () => {","$('#libraryButton').onclick")+
  cut("$('#rtcPause').addEventListener('change'","window.addEventListener('storage'")+
  'globalThis.begin=openLabFromParadise;',ctx);
 return {ctx,el,events,finish:v=>resolveSave(v)};
}
test('Paradise My Lab entry will not compete with an active RTC setting write',async()=>{
 const {ctx,events}=fixture();ctx.rtcChangePending=true;ctx.saveState=async()=>true;
 await ctx.begin();
 assert.equal(ctx.running,true);
 assert.equal(events.some(v=>typeof v==='object'),false);
 assert.match(events.join(' '),/Finish opening or recovering Paradise/);
});
test('Paradise My Lab checkpoint excludes competing Home navigation and RTC changes',async()=>{
 const {ctx,el,events,finish}=fixture();
 const pending=ctx.begin();assert.equal(ctx.running,false);
 // A Home click and a change event occur before the original durable write completes.
 const back=el('#backHome').onclick(); // prior implementation would request another save
 const rtc=el('#rtcPause').change({target:{checked:true}});
 try{
  await Promise.race([Promise.all([back,rtc]),new Promise((_,reject)=>setTimeout(()=>reject(Error('Unexpected concurrent save')),100))]);
 }finally{finish(true);}
 await pending;
 assert.equal(events.filter(v=>typeof v==='object').length,1);
 assert(!events.includes('stop'));assert(!events.includes('show'));
 assert.equal(ctx.running,false);
});
