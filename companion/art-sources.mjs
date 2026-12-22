// Curated reference URLs; they are links only, never image requests.
const b='https://www.bandai.co.jp/catalog/item.php?jan_cd=';
const official='https://tamagotchi-official.com/';
const source=(title,url)=>Object.freeze({title,url});
const paradise=source('Bandai · Paradise gifts and My Lab',official+'us/series/paradise/');
const atelier=source('Bandai · Home Station+',b+'4543112644640000');
const touch=source('TamaPlanet · 4U Touch Card archive','https://www.tamaplanet.com/component/content/article/4u-cards?catid=130');
const designer=source('Fuzzy-n-Chic · Pocket Designer reference','https://fuzzy-n-chic.com/blogs/news/tamagotchi-ps-pocket-designer');
const gotoFigures='https://www.tamatalk.com/threads/tamatown-tama-go-figures-complete-list.188899/';
export const modelSources=Object.freeze({
 paradise:[paradise,source('Bandai · Royal Kingdom Lab Tama',official+'us/series/paradise/news/01_1719/'),source('Tamagotchi Center · P-COM Lab','https://tamagotchicenter.com/p-com')],
 idl:[source('Bandai · iD L transfer manual','https://toy.bandai.co.jp/manuals/files/4543112698575.pdf#page=10'),source('Bulleblue · iD L downloads','https://bulleblueart.com/tama-downloads/tamagotchi-downloads-id-l/'),source('Fuzzy-n-Chic · iD and iD L guides','https://fuzzy-n-chic.com/blogs/news/tamagotchi-id-id-l-guides-downloads')],
 fouru:[touch,source('Bandai · 4U and Touch Card history',official+'jp/history/4u/'),source('Mr. Blinky · 4U app archive','https://mrblinky.net/tama/4u/app/')],
 on:[source('Bandai · Meets edition gallery',official+'jp/history/meets/'),source('Bandai · On manual','https://www.bandai.com/amfile/file/download/file/32/product/1275800/'),source('Tamagotchi Center · WebMeets','https://tamagotchicenter.com/webmeets')],
 ps:[designer,source('Bandai · P’s and Deco Pierce history',official+'jp/history/ps/')],
 id:[atelier,source('Bandai · iD history',official+'jp/history/id/'),source('Fuzzy-n-Chic · iD and iD L guides','https://fuzzy-n-chic.com/blogs/news/tamagotchi-id-id-l-guides-downloads')],
 fouruplus:[source('Bandai · 4U+ release and Touch Spots','https://bandai-a.akamaihd.net/corp/press/100000309574505.pdf#page=2')],
 pluscolor:[source('Bandai · Plus Color product reference',b+'4543112562319000'),source('Bandai · Plus Color launch photos','https://www.bandai.co.jp/releases/images/3/47040.pdf#page=1')],
 p1:[source('Bandai · Gen 1 Growth Chart',official+'us/series/original/item/01_200/')],
 p2:[source('Bandai · Gen 2 Growth Chart',official+'us/series/original/item/01_257/')],
 tamago:[source('Bandai · Tama-Go and Gotchi Figures commercial','https://www.youtube.com/watch?v=cWa8VVnugS0'),source('TamaTalk · Figure photo and product-number reference',gotoFigures),source('Tama-Go instruction booklet (mirror)','https://manuals.plus/m/dfa5d8184cbc17862f5150fe31786ca65b78ea258f6267ab14164edefbd9b5d0')],
 friends:[source('Bandai · Friends history',official+'gb/history/'),source('Bandai Friends manual (mirror)','https://www.manualslib.com/manual/1576735/bandai-tamagochi-friends.html')],
 smart:[source('Bandai · 1996 Friends TamaSma Card','https://toy.bandai.co.jp/ja/topics/01_16998/'),source('Bandai · Rainbow Friends TamaSma Card','https://toy.bandai.co.jp/ja/topics/01_16973/'),source('Bandai · Sweets Friends TamaSma Card','https://toy.bandai.co.jp/ja/topics/01_16972/'),source('Bandai · Pastel Friends TamaSma Card','https://toy.bandai.co.jp/ja/topics/01_17214/'),source('Bandai · Melody Friends TamaSma Card','https://toy.bandai.co.jp/ja/topics/01_17211/'),source('Bandai · Sanrio Characters TamaSma Card','https://toy.bandai.co.jp/ja/topics/01_17338/'),source('Bandai · Pixar Friends TamaSma Card','https://toy.bandai.co.jp/ja/topics/01_17739/'),source('Bandai · Gourmet Friends TamaSma Card','https://toy.bandai.co.jp/ja/topics/01_17155/')],
 pix:[source('Bandai · Pix and playdates','https://www.bandai.com/tamagotchi-pix-blue-ocean'),source('Bandai · Pix manual','https://www.bandai.com/amfile/file/download/file/116/product/1276271/'),source('Tamagotchi Center · Pix QR reference','https://tamagotchicenter.com/pix/')],
 pixparty:[source('Bandai · Pix Party and party foods','https://www.bandai.com/tamagotchi-pix-party-confetti'),source('Bandai · Pix Party manual','https://www.bandai.com/amfile/file/download/file/149/product/1276439/')]
});
for(const list of Object.values(modelSources))Object.freeze(list);
// These are manufacturer references, not virtual slot payloads.
export const smartStockCards=Object.freeze([
 Object.freeze({id:'1996-friends',title:'1996 Friends',reference:modelSources.smart[0],summary:'Monochrome throwback characters, a retro room, a direction-guessing game, and 1996-themed food, snack, pager and wig.'}),
 Object.freeze({id:'rainbow-friends',title:'Rainbow Friends',reference:modelSources.smart[1],summary:'Sky-themed characters and items, with rainbow accessories, living room and clock styling.'}),
 Object.freeze({id:'sweets-friends',title:'Sweets Friends',reference:modelSources.smart[2],summary:'Dessert-themed characters and items, with matching accessories, living room and clock styling.'}),
 Object.freeze({id:'pastel-friends',title:'Pastel Friends',reference:modelSources.smart[3],summary:'Pastel and flower-themed characters and items, with matching accessories, living room and clock styling.'}),
 Object.freeze({id:'melody-friends',title:'Melody Friends',reference:modelSources.smart[4],summary:'Music-themed characters and items, with matching accessories, living room and clock styling.'}),
 Object.freeze({id:'sanrio-characters',title:'Sanrio Characters',reference:modelSources.smart[5],summary:'Characters and items inspired by Sanrio, with themed accessories, living room and clock styling.'}),
 Object.freeze({id:'pixar-friends',title:'Pixar Friends',reference:modelSources.smart[6],summary:'Tamagotchi dressed as Pixar characters, plus themed items, accessories, living room and clock styling.'}),
 Object.freeze({id:'gourmet-friends',title:'Gourmet Friends',reference:modelSources.smart[7],summary:'Food-themed characters and items, with matching accessories, living room and clock styling.'})
]);
const references={
 ...Object.fromEntries(smartStockCards.map(a=>['smart/stock-card/'+a.id,a.reference])),
 'paradise/lab-item/party-tiara':paradise,
 'paradise/lab-item/impressive-beard':paradise,
 'paradise/lab-item/royal-cape':paradise,
 'paradise/lab-item/luxury-bath':paradise,
 'fouru/touch-card/retro':source('Bandai · 1996 Time Travel cards','https://p-bandai.jp/press/2015/02/1000001518/'),
 'fouru/touch-card/stage':touch,
 'fouru/touch-card/holiday':source('Bandai · Anniversary Christmas card','https://prtimes.jp/main/html/rd/p/000000001.000011769.html'),
 'ps/pierce/melody-land':source('Bandai · Melody Land',b+'4543112751935000'),
 'ps/pierce/love-and-melody':source('Bandai · Love & Melody',b+'4543112752062000'),
 'ps/pierce/royal-change':source('Bandai · Royal Change',b+'4543112751973000'),
 'ps/pierce/miraculize':source('Bandai · Miracrise (Miraculize)',b+'4543112764607000'),
 'tamago/figure/mame':source('TamaTalk · Mametchi full figure #101',gotoFigures),
 'tamago/figure/meme':source('TamaTalk · Memetchi full figure #110',gotoFigures),
 'tamago/figure/kuchi':source('TamaTalk · Kuchipatchi full figure #120',gotoFigures),
 'ps/pierce/baby-change':source('Bandai · Baby Change',b+'4543112763624000'),
 'p1/reference/growth-chart':modelSources.p1[0],
 'p2/reference/growth-chart':modelSources.p2[0]
};
export const exactSource=(device,kind,id)=>references[device+'/'+kind+'/'+id]??null;
export const reusable=Object.freeze({
 'ps/hardware/aikatsu-device':Object.freeze({
  title:'P’s Aikatsu! edition',alt:'Photograph of an actual Tamagotchi P’s Aikatsu! edition',
  path:'assets/companion/ps/hardware/aikatsu-device.webp',width:574,height:660,credit:'MIKI Yoshihito',
  url:'https://commons.wikimedia.org/wiki/File:TAMAGOTCHI._(11566658293).jpg',license:'CC BY 2.0',
  licenseURL:'https://creativecommons.org/licenses/by/2.0/',changes:'Cropped to the device, resized and encoded as WebP.'
 }),
 'friends/hardware/eu-device':Object.freeze({
  title:'European Friends device',alt:'Photograph of an actual European Tamagotchi Friends device',
  path:'assets/companion/friends/hardware/eu-device.webp',width:495,height:660,credit:'Cpd1009',
  url:'https://commons.wikimedia.org/wiki/File:Tamagotchi_Friends.png',license:'CC BY-SA 4.0',
  licenseURL:'https://creativecommons.org/licenses/by-sa/4.0/',changes:'Resized and encoded as WebP; this derivative retains CC BY-SA 4.0.'
 })
});
