// Text-only friend-card QR, not a Tama Code or a game transfer.
import qrcode from '../companion/vendor/qrcode-generator.mjs';
import {cardJson,parseFriendLink} from './profile-store.mjs';
export function makeFriendShareLink(profile,base,{shareBio=false}={}){
 const url=new URL(base);if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw Error('Share links require a browser app URL.');
 const data=new TextEncoder().encode(cardJson(profile,{shareBio}));
 const encoded=btoa(String.fromCharCode(...data)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 url.search='';url.hash='card='+encoded;parseFriendLink(url.hash);
 if(url.href.length>2048)throw Error('Friend link is too long. Exclude the bio and try again.');
 return url.href;
}
export function friendQrMatrix(link){
 const url=new URL(link);
 if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.search||url.href.length>2048)throw Error('Invalid friend link for QR.');
 parseFriendLink(url.hash);
 const qr=qrcode(0,'M');qr.addData(url.href,'Byte');qr.make();
 const size=qr.getModuleCount(),quiet=4;
 return Array.from({length:size+quiet*2},(_,y)=>Array.from({length:size+quiet*2},(_,x)=>y>=quiet&&x>=quiet&&y<size+quiet&&x<size+quiet&&qr.isDark(y-quiet,x-quiet)));
}
export function drawFriendQr(canvas,link){
 const matrix=friendQrMatrix(link),n=matrix.length,scale=4;canvas.width=canvas.height=n*scale;
 const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('QR canvas unavailable.');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#000';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(matrix[y][x])ctx.fillRect(x*scale,y*scale,scale,scale);
}
