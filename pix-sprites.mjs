// Diagnostic renderer for the Pix's verified glyphs and small indexed sprites.
// This intentionally uses a high-contrast palette and is not a full PPU renderer.
const signed10 = value => ((value & 1023) ^ 512) - 512;
const shades = [0, 255, 205, 170];
export function drawPixDiagnosticSprites(frame, width, height, table, tiles, palette, { compositeOverTestImage = false, textOnly = false } = {}) {
  if (frame.length !== width * height * 4 || table.byteLength % 8 !== 0) return 0;
  // Only use the fallback on blank LCD output or over our deterministic test feed.
  if (!compositeOverTestImage) {
    if (frame[0] > 40 || frame[1] > 40 || frame[2] > 40) return 0;
    for (let i = 4; i < frame.length; i += 4) {
      if (frame[i] !== frame[0] || frame[i + 1] !== frame[1] || frame[i + 2] !== frame[2]) return 0;
    }
  }
  const sprites = new DataView(table.buffer, table.byteOffset, table.byteLength);
  // Quiz title glyphs share the 0x82 group with the narrow clock digits.
  // Their table has high glyph indices and its own wide layout.
  let quizTitle = false, messageTiles = 0, laterMessageTiles = 0, laterMessageTail = false;
  const roomBackdrop = textOnly && palette?.length >= 128 &&
    sprites.byteLength >= 40 &&
    sprites.getUint16(2,true)===0 && sprites.getUint16(4,true)===0x9000 &&
    sprites.getUint16(6,true)===0x8001;
  const roomBackdropIndex = roomBackdrop ? sprites.getUint16(0,true) : -1;
  for (let at = 0; at < table.byteLength; at += 8) {
    const attr = sprites.getUint16(at + 6, true), flags = attr & ~0x1044;
    if (flags === 0x8200 && sprites.getUint16(at, true) >= 128) quizTitle = true;
    if ((roomBackdropIndex===0 || roomBackdropIndex===2) && (attr&~0x0040)===0x8201) {
      const x=sprites.getUint16(at+2,true), y=sprites.getUint16(at+4,true);
      const column=x===0x03d0?0:x===0x03f0?1:x===0x0010?2:-1;
      if(y===0x0818 && column>=0)messageTiles|=1<<column;
      if(roomBackdropIndex===2){
        const row=y===0x0818?0:y===0x0810?1:y===0x0808?2:-1;
        if(row>=0 && column>=0)laterMessageTiles|=1<<(row*3+column);
        if(x===0x03f6 && y===0x0405)laterMessageTail=true;
      }
    }
  }
  if (quizTitle && compositeOverTestImage && !textOnly) {
    // This menu owns its background; don't reuse the last captured image.
    for (let i = 0; i < frame.length; i += 4) {
      frame[i] = frame[i + 1] = frame[i + 2] = 16;
      frame[i + 3] = 255;
    }
  }
  // In room scenes the guest uses a row of 32×8 message box tiles and
  // 16×16 2bpp letters. The older fallback's fixed 8×16 glyphs read half
  // another letter's storage instead, which produces vertical scribbles.
  // A later room can relocate its 128×128 backdrop to slot 2. Only
  // accept that layout with all nine native 32×8 box tiles and its tail.
  const roomWithMessage = roomBackdropIndex===0 ? messageTiles===7 :
    roomBackdropIndex===2 && laterMessageTiles===0x1ff && laterMessageTail;
  // Profile's pink greeting card is distinct from the clock/title screens:
  // it uses centered 16x16 indexed letters rather than narrow 8x16 glyphs.
  const greeting =
    textOnly && palette?.byteLength >= 512 &&
    sprites.byteLength >= 24 &&
    sprites.getUint16(0,true) === 2 && sprites.getUint16(2,true) === 0 &&
    sprites.getUint16(4,true) === 0x9000 && sprites.getUint16(6,true) === 0x8001 &&
    sprites.getUint16(12,true) === 0x6c07 && sprites.getUint16(14,true) === 0x8141 &&
    palette[2] === 0x1b && palette[3] === 0x7f && palette[4] === 0x94 && palette[5] === 0x7e;
  let count = 0;
  for (let base = 0; base < table.byteLength; base += 8) {
    const index = sprites.getUint16(base, true), flags = sprites.getUint16(base + 6, true);
    const kind = flags & ~0x1044;
    const rawX = sprites.getUint16(base + 2, true), rawY = sprites.getUint16(base + 4, true);
    if (rawX === 0 && rawY === 0x9000) continue; // Unimplemented full-screen artwork.'"
    // The small palette-zero selection marker is placed away from the origin.
    // Do not infer a format for the full-screen backdrop entry at the origin.
    const marker = kind === 0x8001 && (rawY & 1023) !== 0;
    const nativeRoomLetter = roomWithMessage && kind===0x8300 && (rawY&0xfc00)===0x2400;
    const nativeGreetingLetter = greeting && kind===0x8200 && (rawY&0xfc00)===0x2400;
    const shape = nativeRoomLetter || nativeGreetingLetter ? [16, 16, 2] : marker ? [16, 16, 4] : kind === 0x8100 ? [16, 16, 2] : kind === 0x8200 || kind === 0x8300 ? [quizTitle && (rawY & 0x6000) === 0x2000 ? 16 : 8, 16, 2] : kind === 0x8101 ? [16, 16, 4] : kind === 0x8201 ? [8, 8, 4] : null;
    if (!shape || (textOnly && shape[2] !== 2)) continue;
    const [w, h, depth] = shape, stride = w * h * depth / 8;
    const from = index * stride;
    if (from + stride > tiles.byteLength) continue;
    const left = (width >> 1) + signed10(rawX) - (w >> 1);
    const top = (height >> 1) - signed10(rawY) - (h >> 1);
    for (let y = 0; y < h; y++) {
      if (top + y < 0 || top + y >= height) continue;
      for (let x = 0; x < w; x++) {
        if (left + x < 0 || left + x >= width) continue;
        const bit = (y * w + x) * depth;
        const color = (tiles[from + (bit >> 3)] >> (bit & 7)) & ((1 << depth) - 1);
        if (color === 0) continue;
        const p = ((top + y) * width + left + x) * 4;
        if (nativeRoomLetter || nativeGreetingLetter) {
          const at=(nativeGreetingLetter ? 64 : 96)+color*2, rgb=palette[at]|(palette[at+1]<<8);
          if(rgb&0x8000)continue;
          frame[p] = ((rgb >> 10) & 31) * 255 / 31;
          frame[p + 1] = ((rgb >> 5) & 31) * 255 / 31;
          frame[p + 2] = (rgb & 31) * 255 / 31;
        } else if (depth === 4 && palette?.byteLength >= 96) {
          const at = (marker ? 0 : w === 16 ? 32 : 64) + color * 2;
          const rgb = palette[at] | (palette[at + 1] << 8);
          frame[p] = ((rgb >> 10) & 31) * 255 / 31;
          frame[p + 1] = ((rgb >> 5) & 31) * 255 / 31;
          frame[p + 2] = (rgb & 31) * 255 / 31;
        } else {
          frame[p] = frame[p + 1] = frame[p + 2] = shades[color] ?? 255;
        }
        frame[p + 3] = 255;
        count++;
      }
    }
  }
  return count;
}

// PPU packed object size fields are independent of the palette bank:
// e.g. Y=0x4805 is a 32×32 object at Y=5, not an 8×8 tile.
const objectWidth = y => 8 << ((y >> 10) & 7);
const objectHeight = y => 8 << ((y >> 13) & 7);
export function drawPixIndexedPetScene(frame, width, height, table, tiles, palette) {
  if (width !== 128 || height !== 128 || frame.length !== width * height * 4 ||
      table.byteLength % 8 || palette.byteLength < 512) return false;
  const objects = [];
  const data = new DataView(table.buffer, table.byteOffset, table.byteLength);
  const colors = new DataView(palette.buffer, palette.byteOffset, palette.byteLength);
  for (let offset = 0; offset < table.byteLength; offset += 8) {
    const index = data.getUint16(offset, true), x = data.getUint16(offset + 2, true);
    const y = data.getUint16(offset + 4, true), flags = data.getUint16(offset + 6, true);
    if (!(flags & 0x8000) || (flags & 3) !== 1) continue;
    const w = objectWidth(y), h = objectHeight(y);
    if (w > 128 || h > 128) continue;
    const size = w * h / 2, at = size * index;
    if (at + size > tiles.length) continue;
    const bank = (flags >> 8) & 15;
    objects.push({index, x, y, flags, w, h, size, at, bank});
  }
  // Restrict this path to the hardware convention observed in the in-game
  // scenes, not the camera review image or the text-heavy setup menus.
  const foreground = objects.filter(o => o.w < width || o.h < height);
  const artTiles = foreground.filter(o => o.w === 16 && o.h === 16).length;
  // Camera → Take Photo → Inside can be a full-screen 4bpp indexed
  // room with only two animated arrows. Keep the signature separate
  // from camera photos (which have different formats and overlays).
  const indoorRoomArrows=objects.length===3 &&
    foreground[0]?.index===2 && foreground[0].y===0x2400 && foreground[0].flags===0x8141 &&
    foreground[1]?.index===3 && foreground[1].y===0x2400 && foreground[1].flags===0x8101 &&
    signed10(foreground[0].x)<-48 && signed10(foreground[1].x)>48 &&
    colors.getUint16(2*(16+6),true)===0x7d80 &&
    colors.getUint16(2*(16+14),true)===0x7fdb;
  const backdrop = objects.find(o => o.w === width && o.h === height && (o.flags & 0xc000) === 0x8000 &&
      (o.index >= 3 || artTiles >= 8 || foreground.some(p => p.h >= 64 || (p.h >= 32 && p.w >= 32)) ||
       (indoorRoomArrows && o.x===0 && o.y===0x9000 && o.flags===0x8001)));
  if (!backdrop || !foreground.length) return false;
  const backdropPixels = tiles.subarray(backdrop.at, backdrop.at + backdrop.size);
  for (let i = 3; i < backdropPixels.length; i += 7) {
    if (backdropPixels[i] !== backdropPixels[0]) {
      draw(backdrop, true);
      for (const o of foreground) draw(o, false);
      return true;
    }
  }
  return false;
  function draw(o, opaque) {
    const left = (width >> 1) + signed10(o.x) - (o.w >> 1);
    const top = (height >> 1) - signed10(o.y) - (o.h >> 1);
    for (let y = Math.max(0, -top); y < Math.min(o.h, height - top); y++) {
      for (let x = Math.max(0, -left); x < Math.min(o.w, width - left); x++) {
        const texel = y * o.w + x;
        const c = (tiles[o.at + (texel >> 1)] >> ((texel & 1) * 4)) & 15;
        if (!opaque && !c) continue;
        const rgb = colors.getUint16((o.bank * 16 + c) * 2, true);
        const pos = ((y + top) * width + x + left) * 4;
        frame[pos] = (rgb >> 10 & 31) * 255 / 31;
        frame[pos + 1] = (rgb >> 5 & 31) * 255 / 31;
        frame[pos + 2] = (rgb & 31) * 255 / 31;
        frame[pos + 3] = 255;
      }
    }
  }
}

// These two full-screen palette signatures identify the guest's setup art.
// Read the original SRAM patterns rather than substituting a host picture.
// Leave non-setup sprite groups (in particular the pet room) to their own path.
export function drawPixSetupScene(frame, width, height, table, tiles, palette, { replaceTestFeed = false } = {}) {
  if (width !== 128 || height !== 128 || frame.length !== 65536 ||
      table.byteLength % 8 || palette.byteLength < 512) return false;
  const sprites = new DataView(table.buffer, table.byteOffset, table.byteLength);
  const colors = new DataView(palette.buffer, palette.byteOffset, palette.byteLength);
  const backdrop = [], foreground = [];
  let hasChecker = false, hasClockFace = false, clockBaseAtOrigin = false;
  let clockWeekday = 0, clockMeridiem = 0, editorMeridiem = 0, editorYear = 0, editorMonthDay = 0;
  let editorColon = false;
  const rgb = (bank, c) => colors.getUint16((bank * 16 + c) * 2, true);
  const checkerPalette = rgb(0, 6) === 0x7d80 && rgb(0, 13) === 0x7fb8 && rgb(0, 14) === 0x7fdb;
  const clockBasePalette = rgb(0, 11) === 0x6ff8 && rgb(0, 13) === 0x6fff && rgb(0, 15) === 0x7ffe;
  const clockFacePalette = rgb(1, 6) === 0x277f && rgb(1, 7) === 0x0bff && rgb(1, 15) === 0x7fff;
  if (!checkerPalette && !clockFacePalette) return false;
  for (let at = 0; at < sprites.byteLength; at += 8) {
    const index = sprites.getUint16(at, true), x = sprites.getUint16(at + 2, true);
    const y = sprites.getUint16(at + 4, true), attr = sprites.getUint16(at + 6, true);
    if (!(attr & 0x8000) || (attr & 3) > 1) continue;
    const w = objectWidth(y), h = objectHeight(y), depth = (attr & 1) ? 4 : 2;
    if (w > 128 || h > 128) continue;
    const size = w * h * depth / 8, source = index * size, bank = (attr >> 8) & 15;
    if (source + size > tiles.length) continue;
    const o = { x, y, w, h, depth, source, bank };
    if (w === 128 && h === 128) {
      if (x || (y & 0x3ff) || (attr & 0xc000) !== 0x8000) continue;
      const checker = (index === 1 || index === 2) && bank === 0 && checkerPalette;
      const clockBase = index === 2 && bank === 0 && clockBasePalette;
      const clockFace = index === 3 && bank === 1 && clockFacePalette;
      if (depth === 4 && (checker || clockBase || clockFace)) {
        hasChecker ||= checker;
        hasClockFace ||= clockFace;
        clockBaseAtOrigin ||= clockBase && at === 0;
        backdrop.push(o);
      }
    } else {
      const px = signed10(x), py = signed10(y);
      if (depth === 2 && attr === 0x8300 && w === 16 && h === 16 && py === -22) {
        if(px===20)clockWeekday|=1;
        if(px===30)clockWeekday|=2;
        if(px===40)clockWeekday|=4;
      }
      if (depth === 2 && attr === 0x8400 && w === 8 && h === 16 && py === 14) {
        if(px===24)clockMeridiem|=1;
        if(px===32)clockMeridiem|=2;
        if(px===40)clockMeridiem|=4;
      }
      if (depth === 2 && w === 8 && h === 16) {
        if (attr === 0x8300 && py === 14) {
          if (px === 24) editorMeridiem |= 1;
          if (px === 32) editorMeridiem |= 2;
          if (px === 40) editorMeridiem |= 4;
        }
        const editorDigit = attr === 0x8200 || attr === 0x8240;
        if (editorDigit && px === -30 && py === 16) editorColon = true;
        if (editorDigit && py === -6) {
          if (px === -26 || px === -4) editorMonthDay += 1;
          if (px === 10) editorYear |= 1;
          if (px === 18) editorYear |= 2;
          if (px === 26) editorYear |= 4;
          if (px === 34) editorYear |= 8;
        }
      }
      foreground.push(o);
    }
  }
  if ((!hasChecker && !hasClockFace) || !foreground.some(o => o.depth === 2)) return false;
  // Never paint over a real camera or a native bitmap. The synthetic fallback
  // can be discarded once we see a confirmed menu palette over that fallback.
  if (!(replaceTestFeed && hasChecker)) {
    for (let i = 4; i < frame.length; i += 4) {
      if (frame[i] !== frame[0] || frame[i+1] !== frame[1] || frame[i+2] !== frame[2]) return false;
    }
  }
  // The Home clock portrait and weekday squares use regular row order.
  // Only its narrow generated digit/meridiem objects have reversed adjacent
  // halfword rows in the captured guest patterns. Fresh clock editing
  // keeps the bank-3 AM/PM sprites at the same centering as Home uses bank 4.
  const homeClock = clockBaseAtOrigin && hasClockFace && backdrop.length === 2 &&
      clockWeekday === 7 && clockMeridiem === 7;
  const clockEditor = clockBaseAtOrigin && hasClockFace && backdrop.length === 2 &&
      clockWeekday === 0 && clockMeridiem === 0 && editorMeridiem === 7 && editorColon &&
      (editorYear === 15 || editorMonthDay === 2);
  for (let i = 0; i < backdrop.length; i++) draw(backdrop[i], i === 0);
  for (const o of foreground) draw(o, false);
  return true;

  function draw(o, opaque) {
    const left = 64 + signed10(o.x) - (o.w >> 1);
    const top = 64 - signed10(o.y) - (o.h >> 1);
    const mask = (1 << o.depth) - 1;
    for (let y = Math.max(0, -top); y < Math.min(o.h, 128 - top); y++) {
      for (let x = Math.max(0, -left); x < Math.min(o.w, 128 - left); x++) {
        const row = o.depth === 2 && o.w === 8 && o.h === 16 &&
          ((homeClock && (o.bank === 2 || o.bank === 4)) ||
           (clockEditor && (o.bank === 2 || o.bank === 3))) ? y ^ 1 : y;
        const bit = (row * o.w + x) * o.depth;
        const c = (tiles[o.source + (bit >> 3)] >> (bit & 7)) & mask;
        const color = rgb(o.bank, c);
        if (!opaque && (!c || (color & 0x8000))) continue;
        const pos = ((y + top) * 128 + x + left) * 4;
        frame[pos] = ((color >> 10) & 31) * 255 / 31;
        frame[pos+1] = ((color >> 5) & 31) * 255 / 31;
        frame[pos+2] = (color & 31) * 255 / 31;
        frame[pos+3] = 255;
      }
    }
  }
}

// The actual Care Icon Screen composes a menu backdrop displaced upward
// over the room and a second, green-patterned strip over its lower half.
// Drawing only the room and small colored sprites made the title float over
// wallpaper; this restores the guest's original layer order and title colors.
export function drawPixCareGrid(frame, width, height, table, tiles, palette) {
  if (width !== 128 || height !== 128 || frame.length !== 65536 ||
      table.byteLength % 8 || palette.byteLength < 512) return false;
  const p = new DataView(palette.buffer, palette.byteOffset, palette.byteLength);
  const color = (bank, index) => p.getUint16((bank * 16 + index) * 2, true);
  const hasUpper = k => color(k, 13) === 0x7fb8 && color(k, 14) === 0x7fdb;
  const hasLower = k => color(k, 6) === 0x2f5f && color(k, 15) === 0x7fff;
  if (!(hasUpper(1) && hasLower(3)) && !(hasUpper(2) && hasLower(4))) return false;
  const t = new DataView(table.buffer, table.byteOffset, table.byteLength);
  const objects = [];
  const litterPalette = color(1, 13)===0x7ee0 && color(1, 14)===0x7fe0 && color(1, 15)===0x7fff;
  let room = false, upper = -1, lower = -1, litter = false, secondLitter = false, call = false;
  for (let at = 0; at < t.byteLength; at += 8) {
    const index = t.getUint16(at,true), x = t.getUint16(at+2,true);
    const y = t.getUint16(at+4,true), attr = t.getUint16(at+6,true);
    if (!(attr & 0x8000) || (attr & 3) > 1) continue;
    const w=objectWidth(y), h=objectHeight(y), depth=(attr&1)?4:2;
    const bank=(attr>>8)&15,size=w*h*depth/8,source=index*size;
    if (w>128 || h>128 || size>tiles.length-source) continue;
    const base = at===0 && x===0 && y===0x9000 && index===0 && attr===0x8001;
    room ||= base;
    litter ||= at===8 && x===0x002f && y===0x27ca && (attr&~4)===0x8101 && litterPalette;
    // The same room can have two droppings. The older one takes slot 1
    // and the exact existing litter object moves to slot 2.
    if (t.byteLength>=32 && at===16 && x===0x002f && y===0x27ca && index===0x0040 &&
        (attr&~4)===0x8101 && litterPalette) {
      secondLitter = t.getUint16(8,true)===0x0040 && t.getUint16(10,true)===0x002c &&
        t.getUint16(12,true)===0x27d7 && (t.getUint16(14,true)&~4)===0x8101 &&
        t.getUint16(24,true)===2 && t.getUint16(26,true)===0 &&
        t.getUint16(28,true)===0x901c && t.getUint16(30,true)===0x8201;
    }
    call ||= x===0x0030 && y===0x4830 && attr===0x9601 &&
      color(6, 13)===0x7e10 && color(6, 14)===0x7ec0 && color(6, 15)===0x7fff;
    if (x===0 && y===0x901c && index===2 && (attr===0x8101||attr===0x8201) &&
        hasUpper(bank)) upper=bank;
    // The firmware places the same lower strip at either slot 3 or slot 6,
    // depending on which room/notification transition opened the icon grid.
    if (x===0 && y===0x73dc && (index===3 || index===6) &&
        (attr===0x8301||attr===0x8401) && hasLower(bank) &&
        tiles.subarray(source,source+size).some(v=>v!==0)) lower=bank;
    objects.push({w,h,depth,bank,source,x,y,base});
  }
  // This normal scene gains one palette allocation for the extra litter
  // sprite. Accept the shifted role pair only with both real room signals.
  if (!room || upper<0 || lower!==upper+2 || (upper===2 && !((litter||secondLitter)&&call))) return false;
  for (const o of objects) {
    const left=64+signed10(o.x)-(o.w>>1),top=64-signed10(o.y)-(o.h>>1),mask=(1<<o.depth)-1;
    for(let sy=Math.max(0,-top);sy<Math.min(o.h,128-top);sy++){
      for(let sx=Math.max(0,-left);sx<Math.min(o.w,128-left);sx++){
        const bit=(sy*o.w+sx)*o.depth;
        const ix=(tiles[o.source+(bit>>3)]>>(bit&7))&mask;
        const rgb=color(o.bank,ix);
        if(!o.base&&(!ix||(rgb&0x8000)))continue;
        const i=((top+sy)*128+left+sx)*4;
        frame[i]=((rgb>>10)&31)*255/31;frame[i+1]=((rgb>>5)&31)*255/31;
        frame[i+2]=(rgb&31)*255/31;frame[i+3]=255;
      }
    }
  }
  return true;
}

// Menus use 4bpp backgrounds above the old 128 KiB SRAM limit. Draw the
// verified centered background and then its palette-indexed menu objects.
// Do not replace a camera image or a frame when the art has not loaded.
export function drawPixUpperMenu(frame, width, height, table, tiles, palette) {
  if (width !== 128 || height !== 128 || frame.length !== 65536 ||
      table.byteLength % 8 || tiles.length <= 0x8000 || palette.byteLength < 512) return false;
  const t = new DataView(table.buffer, table.byteOffset, table.byteLength);
  const p = new DataView(palette.buffer, palette.byteOffset, palette.byteLength);
  const objects = [];
  let background;
  for (let at = 0; at < t.byteLength; at += 8) {
    const index = t.getUint16(at, true), x = t.getUint16(at+2,true);
    const y = t.getUint16(at+4,true), attr = t.getUint16(at+6,true);
    if (!(attr & 0x8000) || (attr & 3) > 1) continue;
    const w=objectWidth(y), h=objectHeight(y), depth=(attr&1)?4:2, bank=(attr>>8)&15;
    const size=w*h*depth/8, source=index*size;
    if (w>128 || h>128 || source+size>tiles.length) continue;
    const o={x,y,w,h,depth,bank,source};
    if (x===0 && y===0x9000 && attr===0x8001 && source>=0x8000) {
      if (background) return false;
      if (tiles.subarray(source,source+size).some(c=>c!==tiles[source])) background=o;
    } else if (w<128 || h<128) objects.push(o);
  }
  if (!background || !objects.some(o=>o.depth===2)) return false;
  draw(background,true);
  for (const o of objects) draw(o,false);
  return true;

  function draw(o, opaque) {
    const l=64+signed10(o.x)-(o.w>>1), top=64-signed10(o.y)-(o.h>>1), mask=(1<<o.depth)-1;
    for (let y=Math.max(0,-top);y<Math.min(o.h,128-top);y++) {
      for (let x=Math.max(0,-l);x<Math.min(o.w,128-l);x++) {
        const bit=(y*o.w+x)*o.depth, index=(tiles[o.source+(bit>>3)]>>(bit&7))&mask;
        const c=p.getUint16((o.bank*16+index)*2,true);
        if (!opaque&&(!index||(c&0x8000))) continue;
        const i=((y+top)*128+x+l)*4;
        frame[i]=((c>>10)&31)*255/31;
        frame[i+1]=((c>>5)&31)*255/31;
        frame[i+2]=(c&31)*255/31;
        frame[i+3]=255;
      }
    }
  }
}

// Notebook collection pages use a centered 2bpp base and mixed-size
// indexed objects. The fallback assumed all text bank objects were glyphs
// and drew slivers of the wrong addresses instead.
export function drawPixCollectionPage(frame, width, height, table, tiles, palette) {
  if (width!==128 || height!==128 || frame.length!==65536 ||
      table.byteLength%8 || palette.byteLength<512) return false;
  const t=new DataView(table.buffer,table.byteOffset,table.byteLength);
  const p=new DataView(palette.buffer,palette.byteOffset,palette.byteLength);
  const color=(bank,i)=>p.getUint16((bank*16+i)*2,true);
  if(t.byteLength<40 || t.getUint16(2,true)!==0 ||
     t.getUint16(4,true)!==0x9000 || t.getUint16(6,true)!==0x8000) return false;
  const baseIndex=t.getUint16(0,true);
  if(baseIndex!==0 && baseIndex!==3)return false;
  const cardPalette=color(1,8)===0x000c && color(1,15)===0x7ffd;
  const tamaList=baseIndex===0 && cardPalette && color(0,2)===0x7fae && color(0,3)===0x7fee;
  const catalog=color(4,1)===0x7021 && color(4,2)===0x7e3f && color(4,3)===0x7f9f &&
    color(5,0)===0x83e0 && color(6,15)===0x7fff;
  if(!tamaList&&!catalog)return false;
  const objects=[];
  let cards=0,cells=0,detailArt=0,detailLetters=0;
  for(let at=0;at<t.byteLength;at+=8){
    const index=t.getUint16(at,true),x=t.getUint16(at+2,true),
      y=t.getUint16(at+4,true),attr=t.getUint16(at+6,true);
    if(!(attr&0x8000)||(attr&3)>1)continue;
    const w=objectWidth(y),h=objectHeight(y),depth=(attr&1)?4:2;
    const bank=(attr>>8)&15,size=w*h*depth/8,source=index*size;
    if(w>128 || h>128 || source+size>tiles.byteLength)continue;
    if (w===64 && h===64 && bank===1 && depth===4) {
      cards++;
      // Recipes and Items use nine distinct 40-pixel-spaced cell centers.
      const col=[-40,0,40].indexOf(signed10(x)), row=[43,3,-37].indexOf(signed10(y));
      if(col>=0&&row>=0)cells|=1<<(row*3+col);
    }
    if(baseIndex===3 && at!==0) {
      if(w===32 && h===32 && depth===4 && (bank===2||bank===3) && x===0 && y===0x4bf8)detailArt++;
      else if(w===16 && h===16 && depth===2 && bank===1 &&
          (y===0x2424||y===0x2418) && Math.abs(signed10(x))<=60)detailLetters++;
      else return false;
    }
    objects.push({w,h,x,y,depth,bank,source,base:at===0});
  }
  const background=tiles.subarray(baseIndex*4096,(baseIndex+1)*4096);
  if((tamaList?cards<4:baseIndex===0?(!cardPalette||cells!==0x1ff):
      (detailArt!==1||detailLetters<2||color(1,1)!==0x000c)) ||
     background.length!==4096 || !background.some(v=>v!==background[0]))return false;
  for(const o of objects) {
    const l=64+signed10(o.x)-(o.w>>1),top=64-signed10(o.y)-(o.h>>1),mask=(1<<o.depth)-1;
    for(let y=Math.max(0,-top);y<Math.min(o.h,128-top);y++){
      for(let x=Math.max(0,-l);x<Math.min(o.w,128-l);x++){
        const bit=(y*o.w+x)*o.depth;
        const c=(tiles[o.source+(bit>>3)]>>(bit&7))&mask,rgb=color(o.bank,c);
        if(!o.base&&(!c||(rgb&0x8000)))continue;
        const pos=((top+y)*128+l+x)*4;
        frame[pos]=((rgb>>10)&31)*255/31;
        frame[pos+1]=((rgb>>5)&31)*255/31;
        frame[pos+2]=(rgb&31)*255/31;
        frame[pos+3]=255;
      }
    }
  }
  return true;
}

// The indoor preview and optical camera share a four-corner viewfinder.
// The four 2bpp objects reuse one tile with horizontal/vertical flip bits.
export function drawPixCameraViewfinder(frame,width,height,table,tiles,palette) {
  if(width!==128||height!==128||frame.length!==65536||
      palette.byteLength<512||table.byteLength%8)return false;
  const t=new DataView(table.buffer,table.byteOffset,table.byteLength);
  const p=new DataView(palette.buffer,palette.byteOffset,palette.byteLength);
  const corners=[], flagsExpected=[0x40,0x04,0x48,0x0c];
  const xExpected=[0x03d0,0x0030,0x03d0,0x0030],yExpected=[0x2430,0x2430,0x27d0,0x27d0];
  for(let at=0;at<t.byteLength;at+=8){
    const ix=t.getUint16(at,true),x=t.getUint16(at+2,true),y=t.getUint16(at+4,true),flags=t.getUint16(at+6,true);
    const i=corners.length;
    if(i===4 || x!==xExpected[i] || y!==yExpected[i] ||
       ![0x8000,0x8200].includes(flags&~0x4c) || (flags&0x4c)!==flagsExpected[i])continue;
    if(i && (ix!==corners[0].ix||(flags&0x0f00)!==(corners[0].flags&0x0f00)))return false;
    corners.push({ix,x,y,flags,at});
  }
  if(corners.length!==4 || corners[0].ix*64+64>tiles.byteLength)return false;
  const {at,flags}=corners[0], centerAt=at-8, bank=(flags>>8)&15;
  if(centerAt<0 || t.getUint16(centerAt+2,true)!==0 ||
     t.getUint16(centerAt+4,true)!==0x4800 ||
     t.getUint16(centerAt+6,true)!==(0x8000|(bank<<8)))return false;
  const center=t.getUint16(centerAt,true);
  if(center*256+256>tiles.byteLength)return false;
  function draw(o,w,source) {
    const left=64+signed10(o.x)-(w>>1),top=64-signed10(o.y)-(w>>1);
    for(let yy=0;yy<w;yy++)for(let xx=0;xx<w;xx++){
      const bx=o.flags&4?w-1-xx:xx, by=o.flags&8?w-1-yy:yy;
      const bit=2*(by*w+bx);
      const index=(tiles[source+(bit>>3)]>>(bit&7))&3;
      if(!index)continue;
      const rgb=p.getUint16((bank*16+index)*2,true);
      if(rgb&0x8000)continue;
      const pos=((top+yy)*128+left+xx)*4;
      frame[pos]=(rgb>>10&31)*255/31;frame[pos+1]=(rgb>>5&31)*255/31;
      frame[pos+2]=(rgb&31)*255/31;frame[pos+3]=255;
    }
  }
  draw({x:0,y:0,flags:0},32,center*256);
  for(const o of corners)draw(o,16,o.ix*64);
  return true;
}

// Real in-game settings share a centered gradient + artwork pair. Their
// slots differ from initially entering the clock in first-time setup.
export function drawPixSettingsSheet(frame,width,height,table,tiles,palette) {
  if(width!==128||height!==128||frame.length!==65536||
      palette.byteLength<512||table.byteLength<40||table.byteLength%8)return false;
  const t=new DataView(table.buffer,table.byteOffset,table.byteLength);
  const p=new DataView(palette.buffer,palette.byteOffset,palette.byteLength);
  const rgb=(bank,k)=>p.getUint16((bank*16+k)*2,true);
  if (rgb(0,11)!==0x6ff8 || rgb(0,12)!==0x7fbd ||
      rgb(0,13)!==0x6fff || rgb(0,15)!==0x7ffe ||
      t.getUint16(0,true)!==0 || t.getUint16(2,true)!==0 ||
      t.getUint16(4,true)!==0x9000 || t.getUint16(6,true)!==0x8001 ||
      t.getUint16(8,true)!==2 || t.getUint16(10,true)!==0 ||
      t.getUint16(12,true)!==0x9000 || t.getUint16(14,true)!==0x8101 ||
      rgb(1,15)!==0x7fff) return false;
  const kind=rgb(1,1)===0 && rgb(1,6)===0x277f && rgb(1,7)===0x0bff?'clock':
    rgb(1,1)===0x2d34 && rgb(1,2)===0x4210 && rgb(2,3)===0x7c1f?'brightness':
    rgb(1,0)===0xfc1f && rgb(1,1)===0x250d && rgb(2,1)===0x000c?'sound':null;
  if(!kind || tiles.length<24576)return false;
  const objects=[{source:0,bank:0,w:128,h:128,x:0,y:0,depth:4,opaque:true},
    {source:16384,bank:1,w:128,h:128,x:0,y:0,depth:4,opaque:false}];
  let validForeground=0;
  for(let at=16;at<t.byteLength;at+=8){
    const ix=t.getUint16(at,true),x=t.getUint16(at+2,true),y=t.getUint16(at+4,true),a=t.getUint16(at+6,true);
    if(!(a&0x8000))continue;
    if(![0x8200,0x8300,0x8301].includes(a&~0x40))return false;
    const w=objectWidth(y),h=objectHeight(y),d=(a&1)?4:2,bank=(a>>8)&15;
    const size=w*h*d/8,source=ix*size;
    const valid=kind==='clock'?d===2&&w===8&&h===16:
         kind==='brightness'?d===2&&w===8&&h===8:
         w===16&&h===16;
    if(!valid||source+size>tiles.length)return false;
    validForeground++;
    objects.push({source,bank,w,h,x:signed10(x),y:signed10(y),depth:d,opaque:false});
  }
  if(!validForeground||!tiles.subarray(16384,24576).some(px=>px!==tiles[16384]))return false;
  for(const o of objects){
    const l=64+o.x-(o.w>>1),t=64-o.y-(o.h>>1),mask=(1<<o.depth)-1;
    for(let y=Math.max(0,-t);y<Math.min(o.h,128-t);y++)for(let x=Math.max(0,-l);x<Math.min(o.w,128-l);x++){
      const bit=(y*o.w+x)*o.depth, index=(tiles[o.source+(bit>>3)]>>(bit&7))&mask;
      const c=rgb(o.bank,index);
      if(!o.opaque&&(!index||(c&0x8000)))continue;
      const i=((t+y)*128+l+x)*4;
      frame[i]=(c>>10&31)*255/31;frame[i+1]=(c>>5&31)*255/31;frame[i+2]=(c&31)*255/31;frame[i+3]=255;
    }
  }
  return true;
}

// Gifts → Receive and Download switch to the firmware's own wait sheet,
// before it asks for live camera pixels. The priority bit in its centered
// base object differs from normal menus; render only this attested case.
export function drawPixConnectWait(frame,width,height,table,tiles,palette) {
  if(width!==128||height!==128||frame.length!==65536||
      palette.byteLength<512||table.byteLength<96||table.byteLength%8||
      tiles.byteLength<24576)return false;
  const t=new DataView(table.buffer,table.byteOffset,table.byteLength);
  const p=new DataView(palette.buffer,palette.byteOffset,palette.byteLength);
  const col=(bank,n)=>p.getUint16((bank*16+n)*2,true);
  const slot=t.getUint16(0,true),base=slot*8192;
  if((slot!==0&&slot!==2) || t.getUint16(2,true)!==0 ||
     t.getUint16(4,true)!==0x9000 || t.getUint16(6,true)!==0x9001 ||
     col(0,11)!==0x6ff8 || col(0,12)!==0x7fbd || col(0,13)!==0x6fff ||
     col(0,15)!==0x7ffe || col(1,0)!==0x83e0 || col(1,1)!==0x000c)return false;
  const glyphs=[];
  for(let j=0;j<11;j++){
    const a=(j+1)*8,x=10*j-50,index=t.getUint16(a,true);
    if(signed10(t.getUint16(a+2,true))!==x ||
       t.getUint16(a+4,true)!==0x2400 ||
       t.getUint16(a+6,true)!==(x<0?0x9140:0x9100) ||
       (index+1)*64>tiles.byteLength)return false;
    glyphs.push({index,left:56+x});
  }
  if(!tiles.subarray(base,base+8192).some(v=>v!==tiles[base]))return false;
  const f=new Uint8ClampedArray(frame.buffer,frame.byteOffset,frame.byteLength);
  function write(i,c) {
    f[i]=(c>>10&31)*255/31;f[i+1]=(c>>5&31)*255/31;f[i+2]=(c&31)*255/31;f[i+3]=255;
  }
  for(let i=0;i<16384;i++){
    const v=tiles[base+(i>>1)]>>((i&1)*4)&15;
    write(i*4,col(0,v));
  }
  for(const g of glyphs)for(let i=0;i<256;i++){
    const v=tiles[g.index*64+(i>>2)]>>((i&3)*2)&3,c=col(1,v);
    if(v&&!(c&0x8000))write(4*((56+(i>>4))*128+g.left+(i&15)),c);
  }
  return true;
}

// The English attribute quiz has a full-screen 2bpp card, four 32×32 backing
// panels, two 16×16 glyph rows and native 4bpp choices from palette banks 3–6.
// Favorite Tool builds each picture from nine 8×8 entries, unlike Food/Color.
export function drawPixQuizChoices(frame,w,h,table,tiles,palette,{replaceTestFeed=false,identifyTestFeed}={}){
  if(w!==128||h!==128||frame.byteLength!==65536||table.byteLength<18*8||
     table.byteLength%8!==0||palette.byteLength<512)return false;
  const t=new DataView(table.buffer,table.byteOffset,table.byteLength);
  const pal=new DataView(palette.buffer,palette.byteOffset,palette.byteLength);
  const sg=v=>((v&1023)^512)-512;
  function read(i){
    const p=i*8,index=t.getUint16(p,true),rawX=t.getUint16(p+2,true),rawY=t.getUint16(p+4,true);
    const attr=t.getUint16(p+6,true), mode=attr&3;
    if(!(attr&0x8000)||mode>1)return null;
    const sw=8<<((rawY>>10)&7),sh=8<<((rawY>>13)&7),depth=mode?4:2;
    const size=sw*sh*depth/8,from=index*size;
    if(sw>128||sh>128||from+size>tiles.byteLength)return null;
    return {index,rawX,rawY,x:sg(rawX),y:sg(rawY),sw,sh,attr,bank:(attr>>8)&15,depth,from};
  }
  const bg=read(0), centers=[-48,-16,16,48];
  if(!bg||bg.index!==3||bg.rawX!==0||bg.rawY!==0x9000||bg.attr!==0x8000)return false;
  const parts=[];
  for(let s=0;s<4;s++){
    const o=read(s+1);
    if(!o||o.index!==35||o.x!==centers[s]||o.rawY!==0x4bf0||
       (o.attr&~0x0040)!==0x8100)return false;
    parts.push(o);
  }
  let title=0, subtitle=0, selector=0;
  const largeChoices=[0,0,0,0], tiledChoices=[0,0,0,0];
  const fore=[];
  for(let i=5;i<table.byteLength/8;i++){
    const o=read(i);
    if(!o)continue;
    if((o.attr&~0x0040)===0x8200&&o.sw===16&&o.sh===16&&
       ((o.y===39&&o.x>=-35&&o.x<=35&&(o.x+35)%10===0)|| (o.y===24&&o.x>=-25&&o.x<=25))){
      if(o.y===39)title|=1<<((o.x+35)/10);
      else subtitle++;
    }else if(o.bank>=3&&o.bank<=6&&(o.attr&~0x0040)===(0x8001|(o.bank<<8))){
      const bank=o.bank-3, cx=centers[bank];
      if(o.sw===32&&o.sh===32&&o.x===cx&&o.y===-16)largeChoices[bank]++;
      else if(o.sw===8&&o.sh===8){
        const c=(o.x-cx+8)/8,r=(-8-o.y)/8;
        if(Number.isInteger(r)&&Number.isInteger(c)&&r>=0&&r<3&&c>=0&&c<3)
          tiledChoices[bank]|=1<<(r*3+c);
        else return false;
      }else return false;
    }else if(o.index===46&&(o.attr&~0x0040)===0x8700&&
            o.rawY===0x4bf0&&centers.includes(o.x))selector++;
    else return false; // Exact dedicated scene only.
    fore.push(o);
  }
  const large=largeChoices.every(n=>n===1)&&tiledChoices.every(n=>n===0);
  const mosaic=tiledChoices.every(n=>n===0x1ff)&&largeChoices.every(n=>n===0);
  if(title!==0xff||subtitle<5||subtitle>6||selector!==1||(!large&&!mosaic))return false;
  if(!replaceTestFeed&&!identifyTestFeed?.(frame,w,h)){
    // Inspect pixels only after the exact quiz signature. Never cover a native
    // image or camera confirmation unless this is known disposable feed.
    for(let i=4;i<frame.byteLength;i+=4){
      if(frame[i]!==frame[0]||frame[i+1]!==frame[1]||frame[i+2]!==frame[2])return false;
    }
  }
  function draw(o,opaque){
    const left=64+o.x-(o.sw>>1), top=64-o.y-(o.sh>>1);
    for(let y=0;y<o.sh;y++)for(let x=0;x<o.sw;x++){
      const xx=left+x,yy=top+y;
      if(xx<0||xx>=128||yy<0||yy>=128)continue;
      const bit=(y*o.sw+x)*o.depth;
      const c=(tiles[o.from+(bit>>3)]>>(bit&7))&((1<<o.depth)-1);
      const color=pal.getUint16((o.bank*16+c)*2,true);
      if(!opaque&&(!c||(color&0x8000)))continue;
      const p=(yy*128+xx)*4;
      frame[p]=(color>>10&31)*255/31; frame[p+1]=(color>>5&31)*255/31;
      frame[p+2]=(color&31)*255/31; frame[p+3]=255;
    }
  }
  draw(bg,true);
  for(const o of [...parts,...fore])draw(o,false);
  return true;
}

// The stock attribute-quiz selfie preview draws one exact 128×128 2bpp
// face guide. Transparent indices leave the sensor image alone. This must
// only be called for visible preview frames, never for album/JPEG input.
export function drawPixSelfieGuide(frame,w,h,table,tiles,palette,live,identifyTestFeed) {
  if(w!==128||h!==128||frame.byteLength!==65536||
     table.byteLength<8||table.byteLength%8||tiles.byteLength<4096||
     palette.byteLength<8)return false;
  const t=new DataView(table.buffer,table.byteOffset,table.byteLength);
  const p=new DataView(palette.buffer,palette.byteOffset,palette.byteLength);
  if(t.getUint16(0,true)!==0||t.getUint16(2,true)!==0||
     t.getUint16(4,true)!==0x9000||t.getUint16(6,true)!==0x8000||
     p.getUint16(0,true)!==0x83e0||p.getUint16(2,true)!==0||
     p.getUint16(4,true)!==0||p.getUint16(6,true)!==0x7c1f)return false;
  for(let at=8;at<t.byteLength;at+=8)if(t.getUint16(at+6,true)&0x8000)return false;
  // Four proven on-outline pixel samples further fence off unrelated
  // full-screen sprites without scanning a frame or inventing artwork.
  const pixel=i=>tiles[i>>2]>>((i&3)*2)&3;
  if(pixel(6*128+60)!==3||pixel(35*128+29)!==3||
     pixel(44*128+100)!==3||pixel(100*128+12)!==3)return false;
  if(!live&&!identifyTestFeed?.(frame,w,h))return false;
  const rgb=p.getUint16(6,true),r=(rgb>>10&31)*255/31,g=(rgb>>5&31)*255/31,b=(rgb&31)*255/31;
  let drawn=false;
  for(let i=0;i<4096;i++){
    if(!tiles[i])continue;
    for(let j=0;j<4;j++){
      if(((tiles[i]>>(j*2))&3)!==3)continue;
      const at=(i*4+j)*4;
      frame[at]=r;frame[at+1]=g;frame[at+2]=b;frame[at+3]=255;drawn=true;
    }
  }
  return drawn;
}

// Exact original-English care notice for a sleeping pet in the room with the
// extra litter allocation. Other notices keep their existing render paths.
export function drawPixSleepingCareNotice(frame,width,height,table,tiles,palette) {
  if(width!==128||height!==128||frame.length!==65536||table.byteLength<37*8||
     table.byteLength%8||palette.byteLength<512||tiles.byteLength<5*8192)return false;
  const t=new DataView(table.buffer,table.byteOffset,table.byteLength);
  const pal=new DataView(palette.buffer,palette.byteOffset,palette.byteLength);
  const rgb=(bank,i)=>pal.getUint16((bank*16+i)*2,true);
  const sg=v=>((v&1023)^512)-512;
  const obj=i=>{
    const a=i*8,idx=t.getUint16(a,true),x=t.getUint16(a+2,true),y=t.getUint16(a+4,true),flag=t.getUint16(a+6,true);
    return {idx,x,y,flag};
  };
  const exact=(o,idx,x,y,flag)=>o.idx===idx&&o.x===x&&o.y===y&&o.flag===flag;
  const room=obj(0),litter=obj(1),card=obj(2),call=obj(36);
  if(!exact(room,0,0,0x9000,0x8001)||
     litter.x!==0x2f||litter.y!==0x27ca||(litter.flag&~4)!==0x8101||
     !exact(card,4,0,0x9000,0x9201)|| call.x!==0x30|| call.y!==0x4830|| call.flag!==0x9401||
     rgb(1,13)!==0x7ee0||rgb(1,14)!==0x7fe0||
     rgb(2,0)!==0x83e0||rgb(2,6)!==0x7d80||rgb(2,13)!==0x7fb8||
     rgb(2,14)!==0x7fdb||rgb(2,15)!==0x7fff||
     rgb(3,0)!==0x83e0||rgb(3,1)!==0x000c||
     rgb(4,13)!==0x7e10||rgb(4,14)!==0x7ec0||rgb(4,15)!==0x7fff)return false;
  if(litter.idx*128+128>tiles.length||call.idx*512+512>tiles.length)return false;
  const glyphs=[];
  const rows=[[0x2417,[-45,-35,-25,-15,-5,5,15,25,35,45]],
              [0x2408,[-15,-5,5,15]],
              [0x27f9,[-45,-35,-25,-15,-5,5,15,25,35,45]],
              [0x27ea,[-40,-30,-20,-10,0,10,20,30,40]]];
  let slot=3;
  for(const [y,xs] of rows)for(const x of xs){
    const o=obj(slot++);
    if(o.y!==y||sg(o.x)!==x||o.flag!==(x<0?0x9340:0x9300)||
       o.idx<128||o.idx*64+64>tiles.length)return false;
    glyphs.push(o);
  }
  for(let i=37;i<table.byteLength/8;i++)if(t.getUint16(i*8+6,true)&0x8000)return false;

  function draw(o,w,depth,opaque=false){
    const stride=w*w*depth/8,from=o.idx*stride,bank=(o.flag>>8)&15;
    const l=64+sg(o.x)-(w>>1),top=64-sg(o.y)-(w>>1),mask=(1<<depth)-1;
    for(let y=Math.max(0,-top);y<Math.min(w,128-top);y++)
      for(let x=Math.max(0,-l);x<Math.min(w,128-l);x++){
        const bit=(y*w+((o.flag&4)?w-1-x:x))*depth,c=(tiles[from+(bit>>3)]>>(bit&7))&mask;
        const color=rgb(bank,c);
        if(!opaque&&(!c||(color&0x8000)))continue;
        const i=((top+y)*128+x+l)*4;
        frame[i]=(color>>10&31)*255/31;
        frame[i+1]=(color>>5&31)*255/31;
        frame[i+2]=(color&31)*255/31;
        frame[i+3]=255;
      }
  }
  draw(room,128,4,true);draw(litter,16,4);draw(card,128,4);
  for(const o of glyphs)draw(o,16,2);
  draw(call,32,4);
  return true;
}
