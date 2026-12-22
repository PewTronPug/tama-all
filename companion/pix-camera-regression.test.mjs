import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPixPhoneCamera} from '../tests/pix/pix-phone-camera.mjs';

function fixture(t, getUserMedia, play = async () => {}) {
  const states = [], frames = [], requests = [];
  const globals = {document:{hidden:false, createElement:()=>({getContext:()=>({drawImage(){},
    getImageData:()=>({data:new Uint8ClampedArray(192*144*4).fill(255)})})})},
    navigator:{mediaDevices:{getUserMedia(opts){ requests.push(opts); return getUserMedia(); }}}};
  for (const [key,value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(()=>original?Object.defineProperty(globalThis,key,original):delete globalThis[key]);
  }
  const video = {hidden:true,srcObject:null,readyState:2,videoWidth:640,videoHeight:480,currentTime:0,pause(){},play};
  const camera = createPixPhoneCamera(video,frame=>frames.push(frame?.[0]??null),(...state)=>states.push(state));
  return {camera,video,frames,states,requests};
}
function trackFixture(){
  const track = new EventTarget();
  track.readyState='live';
  track.stops=0;
  track.stop=()=>{track.stops++;track.readyState='ended';};
  return {track,stream:{getTracks:()=>[track],getVideoTracks:()=>[track]}};
}

test('phone camera is opt-in and denied consent leaves no live feed', async t=>{
  const {camera,video,frames,states,requests}=fixture(t,async()=>{throw new DOMException('Denied','NotAllowedError');});
  assert.equal(requests.length,0);
  await camera.start('environment');
  assert.equal(requests.length,1);
  assert.equal(requests[0].audio,false);
  assert.equal(requests[0].video.facingMode.ideal,'environment');
  assert.equal(video.srcObject,null);
  assert.equal(video.hidden,true);
  assert.deepEqual(states.map(([s])=>s),['asking','error']);
  assert.match(states[1][1],/permission was not granted/);
  assert(frames.every(frame=>frame===null));
});

test('cancel during pending consent stops a late stream without injecting pixels', async t=>{
  const {track,stream}=trackFixture();
  let grant;
  const {camera,video,frames,states}=fixture(t,()=>new Promise(resolve=>{grant=resolve;}));
  const pending=camera.start('user');
  camera.stop();
  grant(stream);
  await pending;
  assert.equal(track.stops,1);
  assert.equal(video.srcObject,null);
  assert.deepEqual(states.map(([s])=>s),['asking','off']);
  assert(frames.every(frame=>frame===null));
});

test('a live frame is converted, then disconnect clears the feed', async t=>{
  const {track,stream}=trackFixture();
  const {camera,video,frames,states}=fixture(t,async()=>stream);
  t.after(()=>camera.stop());
  await camera.start('environment');
  assert.deepEqual(frames,[null,0xffff]);
  assert.equal(video.srcObject,stream);
  assert.equal(video.playsInline,true);
  track.readyState='ended';
  track.dispatchEvent(new Event('ended'));
  assert.equal(track.stops,1);
  assert.equal(video.srcObject,null);
  assert.equal(video.hidden,true);
  assert.deepEqual(frames,[null,0xffff,null]);
  assert.deepEqual(states.map(([s])=>s),['asking','live','error']);
});

test('disconnect during video startup is reported once without injecting pixels', async t=>{
  const {track,stream}=trackFixture();
  let ready, playing;
  const entered=new Promise(resolve=>{playing=resolve;});
  const {camera,video,frames,states}=fixture(t,async()=>stream,()=>{playing();return new Promise(resolve=>{ready=resolve;});});
  const pending=camera.start('environment');
  await entered;
  track.readyState='ended';
  track.dispatchEvent(new Event('ended'));
  ready();
  await pending;
  assert.equal(track.stops,1);
  assert.equal(video.srcObject,null);
  assert.deepEqual(states.map(([s])=>s),['asking','error']);
  assert(frames.every(frame=>frame===null));
});
