import {FLAGS} from './types.mjs';
const rows=[
['paradise','Paradise','My Lab','paradise-owner-uart', 'paradise-native', 'UART gift, playdate'],
['idl','iD L','Home Station+','idl-station-ir','idl-ccp1','iD L downloads'],
['fouru','4U','NFC Hub','4u-pn512','4u-4uq1','4U pack download'],
['on','Meets / On','Meets Station','meets-local-save','meets-native','Station transfers'],
['ps',"P’s",'Pocket Designer','ps-pocket-designer','ps-ccp1','IR downloads; physical Pierce slot'],
['id','iD','Home Station+','id-station-ir','id-ccp1','iD downloads'],
['fouruplus','4U+','NFC Hub','4uplus-pn512','4uplus-ccp1','4U+ pack download'],
['pluscolor','Plus Color','Home Deka','plus-color-ir','plus-color-ccp1','IR items and points'],
['p1','Original P1','Classic Archive','p1-archive','p1-sm510',null],
['p2','P2 / Gen 2','Classic Archive','p2-archive','p2-sm510',null],
['tamago','Tama-Go','Figure Rack','t7-tamago-figure','tamago-t7p1','Figure ROM / SPI slot'],
['friends','Friends','Dream Town','friends-bump','friends-t7p1','Friends Bump'],
['smart','Smart','TamaSma Cards','smart-card','smart-nor','Card installation'],
['pix','Pix','Tama Code Studio','pix-camera','pix-snc7320','Stock Tama Code scan'],
['pixparty','Pix Party','Tama Code Studio','pixparty-camera','pixparty-snc7320','Stock Party and Playdate scan']
];
export const registry=Object.freeze(Object.fromEntries(rows.map(([id,name,title,adapterId,profile,wire])=>[id,Object.freeze({
 id,name,title,adapterId,profile,wire,flag:wire?FLAGS.GATED:FLAGS.ARCHIVE,available:['ps','paradise','id','idl','fouru','fouruplus','on','smart','pix','pixparty','pluscolor','tamago','friends'].includes(id)||!wire
})])));
export function deviceFor(id){if(!Object.hasOwn(registry,id))throw Error('Unknown Companion device');return registry[id];}

// Copy for the workspace, kept apart from adapter IDs and maintenance notes.
export const companionIntro=Object.freeze({
 paradise:'Open the original My Lab emulator, or try crafts and research activities that stay in this browser.',
 idl:'Create iD L meals, rooms and accessories in the style of Home Station+. Your designs stay here.',
 fouru:'Browse virtual Touch Cards and try Touch Spot rewards without changing your 4U.',
 on:'Browse App Park destinations, collect local postcards, and keep using your existing Meets Studio tools.',
 ps:'Design snacks, outfits and rooms, browse the Pierce drawer, or play local Pocket Designer games.',
 id:'Create food, rooms, outfits and photo designs in the style of Home Station+. Your designs stay here.',
 fouruplus:'Browse 4U+ Touch Cards and try local Touch Spot rewards. This library is separate from 4U.',
 pluscolor:'Try the Home Deka market, bank and Pet House. These points and items stay in the Companion.',
 p1:'Look up Original P1 growth stages and record care observations. This toy has no transfer port.',
 p2:'Look up Gen 2 growth stages and record care observations. This toy has no transfer port.',
 tamago:'Browse Gotchi Figures and play activities in a local rack. Changing the rack does not insert a figure into the game.',
 friends:'Browse Dream Town rewards and try a local Friends Bump preview. It sends nothing to another pet.',
 smart:'Preview TamaSma Cards and station drops without replacing the card in your game.',
 pix:'Make and save local QR previews. These are not official Tama Codes and cannot yet be scanned by your pet.',
 pixparty:'Make local Party and playdate QR previews. They are not official Tama Codes and cannot yet be scanned by your pet.'
});
