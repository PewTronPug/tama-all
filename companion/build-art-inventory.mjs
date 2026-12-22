// Rebuild checked-in asset inventory; does not access the internet.
import {mkdirSync,writeFileSync} from 'node:fs';
import {assetManifest} from './asset-manifest.mjs';
import {registry} from './registry.mjs';
const root=new URL('../',import.meta.url);
const label=d=>registry[d].name;
const intro=['# Companion artwork inventory','','Search starting points: [Tamagotchi Wiki Sprite Gallery](https://tamagotchi.fandom.com/wiki/Category:Sprite_Gallery), [Sprite Index](https://tamagotchi.fandom.com/wiki/Category:Images_Sprites), [Tamagotchi Center](https://tamagotchicenter.com/), Bandai product pages and creator archives listed below.','',
 'Photographs are labeled hardware-only. Exact public references are linked, not hotlinked or redistributed. “No verified public match” is not proof that an image does not exist. Original Companion-only entries do not have stock item art by definition; do not reuse art from a look-alike item. Read [Fandom’s media guidance](https://support.fandom.com/hc/en-us/articles/360035075654-I-want-to-reuse-text-or-images-from-a-Fandom-wiki) and verify any source’s individual license before adding a file.','','| Model | Bundled images | Exact online-only references | Entries with no approved offline art |','|---|---:|---:|---:|'];
intro.splice(6,0,'For reuse terms, see [Bandai’s legal notice](https://www.bandai.co.jp/site/notice/) and [BANDAI TOYS product image terms](https://toy.bandai.co.jp/en/item/?series=tamagotchi). Exact references with no permission remain unbundled.','');
const sections=[];
const totals={hardware:0,catalog:0,references:0,unconfirmed:0};
const original={
 craft:'Original Companion craft template, not a released Lab item.',
 'station-pack':'Original Companion preview pack, not an original station download.',
 park:'Reconstructed Companion destination; no claim of an exact stock scene.',
 preset:'Original Companion preset, not a sourced Station item image.',
 design:'Original Pocket Designer studio draft, not a catalog image.',
 'touch-card':'Companion-only 4U+ preview; no edition-matched physical card image confirmed.',
 market:'Original Home Deka ledger entry; no exact market-item art confirmed.',
 catalog:'Original Dream Town preview reward; no exact stock reward art confirmed.',
 card:'Original virtual card preview; no real TamaSma Card has this identity.',
 'station-drop':'Original Companion event preview; no matching official drop image confirmed.',
 item:'Local code-studio preview; no corresponding official item or code image verified.',
 atelier:'Workshop category or local activity, not a specific historical download with a confirmed image.'
};
function disposition(a){
 if(a.art)return 'File-level license recorded with the approved local copy.';
 if(a.reference){
  const host=new URL(a.reference.url).hostname;
  if(host.endsWith('bandai.co.jp'))return 'Exact official reference; Bandai disallows unauthorized reproduction. No file-specific permission recorded.';
  if(host==='www.tamatalk.com')return 'Exact full-figure photo in a forum post; public viewing is not a reuse grant. No photo license verified.';
  if(host==='www.tamaplanet.com')return 'Exact archive card reference; no reuse license verified for this image.';
  if(host==='prtimes.jp'||host==='p-bandai.jp')return 'Exact product publicity image; no permission to bundle this file verified.';
  return 'Exact official reference; no file-level approval for an offline copy.';
 }
 return original[a.kind]??'No edition-matched public image confirmed in the recorded sources.';
}
for(const [device,{deviceIcon,sources,items}] of Object.entries(assetManifest)){
 for(const a of items)totals[a.art?(a.kind==='hardware'?'hardware':'catalog'):a.reference?'references':'unconfirmed']++;
 const base=new URL('assets/companion/'+device+'/',root);mkdirSync(base,{recursive:true});
 const entries=items.map(a=>{
  const identity=a.art?(a.kind==='hardware'?'licensed-hardware-photo':'licensed-catalog-art'):a.reference?'exact-online-reference':'no-confirmed-image';
  const terms=`Tamagotchi ${label(device)} ${a.title} ${a.kind.replaceAll('-',' ')} image sprite Bandai`;
  return {id:a.id,displayName:a.title,category:a.kind,path:a.path,dimensions:a.art?{width:a.art.width,height:a.art.height}:null,
   status:identity,assetReason:disposition(a),sourceURL:a.art?.url??a.reference?.url??null,license:a.art?.license??null,
   attribution:a.art?`${a.art.credit}. ${a.art.license}. ${a.art.changes}`:a.reference?'Reference only; no file-level reuse grant confirmed.':'No exact artwork approved.',suggestedExactSearch:terms,
   licenseURL:a.art?.licenseURL??null,sourcesReviewed:[...new Set([a.reference?.url,...sources.map(s=>s.url)].filter(Boolean))]};
 });
 const manifest={version:1,device,deviceIcon,sources,entries};
 writeFileSync(new URL('manifest.json',base),JSON.stringify(manifest,null,2)+'\n');
 intro.push(`| ${label(device)} | ${items.filter(x=>x.art).length} | ${items.filter(x=>x.reference).length} | ${items.filter(x=>!x.art).length} |`);
 sections.push('',`## ${label(device)}`,'',...sources.map(x=>`- [${x.title}](${x.url})`),'',
  '| Entry | Category | Expected local file | Why no offline art | Suggested exact search |','|---|---|---|---|---|');
 for(const x of entries.filter(x=>!x.license)){
  sections.push(`| ${x.displayName} | ${x.category} | \`${x.path}\` | ${x.assetReason} | ${x.suggestedExactSearch}${x.sourceURL?' · [exact reference](<'+x.sourceURL+'>)':''} |`);
 }
}
const coverage=`**Coverage:** ${totals.hardware} licensed hardware photos, ${totals.catalog} bundled catalog art files, ${totals.references} exact online-only references and ${totals.unconfirmed} unmatched entries. Hardware photos do not count as authentic item, card, or sprite artwork.`;
writeFileSync(new URL('docs/companion-missing-assets.md',root),[...intro,'',coverage,...sections].join('\n')+'\n');
