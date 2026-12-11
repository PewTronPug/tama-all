// Revision fingerprint documented by maragotchi/tg18-emu (MIT), core/src/roms.rs.
// See WONDER-GARDEN-NOTICE.md. This is edition detection, not a security signature.
export const WONDER_GARDEN_REVISION='Wonder Garden v063';
export const FLASH_BYTES=0x800000;
export const CODE_BYTES=0x1e0000;
const WONDER_CODE_HASH=0xa38d22b676c53108n;
const MAGIC=[0x53,0x50,0x49,0x49]; // SPII
const MASK=0xffffffffffffffffn;
export function tg18CodeFingerprint(image) {
 if(!(image instanceof Uint8Array)||image.length!==FLASH_BYTES||!MAGIC.every((v,i)=>image[i]===v))return null;
 let h=0xcbf29ce484222325n;
 for(let i=0;i<CODE_BYTES;i++)h=((h^BigInt(image[i]))*0x100000001b3n)&MASK;
 return h;
}
export function matchesSnapshotCode(image,snapshot) {
 if(!(image instanceof Uint8Array)||image.length!==FLASH_BYTES||
    !(snapshot instanceof Uint8Array)||snapshot.length<=FLASH_BYTES)return false;
 // The TG18 browser snapshot ends with 8 MiB of guest flash. Compare immutable
 // program bytes exactly, leaving the writable save-data tail unconstrained.
 const start=snapshot.length-FLASH_BYTES;
 for(let i=0;i<CODE_BYTES;i++)if(image[i]!==snapshot[start+i])return false;
 return true;
}
export function isWonderGarden(image) {
 return tg18CodeFingerprint(image)===WONDER_CODE_HASH;
}
