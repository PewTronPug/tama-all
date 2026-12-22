// This is explanatory UI, not a grant or an acceptance result.
const byDevice={
 paradise:[
  ['gift','Send an item','Verify a stock My Lab to Paradise gift in the isolated Link Room. Confirm the item appears in the game and remains after reopening.'],
  ['playdate','Start a playdate','Verify a complete playdate separately with two disposable stock Paradise saves. A successful gift does not verify a playdate.'],
  ['food','Send food (Neon only)','Requires a Neon-compatible stock build and an independent in-game receipt after reopening.'],
  ['invite','Lab Invite (Neon only)','Requires a Neon-compatible stock build, a disposable source pet, explicit confirmation and proof after reopening. This can move the pet out of its original game.']
 ],
 on:[['station','Receive a Station item','Needs a supported Meets/On edition and an independently verified in-game Station receipt after reopening. Existing Meets Studio tools are separate.']],
 ps:[
  ['ir','Receive an IR download','Needs a stock P’s IR sender/receiver test and the downloaded content visible after reopening.'],
  ['pierce','Install a Deco Pierce','Needs a separate stock Pierce slot test, safe replacement, and persistence after reopening. An IR test cannot unlock this.']
 ],
 id:[
  ['ir','Receive a standard IR download','Needs a stock iD sender and receiver; confirm the item remains after reopening.'],
  ['photo-dress','Receive a photo dress','Needs a stock iD photo-dress fixture and a separate live receipt and reload check.'],
  ['photo-background','Receive a photo background','Needs a stock iD photo-background fixture and a separate live receipt and reload check.'],
  ['play','Receive a play or movie','Needs a stock iD play or movie fixture and a separate live receipt and reload check.']
 ],
 idl:[['ir','Receive an iD L IR download','Needs an iD L-specific stock download and receiver test. Photo dresses, photo backgrounds and movies are not supported here.']],
 fouru:[['touch','Receive a 4U Touch Card pack','Needs stock 4U acceptance on the PN512 path and content still visible after reopening. Virtual touches never change the game.']],
 fouruplus:[['touch','Receive a 4U+ Touch Card pack','Needs a 4U+-specific pack, in-game receipt and reload result. Neither a 4U pack nor its checkpoint can be reused.']],
 pluscolor:[['ir','Receive a Home Deka item or points','Needs a stock Home Deka sender and Plus Color receiver, with the correct update still present after reopening.']],
 smart:[['card','Install or replace a TamaSma Card','Needs the stock card interface, edition compatibility, occupied-slot safety, and a reload check before changing game downloads.'],['station','Receive a Smart Station drop','Needs an independent Smart Station receipt and reload check; a virtual card preview does not count.']],
 pix:[['scan','Scan a reward or playdate Tama Code','Needs a consented stock Pix scan and the agreed result after reopening. This local QR preview is not a Tama Code.']],
 pixparty:[['scan','Scan a Pix Party reward code','Needs a consented stock Pix Party scan with the reward still present after reopening. A standard Pix result does not count.'],['playdate','Start a Party playdate','Needs a separate stock Pix Party invitation flow and in-game confirmation. This does not enable Party hosting on an original Pix.']],
 tamago:[['figure','Insert a Gotchi Figure','Needs an edition-matched figure and stock power/slot behavior; verify its content after reopening. An offline TamaTown code is not a figure.']],
 friends:[['bump','Send a Friends Bump gift or message','Needs a Friends-specific stock capture, the gift or message accepted and retained after reopening. A 4U test does not count.']]
};
export const actionGuide=Object.freeze(Object.fromEntries(Object.entries(byDevice).map(([id,rows])=>[id,Object.freeze(rows.map(([key,title,fixture])=>Object.freeze({key,title,fixture}))) ])));
const virtualViews=new Set(['Virtual Cartridges','Bump Preview','Touch Spots','Pack Manager']);
export function companionMode(id,view){
 if(view==='Backup'||view==='Transfer Log')return ['Local Studio / Save','Companion backup and history only. No access to the pet save.'];
 if(id==='p1'||id==='p2')return ['Read-Only Archive','Reference charts and optional local notes. This model has no transfer port.'];
 if(virtualViews.has(view)||view==='Catalog / Creator'&&['smart','tamago','fouru','fouruplus','pix','pixparty'].includes(id))
  return ['Virtual Scan / Slot','Preview only. No physical scan, card insertion or game write.'];
 return ['Local Studio / Save','This activity stays in Companion and does not update the game.'];
}
