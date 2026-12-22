import {paradiseActions} from './devices/paradise.mjs'
export const devices=Object.freeze({
  paradise:['Paradise','UART',paradiseActions],
  on:['Meets / On','IR',['Wallpaper','Item / food / accessory','MyMeets text review','Gotchi Points preview','Star Trail preview','App Park','Station']],
  ps:["P’s",'IR',['Meal / snack','Clothes / accessory','Item','Room / card','Miracle Shop','Rhythm / memory','Deco Pierce']],
  id:['iD','IR',['Photo dress','Background','Play / movie']],
  idl:['iD L','IR',['Eight-byte IR','Clothes','Room','Goods','Meal','Snack','Item','Accessory']],
  fouru:['4U','NFC',['Pack','Code staging','Touch Card','Touch Spot','Friend profile']],
  fouruplus:['4U+','NFC',['4U+ pack','4U+ Touch Spot','4U+ friend profile']],
  pluscolor:['Plus Color','IR',['Home Deka deposit','Market','Mini-game','Reference code']],
  smart:['Smart','Card',['Meal','Snack','Toy / item','Accessory','Wallpaper','Clock face','Mini-game','Character shift','Station drop']],
  pix:['Pix','Optical',['Food','Snack','Item','Accessory','Furniture','Room','Special','Playdate','Profile']],
  pixparty:['Pix Party','Optical',['Party','Playdate','Profile']],
  tamago:['Tama-Go','Figure',['Gotchi Figure','TamaTown reward']],
  friends:['Friends','Bump',['Dream Town gift','Message','Jewelry']],
  p1:['Original P1','Solo',['Gen 1 archive']],
  p2:['Original P2','Solo',['Gen 2 archive']]
})
export function checkIdl(record){
  const keys=['format','model','kind','width','height','colors','slots']
  const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max
  if(!record||Array.isArray(record)||Object.keys(record).length!==keys.length||
     keys.some(key=>!Object.hasOwn(record,key))||record.format!=='diagnostic-pack-v1'||
     !integer(record.width,1,128)||!integer(record.height,1,128)||
     !integer(record.colors,1,256)||!integer(record.slots,1,4))
    return {structure:'REJECTED_HEADER_OR_LIMITS',catalog:'NOT_CHECKED'}
  return {structure:'PASS',catalog:record.model==='idl'&&devices.idl[2].slice(1).includes(record.kind)?
    'PASS':'REJECTED_NON_IDL_CATALOG'}
}
