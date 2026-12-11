// Known exact retail revisions only. Keep other regional/revision dumps excluded.
const editions=new Map([
 ['a10b5d827123b5959e7af33b177f7324cd00685f6c955c7e6ad95557ca68fa10','Fairy v057'],
 ['0be297694ea52d39bd96452ce352c1e78ae7db7e9df2035717211f663c0539d2','Magic v058'],
]);
export function supportedOnEdition(hash){
 if(!(hash instanceof Uint8Array)||hash.length!==32)return null;
 return editions.get(Array.from(hash,b=>b.toString(16).padStart(2,'0')).join(''))??null;
}
export function supportedFairy(hash){return supportedOnEdition(hash)==='Fairy v057';}

