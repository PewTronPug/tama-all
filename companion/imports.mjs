import {parseMeetsRecord,meetLabels} from '../meets-content.mjs'

export const packKinds=Object.freeze({
  ps:['Meal','Snack','Outfit','Room','Item','Accessory'],
  id:['Photo dress','Background','Play / movie','Meal','Snack','Item'],
  idl:['Room','Meal','Snack','Item','Accessory','Clothes','Goods'],
  fouru:['Pack','Touch Card','Item','Room'],
  fouruplus:['4U+ Pack','Touch Card','Item','Room']
})
export function inspectPack(device,value){
  const keys=['format','model','kind','name','width','height','colors','slots']
  const bounded=(n,max)=>Number.isInteger(n)&&n>0&&n<=max
  if(!value||Object.keys(value).length!==keys.length||keys.some(k=>!Object.hasOwn(value,k))||
     value.format!=='companion-pack-v1'||typeof value.name!=='string'||!value.name.trim()||
     value.name.length>40||!bounded(value.width,128)||!bounded(value.height,128)||
     !bounded(value.colors,256)||!bounded(value.slots,4))throw Error('INVALID_PACK_SCHEMA')
  if(value.model!==device||!packKinds[device]?.includes(value.kind))
    throw Error('QUARANTINED_INCOMPATIBLE_MODEL_OR_CATEGORY')
  return {...value}
}
export function inspectJpeg(bytes){
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  if(bytes.length<12||bytes[0]!==255||bytes[1]!==216||
     bytes.at(-2)!==255||bytes.at(-1)!==217)throw Error('INVALID_JPEG_MAGIC')
  let dimensions
  for(let p=2;p+4<=bytes.length;){
    if(bytes[p]!==255)throw Error('INVALID_JPEG_MARKER')
    const marker=bytes[p+1],size=d.getUint16(p+2)
    if(size<2||p+2+size>bytes.length)throw Error('INVALID_JPEG_LENGTH')
    if([192,194].includes(marker)){
      if(size<8||bytes[p+4]!==8||(bytes[p+9]!==1&&bytes[p+9]!==3))throw Error('UNSUPPORTED_JPEG_FRAME')
      const height=d.getUint16(p+5),width=d.getUint16(p+7)
      if(width===0||height===0||width>128||height>128)throw Error('INVALID_JPEG_DIMENSIONS')
      dimensions={width,height}
    }
    if(marker===218){
      if(!dimensions)throw Error('MISSING_JPEG_DIMENSIONS')
      return dimensions
    }
    p+=2+size
  }
  throw Error('MISSING_JPEG_SCAN')
}
export function inspectMeets(bytes,edition){
  if(!['Fairy v057','Magic v058','Unspecified'].includes(edition))throw Error('UNKNOWN_EDITION_TAG')
  const record=parseMeetsRecord(bytes)
  return {kind:meetLabels[record.kind],name:record.name.slice(0,40),sourceId:record.id,edition}
}
export function inspectQr(device,raw){
  const match=/^TAMA-COMPANION:1:(pix|pixparty):(Item|Playdate|Profile|Party):([1-9]\d{0,8})$/.exec(raw)
  if(!match||match[1]!==device||(device==='pix'&&match[2]==='Party'))throw Error('INCOMPATIBLE_COMPANION_CODE')
  return {kind:match[2],id:Number(match[3])}
}
