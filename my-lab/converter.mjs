/* Derived from ParaLab GPL-3.0-or-later revision d8d36878a512b9e0b499b910ee2c42ccea3c2782. Source build only; no game data. */
/*
 * Paramix Studio core: reads and writes the asset archive of Paradise ROM dumps.
 * Pure functions on Uint8Array, no DOM. Runs in the browser and in Node (tests).
 *
 * Author: mameise
 */
(function (root) {
'use strict';

const ASSET_BASE = 0x111000;          // ARC root in flash (all editions)
const ARC_MAGIC = 0x32435241;        // On-device signature shared by .ARC and .ARC2 files
const EDITIONS = { 1: 'Land', 2: 'Water', 3: 'Sky', 4: 'Jade Forest', 5: 'Tropical', 6: 'Glacier', 7: 'Tropical/Glacier', 8: 'Neon Planets' };

// ------------------------------------------------------------------ helpers
const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
/* 1.7.3 test11: an ID page counts when its footer fits (+0xFF8 = C minus ID, +0xFFC its inverse); Tropical/Glacier
 * (0xD29000) first. A Glacier was read as Land: at 0xD49000 it has its own save data (or an ID a Studio up to 1.2.11
 * wrote there) whose first word can be 1..6. Without a fitting footer the first word as before. */
const ED_C = [0, 0x70169E2C, 0x70169E2C, 0x70169E2C, 0x849633DB, 0x96CB83B8, 0x96CB83B8, 0x99431749];
function edPage(rom, p) {
  if (p + 0x1000 > rom.length) return 0;
  const v = u32(rom, p), k = u32(rom, p + 0xFF8);
  if (u32(rom, p + 0xFFC) !== (~k >>> 0)) return 0;
  const footer = (k + v) >>> 0;
  if ((p === 0xD85000 || p === 0xEFD000) && v === 7 && footer === ED_C[7]) return 8;
  if ((p === 0xD29000 || p === 0xEFD000) && v === 4 && footer === ED_C[5]) return 7;
  if (v < 1 || v > 6 || (p === 0xD85000) ||
      (p === 0xD29000 && v < 5) || (p === 0xD49000 && v > 4)) return 0;
  return footer === ED_C[v] ? v : 0;
}
function editionIdOf(rom) {
  for (const p of [0xD85000, 0xD29000, 0xD49000, 0xEFD000]) { const v = edPage(rom, p); if (v) return v; }   // 0xEFD000: clean ROM (1.7.3 test13)
  for (const p of [0xD49000, 0xD29000]) { const v = p + 4 <= rom.length ? u32(rom, p) : 0; if (v >= 1 && v <= 6) return v; }
  return 0;
}
const s8 = (v) => (v & 0x80 ? v - 256 : v);
function w16(b, o, v) { b[o] = v & 255; b[o + 1] = (v >> 8) & 255; }
function w32(b, o, v) { b[o] = v & 255; b[o + 1] = (v >>> 8) & 255; b[o + 2] = (v >>> 16) & 255; b[o + 3] = (v >>> 24) & 255; }
function concat(parts) {
  let n = 0; for (const p of parts) n += p.length;
  const out = new Uint8Array(n); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
function rgb565ToRgb(v) { return [((v >> 11) & 31) * 255 / 31 | 0, ((v >> 5) & 63) * 255 / 63 | 0, (v & 31) * 255 / 31 | 0]; }
function rgbTo565(r, g, b) { return (((r * 31 + 127) / 255 | 0) << 11) | (((g * 63 + 127) / 255 | 0) << 5) | ((b * 31 + 127) / 255 | 0); }

// ------------------------------------------------------------------- ARC
function arcParse(buf, off) {
  if (!Number.isSafeInteger(off) || off < 0 || off + 16 > buf.length || u32(buf, off) !== ARC_MAGIC)
    throw new Error('no ARC archive at 0x' + off.toString(16));
  const chk = u32(buf, off + 4), length = u32(buf, off + 8), n = u32(buf, off + 12);
  if (length > buf.length - off - 16 || n > 4096 || n > Math.floor(length / 16))
    throw new Error('invalid ARC directory');
  const ents = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const e = off + 16 + 16 * i;
    const entry = { flags: u32(buf, e), offset: u32(buf, e + 4), clen: u32(buf, e + 8), ulen: u32(buf, e + 12) };
    total += entry.ulen;
    if (entry.offset < 16 + 16 * n || entry.offset + Math.max(entry.clen, entry.ulen) > 16 + length ||
        total > length - 16 * n)
      throw new Error('invalid ARC entry bounds');
    ents.push(entry);
  }
  return { chk, length, ents };
}
function arcChecksum(buf, off, length) {
  let s = 0; const end = off + 16 + length;
  for (let i = off + 8; i < end; i++) s = (s + buf[i]) >>> 0;
  return s;
}
function arcFiles(buf, off) {
  return arcParse(buf, off).ents.map(e => buf.slice(off + e.offset, off + e.offset + e.ulen));
}
function arcBuild(files) {
  const n = files.length;
  let pos = 16 + 16 * n;
  const ents = [], body = [];
  for (const f of files) {
    const pad = (4 - pos % 4) % 4; if (pad) { body.push(new Uint8Array(pad)); pos += pad; }
    const aligned = f.length + ((4 - f.length % 4) % 4);
    ents.push([0, pos, aligned, f.length]);
    body.push(f); if (aligned > f.length) body.push(new Uint8Array(aligned - f.length));
    pos += aligned;
  }
  const out = new Uint8Array(pos);
  w32(out, 0, ARC_MAGIC); w32(out, 8, pos - 16); w32(out, 12, n);
  ents.forEach((e, i) => e.forEach((v, k) => w32(out, 16 + 16 * i + 4 * k, v)));
  out.set(concat(body), 16 + 16 * n);
  w32(out, 4, arcChecksum(out, 0, pos - 16));
  return out;
}

// ------------------------------------------------------------ sprite pack
function packSplit(pack) {
  const first = u32(pack, 0), n = first / 4;
  if (!n || !Number.isInteger(n) || n > 65536 || first > pack.length)
    throw new Error('invalid sprite index');
  const entries = [];
  for (let i = 0, offset = first; i < n; i++) {
    const end = i + 1 < n ? u32(pack, 4 * (i + 1)) : pack.length;
    if (end < offset || end > pack.length) throw new Error('invalid sprite entry bounds');
    entries.push(pack.slice(offset, end));
    offset = end;
  }
  return entries;
}
function packJoin(entries) {
  const n = entries.length; let pos = 4 * n;
  const offs = [], parts = [];
  for (const e of entries) {
    const pad = (4 - pos % 4) % 4; if (pad) { parts.push(new Uint8Array(pad)); pos += pad; }
    offs.push(pos); parts.push(e); pos += e.length;
  }
  const head = new Uint8Array(4 * n); offs.forEach((o, i) => w32(head, 4 * i, o));
  return concat([head, ...parts]);
}

// ----------------------------------------------------------- sprite data
function spriteHeader(e) {
  return {
    dataLength: u32(e, 0), flags: e[4], bpp: e[5], numSprites: u16(e, 6), sw: e[8], sh: e[9],
    ox: s8(e[10]), oy: s8(e[11]), iw: e[12], ih: e[13], palBpp: e[14], numPal: e[15],
    transp: u16(e, 16), palOffset: u16(e, 18), pixOffset: u16(e, 20),
  };
}
function characterPaletteVariants(entries) {
  let match = null;
  for (const [index, entry] of entries.entries()) {
    const h = spriteHeader(entry);
    if (h.numPal !== 16 || h.bpp !== 2 || h.sw !== 64 || h.sh !== 64 || h.numSprites !== 1 ||
        h.palOffset + 512 > entry.length) continue;
    const bytes = entry.subarray(h.palOffset, h.palOffset + 512);
    const valid = Array.from({ length: 16 }, (_, i) => i * 32)
      .every(offset => u16(bytes, offset) === 0x07e0 && u16(bytes, offset + 2) === 12);
    if (!valid) continue;
    if (match) return null;
    match = { index, offset: h.palOffset, bytes };
  }
  return match;
}
const F_TRANSP = 0x04, F_LZ4 = 0x08, F_RLE_BYTE = 0x20, F_RLE_WORD = 0x40, F_XOR = 0x80;
const F_COMPRESSED = F_LZ4 | F_RLE_BYTE | F_RLE_WORD;
const BITS = { 0: 1, 1: 2, 2: 4, 3: 8 };
// Tag used only by the opt-in Tropical LZ4 prototype, after removing sprite XOR.
const LEGACY_LZ4_TAG = [0x80, 0x80, 0x80, 0x80, 0x50, 0x4C, 0x5A, 0x34];

function rleDecode(d, word, maxLength = Infinity) {
  const out = []; let i = 0;
  if (!word) {
    while (i < d.length) {
      const c = d[i++]; if (c === 0) break;
      if (out.length + (c & 0x7f) > maxLength) throw new Error('sprite RLE exceeds pixel data size');
      if (c & 0x80) { const n = c & 0x7f; for (let k = 0; k < n; k++) out.push(d[i + k]); i += n; }
      else { const v = d[i++]; for (let k = 0; k < c; k++) out.push(v); }
    }
  } else {
    while (i + 4 <= d.length) {
      const c = u32(d, i); i += 4; if (c === 0) break;
      const count = c & 0x80000000 ? c & 0x0fffffff : c;
      if (out.length + count * 4 > maxLength) throw new Error('sprite RLE exceeds pixel data size');
      if (c & 0x80000000) { const n = (c & 0x0fffffff) * 4; for (let k = 0; k < n; k++) out.push(d[i + k]); i += n; }
      else { for (let r = 0; r < c; r++) for (let k = 0; k < 4; k++) out.push(d[i + k]); i += 4; }
    }
  }
  return Uint8Array.from(out);
}
function rleEncode(data) {
  const out = []; let lit = []; let i = 0;
  const flush = () => { while (lit.length) { const c = lit.splice(0, 127); out.push(0x80 | c.length, ...c); } };
  while (i < data.length) {
    let j = i; while (j < data.length && data[j] === data[i] && j - i < 127) j++;
    const run = j - i;
    if (run >= 3) { flush(); out.push(run, data[i]); } else { for (let k = i; k < j; k++) lit.push(data[k]); }
    i = j;
  }
  flush(); out.push(0);
  return Uint8Array.from(out);
}

/* LZ4 block (sequences: token, literals, offset, match; the last one only literals), hash chains */
function lzEnc(src, standard = false) {
  const n = src.length, out = [], head = new Int32Array(4096).fill(-1), prev = new Int32Array(n).fill(-1);
  const h4 = (i) => ((src[i] | src[i + 1] << 8 | src[i + 2] << 16 | src[i + 3] << 24) * 2654435761 >>> 20) & 4095;
  const put = (v) => { while (v >= 255) { out.push(255); v -= 255; } out.push(v); };
  let i = 0, lit = 0;
  const emit = (ml, off) => {
    const ll = i - lit; out.push(((ll >= 15 ? 15 : ll) << 4) | (ml ? (ml - 4 >= 15 ? 15 : ml - 4) : 0));
    if (ll >= 15) put(ll - 15);
    for (let k = lit; k < i; k++) out.push(src[k]);
    if (ml) { out.push(off & 255, off >> 8); if (ml - 4 >= 15) put(ml - 19); }
  };
  const ins = (p) => { if (p + 4 <= n) { const h = h4(p); prev[p] = head[h]; head[h] = p; } };
  // The device uses ordinary LZ4 for sprites. Guest pages also accept matches
  // ending at the end of the block, so keep the existing packing for those.
  const matchLimit = standard ? n - 5 : n;
  const matchStart = standard ? n - 12 : n - 4;
  while (i <= matchStart) {
    let best = 0, bo = 0;
    for (let c = head[h4(i)], d = 0; c >= 0 && d < 256 && i - c <= 0xFFFF; c = prev[c], d++) {
      let l = 0; while (i + l < matchLimit && src[c + l] === src[i + l]) l++;
      if (l > best) { best = l; bo = i - c; if (i + l === matchLimit) break; }
    }
    if (best >= 4) { emit(best, bo); for (let k = 0; k < best; k++) ins(i + k); i += best; lit = i; }
    else { ins(i); i++; }
  }
  i = n; emit(0, 0);
  return new Uint8Array(out);
}
function lzDecodeSprite(data, size) {
  const out = new Uint8Array(size);
  let ip = 0, op = 0;
  const read = () => {
    if (ip >= data.length) throw new Error('truncated sprite LZ4 block');
    return data[ip++];
  };
  const length = (n) => {
    if (n === 15) {
      let next;
      do { next = read(); n += next; } while (next === 255);
    }
    return n;
  };
  while (ip < data.length) {
    const token = read(), literals = length(token >>> 4);
    if (literals > data.length - ip || literals > size - op) throw new Error('invalid sprite LZ4 literal length');
    out.set(data.subarray(ip, ip + literals), op);
    ip += literals; op += literals;
    if (ip === data.length) break;
    const offset = read() | (read() << 8), match = length(token & 15) + 4;
    if (!offset || offset > op || match > size - op) throw new Error('invalid sprite LZ4 match');
    for (let i = 0; i < match; i++, op++) out[op] = out[op - offset];
  }
  if (op !== size) throw new Error('invalid sprite LZ4 pixel data size');
  return out;
}

function spritePayload(raw, lz4, encrypted) {
  const data = lz4 ? lzEnc(raw, true) : rleEncode(raw);
  return encrypted ? data.map(b => b ^ 0x53) : data;
}

/** Decode one sprite entry. Returns header, palettes, raw index cells and
 *  composed subimages as RGBA (palette set `palSet`). */
function spriteDecode(e, palSet = 0, bounded = false, frame = null) {
  const h = spriteHeader(e);
  const n = h.numSprites, w = h.sw, hh = h.sh, npx = w * hh;
  const iw = Math.max(1, h.iw), ih = Math.max(1, h.ih);
  const cellsPerFrame = iw * ih;
  if (frame !== null && (!Number.isInteger(frame) || frame < 0 || (frame + 1) * cellsPerFrame > n))
    throw new RangeError('Sprite frame outside entry');
  const first = frame === null ? 0 : frame * cellsPerFrame;
  const end = frame === null ? n : first + cellsPerFrame;
  let cells = [], palettes = null, direct = h.bpp >= 0x10;
  if (direct) {
    for (let s = first; s < end; s++) {
      const c = new Uint16Array(npx);
      for (let k = 0; k < npx; k++) c[k] = u16(e, h.pixOffset + 2 * (s * npx + k));
      cells.push(c);
    }
  } else {
    const bits = BITS[h.bpp]; if (!bits) throw new Error('unknown bpp ' + h.bpp);
    const ncol = 1 << bits, paletteCount = Math.max(1, h.numPal);
    const comp = h.flags & F_COMPRESSED, enc = h.flags & F_XOR, lz4 = h.flags & F_LZ4;
    const bp = h.pixOffset, raws = [], paddedSize = Math.ceil(npx * bits / 32) * 4;
    if (lz4 && (h.dataLength > e.length || bp + 8 * n > h.dataLength || (comp & ~F_LZ4) ||
        h.palOffset < 24 || h.palOffset + 2 * ncol * paletteCount > bp)) throw new Error('invalid sprite LZ4 table');
    palettes = [];
    for (let p = 0; p < paletteCount; p++) {
      const pal = []; for (let k = 0; k < ncol; k++) pal.push(u16(e, h.palOffset + 2 * (p * ncol + k)));
      palettes.push(pal);
    }
    if (comp) {
      for (let s = first; s < end; s++) {
        let off = u32(e, bp + 8 * s); const ln = u32(e, bp + 8 * s + 4);
        const unc = off & 0x80000000; off &= 0x7fffffff;
        if (lz4 && (off < 8 * n || ln > h.dataLength - bp - off || (unc && ln !== paddedSize))) throw new Error('invalid sprite LZ4 cell range');
        let d = e.slice(bp + off, bp + off + ln);
        if (enc) d = d.map(x => x ^ 0x53);
        if (!unc) {
          const tagged = enc && comp === F_RLE_BYTE && LEGACY_LZ4_TAG.every((v, i) => d[i] === v);
          if (tagged) {
            if (d.length < 11 || u16(d, 8) !== paddedSize || paddedSize > 0x4000) throw new Error('invalid tagged LZ4 cell size');
            d = lzDecodeSprite(d.subarray(10), paddedSize);
          } else {
            d = lz4 ? lzDecodeSprite(d, paddedSize) : rleDecode(d, h.flags & F_RLE_WORD, bounded ? paddedSize : Infinity);
          }
        }
        raws.push(d);
      }
    } else {
      const sz = Math.ceil(npx * bits / 8);
      for (let s = first; s < end; s++) { let d = e.slice(bp + s * sz, bp + (s + 1) * sz); if (enc) d = d.map(x => x ^ 0x53); raws.push(d); }
    }
    const mask = ncol - 1;
    for (const d of raws) {
      const c = new Uint8Array(npx);
      for (let k = 0; k < npx; k++) {
        const bit = k * bits, byte = (bit >> 3) < d.length ? d[bit >> 3] : 0;
        c[k] = (byte >> (bit & 7)) & mask;
      }
      cells.push(c);
    }
  }
  const nsub = Math.floor(cells.length / cellsPerFrame);
  const W = w * iw, H = hh * ih, subs = [];
  const pal = palettes ? palettes[Math.min(palSet, palettes.length - 1)].map(rgb565ToRgb) : null;
  const transp = !!(h.flags & F_TRANSP);
  for (let si = 0; si < nsub; si++) {
    const px = new Uint8ClampedArray(W * H * 4);
    for (let gy = 0; gy < ih; gy++) for (let gx = 0; gx < iw; gx++) {
      const c = cells[si * iw * ih + gy * iw + gx];
      for (let k = 0; k < npx; k++) {
        const v = c[k], x = gx * w + (k % w), y = gy * hh + ((k / w) | 0), o = (y * W + x) * 4;
        if (transp && v === h.transp) { px[o + 3] = 0; continue; }
        const rgb = pal ? pal[v] : rgb565ToRgb(v);
        px[o] = rgb[0]; px[o + 1] = rgb[1]; px[o + 2] = rgb[2]; px[o + 3] = 255;
      }
    }
    subs.push({ w: W, h: H, data: px });
  }
  return { header: h, palettes, cells, subs, width: W, height: H };
}

// ------------------------------------------------------------ quantizing
/** Median cut with k-means refinement. pixels: array of [r,g,b]. */
function quantize(pixels, ncolors) {
  const uniq = new Map();
  for (const p of pixels) { const k = (p[0] << 16) | (p[1] << 8) | p[2]; uniq.set(k, (uniq.get(k) || 0) + 1); }
  let cols = [...uniq.entries()].map(([k, n]) => [(k >> 16) & 255, (k >> 8) & 255, k & 255, n]);
  if (cols.length <= ncolors) return cols.map(c => c.slice(0, 3));
  let boxes = [cols];
  while (boxes.length < ncolors) {
    let bi = -1, best = -1, ch = 0;
    boxes.forEach((b, i) => {
      if (b.length < 2) return;
      for (let c = 0; c < 3; c++) {
        let lo = 255, hi = 0; for (const p of b) { if (p[c] < lo) lo = p[c]; if (p[c] > hi) hi = p[c]; }
        const score = (hi - lo) * Math.log2(1 + b.reduce((s, p) => s + p[3], 0));
        if (score > best) { best = score; bi = i; ch = c; }
      }
    });
    if (bi < 0) break;
    const b = boxes[bi].sort((a, c) => a[ch] - c[ch]);
    const total = b.reduce((s, p) => s + p[3], 0); let acc = 0, cut = 1;
    for (let i = 0; i < b.length - 1; i++) { acc += b[i][3]; if (acc >= total / 2) { cut = i + 1; break; } }
    boxes.splice(bi, 1, b.slice(0, cut), b.slice(cut));
  }
  let centers = boxes.map(b => { const t = b.reduce((s, p) => s + p[3], 0); return [0, 1, 2].map(c => b.reduce((s, p) => s + p[c] * p[3], 0) / t); });
  for (let it = 0; it < 20; it++) {                      // k-means on unique colors, weighted
    const sum = centers.map(() => [0, 0, 0, 0]);
    for (const p of cols) {
      let bi = 0, bd = 1e18;
      for (let i = 0; i < centers.length; i++) { const c = centers[i]; const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; bi = i; } }
      const s = sum[bi]; s[0] += p[0] * p[3]; s[1] += p[1] * p[3]; s[2] += p[2] * p[3]; s[3] += p[3];
    }
    let moved = 0;
    centers = centers.map((c, i) => { const s = sum[i]; if (!s[3]) return c; const n = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; moved += Math.abs(n[0] - c[0]) + Math.abs(n[1] - c[1]) + Math.abs(n[2] - c[2]); return n; });
    if (moved < 0.5) break;
  }
  return centers.map(c => c.map(v => Math.round(v)));
}
function nearestIndex(pal, r, g, b, skip) {
  let bi = 0, bd = 1e18;
  for (let i = 0; i < pal.length; i++) {
    if (i === skip) continue;
    const c = pal[i]; const d = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2;
    if (d < bd) { bd = d; bi = i; }
  }
  return bi;
}

// -------------------------------------------------------------- encoding
/**
 * Re-encode a sprite from RGBA subimages, keeping cell size, grid, count
 * and anchor of the original entry.
 *   opts.keepPalette: map onto the original palettes (forced for sprites
 *                     with more than one palette set: colour variants)
 *   opts.allowMoreColors: palette sprites may go up to 8 bpp
 */
function spriteEncode(orig, subs, opts = {}) {
  const h = spriteHeader(orig);
  const n = h.numSprites, w = h.sw, hh = h.sh, npx = w * hh;
  const iw = Math.max(1, h.iw), ih = Math.max(1, h.ih);
  const W = w * iw, H = hh * ih;
  if (subs.length * iw * ih !== n) throw new Error('subimage count does not match');
  for (const s of subs) if (s.w !== W || s.h !== H) throw new Error('subimage size does not match');
  const cellRGBA = (si, gx, gy, k) => { const x = gx * w + (k % w), y = gy * hh + ((k / w) | 0), o = (y * W + x) * 4; return subs[si].data.subarray(o, o + 4); };
  const forEachCell = (fn) => { for (let si = 0; si < subs.length; si++) for (let gy = 0; gy < ih; gy++) for (let gx = 0; gx < iw; gx++) fn(si, gx, gy); };

  // direct colour: raw RGB565, uncompressed, same layout as original
  if (h.bpp >= 0x10) {
    const tr = h.transp, hasT = !!(h.flags & F_TRANSP);
    const out = new Uint8Array(24 + n * npx * 2);
    let s = 0;
    forEachCell((si, gx, gy) => {
      for (let k = 0; k < npx; k++) {
        const p = cellRGBA(si, gx, gy, k);
        let v = (hasT && p[3] < 128) ? tr : rgbTo565(p[0], p[1], p[2]);
        if (hasT && p[3] >= 128 && v === tr) v ^= 1;     // keep visible pixels visible
        w16(out, 24 + 2 * (s * npx + k), v);
      }
      s++;
    });
    writeHeader(out, { dataLength: out.length, flags: h.flags & ~(F_COMPRESSED | F_XOR), bpp: 0x11, numSprites: n, sw: w, sh: hh, ox: h.ox, oy: h.oy, iw: h.iw, ih: h.ih, palBpp: 0x11, numPal: 0, transp: tr, palOffset: 24, pixOffset: 24 });
    return out;
  }

  let keep = opts.keepPalette || h.numPal > 1;
  let bpp = h.bpp, palBlock, transpIdx, indexOf, origCells;
  const lz4 = !!(h.flags & F_LZ4);
  let anyTransparent = false;
  for (const s of subs) for (let i = 3; i < s.data.length; i += 4) if (s.data[i] < 128) { anyTransparent = true; break; }
  const origTransp = !!(h.flags & F_TRANSP);
  let figureMode = false;

  if (opts.figure && !keep) {
    // Character parts: if every colour already exists in the original palette,
    // keep it (the game's colour variants keep working). Otherwise use the
    // "fixed colour" layout: slots 2-7 are recoloured by the game per tama,
    // so they stay unused; near black goes to slot 1 (0x000C in every variant).
    const pal0 = spriteDecode(orig).palettes[0].map(rgb565ToRgb);
    let fits = true;
    outer: for (const s of subs) for (let i = 0; i < s.data.length; i += 4) {
      if (s.data[i + 3] < 128) continue;
      let ok = false;
      for (let k = 1; k < pal0.length; k++) { if (FIG_NOVAR && k >= 2 && k <= 7) continue; const c = pal0[k]; if (Math.abs(c[0] - s.data[i]) <= 8 && Math.abs(c[1] - s.data[i + 1]) <= 8 && Math.abs(c[2] - s.data[i + 2]) <= 8) { ok = true; break; } }
      if (!ok) { fits = false; break outer; }
    }
    if (fits && h.bpp === 2) keep = true; else figureMode = h.bpp === 2;
  }

  if (keep) {
    const dec = spriteDecode(orig);
    const pal0 = dec.palettes[0].map(rgb565ToRgb);
    transpIdx = origTransp ? h.transp : -1;
    const ncol = 1 << BITS[bpp];
    palBlock = orig.slice(h.palOffset, h.palOffset + 2 * ncol * Math.max(1, h.numPal));
    // FIG_NOVAR: own pictures never land in slots 2-7 (the game recolours them per Tama, on the field too)
    const pk = opts.figure && FIG_NOVAR ? pal0.map((c, i) => (i >= 2 && i <= 7 ? [1e6, 1e6, 1e6] : c)) : pal0;
    if (lz4 || opts.preservePaletteIndices) origCells = dec.cells;
    indexOf = (p, original) => {
      if (p[3] < 128 && transpIdx >= 0) return transpIdx;
      // Equal colours in the base palette can differ in another variant.
      const colour = pk[original];
      if (original !== transpIdx && colour && colour.every((c, i) => c === p[i])) return original;
      return nearestIndex(pk, p[0], p[1], p[2], transpIdx);
    };
  } else if (figureMode) {
    const FREE = [8, 9, 10, 11, 12, 13, 14, 15];
    // FIG_QUANT2: the outline colour of the game (0x000C = 0,0,98) also counts as dark (it took one of the 8 slots)
    const dark = FIG_QUANT2 ? (r, g, b) => r + g + b < 90 || (r <= 8 && g <= 8 && b <= 106) : (r, g, b) => r + g + b < 90;
    const opaque = [];
    for (const s of subs) for (let i = 0; i < s.data.length; i += 4) if (s.data[i + 3] >= 128 && !dark(s.data[i], s.data[i + 1], s.data[i + 2])) opaque.push([s.data[i], s.data[i + 1], s.data[i + 2]]);
    const pal = !opaque.length ? [] : FIG_QUANT2 ? mergeColours(opaque, FREE.length) : quantize(opaque, FREE.length);
    transpIdx = 0;
    palBlock = new Uint8Array(32);
    w16(palBlock, 0, 0x07e0); w16(palBlock, 2, 0x000c);
    pal.forEach((c, k) => w16(palBlock, 2 * FREE[k], rgbTo565(c[0], c[1], c[2])));
    const cache = new Map();
    indexOf = (p) => {
      if (p[3] < 128) return 0;
      if (dark(p[0], p[1], p[2]) || !pal.length) return 1;
      const key = (p[0] << 16) | (p[1] << 8) | p[2];
      let v = cache.get(key);
      if (v === undefined) { v = FREE[nearestIndex(pal, p[0], p[1], p[2], -1)]; cache.set(key, v); }
      return v;
    };
  } else {
    const useT = origTransp || anyTransparent;
    const opaque = [];
    for (const s of subs) for (let i = 0; i < s.data.length; i += 4) if (!useT || s.data[i + 3] >= 128) opaque.push([s.data[i], s.data[i + 1], s.data[i + 2]]);
    let maxBits = BITS[bpp];
    if (opts.allowMoreColors) maxBits = Math.max(maxBits, 8);
    const avail = (1 << maxBits) - (useT ? 1 : 0);
    let pal = opaque.length ? quantize(opaque, avail) : [[0, 0, 0]];
    let bits = BITS[bpp];
    while ((1 << bits) - (useT ? 1 : 0) < pal.length && bits < 8) bits *= 2;
    bpp = { 1: 0, 2: 1, 4: 2, 8: 3 }[bits];
    const ncol = 1 << bits;
    transpIdx = useT ? 0 : -1;
    const full = useT ? [[0, 0, 0], ...pal] : pal.slice();
    while (full.length < ncol) full.push([0, 0, 0]);
    palBlock = new Uint8Array(2 * ncol);
    full.forEach((c, i) => w16(palBlock, 2 * i, rgbTo565(c[0], c[1], c[2])));
    if (useT) w16(palBlock, 0, 0x07e0);            // like the originals: slot 0 holds the colour key
    const cache = new Map();
    const palIdx = useT ? full.slice(1, pal.length + 1) : full.slice(0, pal.length);
    indexOf = (p) => {
      if (useT && p[3] < 128) return 0;
      const key = (p[0] << 16) | (p[1] << 8) | p[2];
      let v = cache.get(key);
      if (v === undefined) { v = nearestIndex(palIdx, p[0], p[1], p[2], -1) + (useT ? 1 : 0); cache.set(key, v); }
      return v;
    };
  }

  const bits = BITS[bpp], encrypted = !lz4 || !!(h.flags & F_XOR);
  const datas = [];
  forEachCell((si, gx, gy) => {
    const raw = new Uint8Array(lz4 ? Math.ceil(npx * bits / 32) * 4 : Math.ceil(npx * bits / 8));
    const origCell = origCells && origCells[si * iw * ih + gy * iw + gx];
    for (let k = 0; k < npx; k++) {
      const v = indexOf(cellRGBA(si, gx, gy, k), origCell && origCell[k]);
      const bit = k * bits; raw[bit >> 3] |= v << (bit & 7);
    }
    datas.push(spritePayload(raw, lz4, encrypted));
  });
  const palOff = 24, pixOff = palOff + palBlock.length, tblLen = 8 * n;
  let pos = pixOff + tblLen; const tbl = [], body = [];
  for (const d of datas) {
    const pad = (4 - pos % 4) % 4; if (pad) { body.push(new Uint8Array(pad)); pos += pad; }
    tbl.push([pos - pixOff, d.length]); body.push(d); pos += d.length;
  }
  // 1.7.3 test21 SPR_ALIGN: the length a multiple of 4 like every original. The playdate sends the Tama's own pictures
  // and sums them up in 32-bit words: an odd length (own pictures) made the other Paradise refuse it at about 90 %.
  if (SPR_ALIGN) pos = (pos + 3) & ~3;
  const out = new Uint8Array(pos);
  const useT = transpIdx >= 0;
  writeHeader(out, { dataLength: pos, flags: (encrypted ? F_XOR : 0) | (lz4 ? F_LZ4 : F_RLE_BYTE) | 0x03 | (useT ? F_TRANSP : 0), bpp, numSprites: n, sw: w, sh: hh, ox: h.ox, oy: h.oy, iw: h.iw, ih: h.ih, palBpp: 0x11, numPal: keep ? Math.max(1, h.numPal) : 1, transp: useT ? transpIdx : 0, palOffset: palOff, pixOffset: pixOff });
  out.set(palBlock, palOff);
  tbl.forEach((t, i) => { w32(out, pixOff + 8 * i, t[0]); w32(out, pixOff + 8 * i + 4, t[1]); });
  out.set(concat(body), pixOff + tblLen);
  if (opts.keepLength) {
    // Eye sprites: the game checks their byte length (a different length makes
    // a substitute character hatch). Pad with zeros to the original length.
    if (out.length > orig.length) throw new Error('eye image too detailed: ' + out.length + ' bytes, at most ' + orig.length + ' allowed');
    const padded = new Uint8Array(orig.length); padded.set(out); w32(padded, 0, orig.length);
    return padded;
  }
  return out;
}
const SPR_ALIGN = true;
/* 1.7.3 test25 FIG_NOVAR: an own picture whose colours all exist in the original palette kept that palette, also for
 * colours that sit in slots 2-7. The game recolours those per Tama (colour, field), so the small Tama on the field
 * showed fewer colours or a red tint (Glacier: Icy Irukatchi, Ginjirotchi, Yukiraratchi). Those slots are left out. */
const FIG_NOVAR = true;
/* 1.7.5 FIG_QUANT2 (user: Irukatchi on Icy Irukatchi, small picture: the shine on the head had the wrong colour): the
 * 8 free colours of a character picture. The outline colour no longer takes one, and with more than 8 colours the
 * two closest are joined step by step (weighted by how often they occur), so a small bright spot keeps its colour. */
const FIG_QUANT2 = true;
function mergeColours(px, n) {
  const m = new Map();
  for (const p of px) { const k = (p[0] << 16) | (p[1] << 8) | p[2]; const e = m.get(k); if (e) e.n++; else m.set(k, { r: p[0], g: p[1], b: p[2], n: 1 }); }
  const c = [...m.values()];
  while (c.length > n) {
    let bi = 0, bj = 1, bd = Infinity;
    for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) {
      const a = c[i], b = c[j], dr = a.r - b.r, dg = a.g - b.g, db = a.b - b.b;
      const d = (2 * dr * dr + 4 * dg * dg + 3 * db * db) * (a.n * b.n / (a.n + b.n));
      if (d < bd) { bd = d; bi = i; bj = j; }
    }
    const a = c[bi], b = c[bj], t = a.n + b.n;
    // the joined colour: the more frequent one (no mixed colours that were never drawn)
    c[bi] = a.n >= b.n ? { r: a.r, g: a.g, b: a.b, n: t } : { r: b.r, g: b.g, b: b.b, n: t };
    c.splice(bj, 1);
  }
  return c.map((e) => [e.r, e.g, e.b]);
}
/** SPR_ALIGN: a character picture with a length that is not a multiple of 4 (own pictures before 1.7.3 test21),
 *  padded with zeros; null when it is fine. */
function spriteAlign(e) {
  if (!SPR_ALIGN || !e || e.length < 24) return null;
  const n = u32(e, 0); if (!(n & 3) || n < 24 || n > e.length + 3) return null;   // the stored entry may already be padded
  const out = new Uint8Array((n + 3) & ~3); out.set(e.subarray(0, Math.min(n, out.length))); w32(out, 0, out.length); return out;
}
function writeHeader(b, h) {
  w32(b, 0, h.dataLength); b[4] = h.flags; b[5] = h.bpp; w16(b, 6, h.numSprites); b[8] = h.sw; b[9] = h.sh;
  b[10] = h.ox & 255; b[11] = h.oy & 255; b[12] = h.iw; b[13] = h.ih; b[14] = h.palBpp; b[15] = h.numPal;
  w16(b, 16, h.transp); w16(b, 18, h.palOffset); w16(b, 20, h.pixOffset); w16(b, 22, 0);
}
/** Same format as `orig`, all pixels transparent. */
function spriteBlank(orig, opts = {}) {
  const d = spriteDecode(orig);
  const subs = d.subs.map(s => ({ w: s.w, h: s.h, data: new Uint8ClampedArray(s.w * s.h * 4) }));
  return spriteEncode(orig, subs, opts);
}
/** Smallest image with the same frame (count, cell size, grid, anchor): 1 bit, all cells share one
 *  run-length stream. Transparent originals stay transparent, the others become black (launcher ROM, 1.6.8). */
function spriteTiny(orig) {
  const h = spriteHeader(orig), n = h.numSprites, npx = h.sw * h.sh;
  const tr = !!(h.flags & F_TRANSP);
  const lz4 = !!(h.flags & F_LZ4), encrypted = !lz4 || !!(h.flags & F_XOR);
  const d = spritePayload(new Uint8Array(lz4 ? Math.ceil(npx / 32) * 4 : Math.ceil(npx / 8)), lz4, encrypted);
  const palOff = 24, pixOff = palOff + 4, dataOff = pixOff + 8 * n;
  const len = dataOff + d.length, pos = (len + 3) & ~3;
  const out = new Uint8Array(pos);
  writeHeader(out, { dataLength: pos, flags: (encrypted ? F_XOR : 0) | (lz4 ? F_LZ4 : F_RLE_BYTE) | 0x03 | (tr ? F_TRANSP : 0), bpp: 0, numSprites: n, sw: h.sw, sh: h.sh, ox: h.ox, oy: h.oy, iw: h.iw, ih: h.ih, palBpp: 0x11, numPal: 1, transp: 0, palOffset: palOff, pixOffset: pixOff });
  w16(out, palOff, tr ? 0x07e0 : 0); w16(out, palOff + 2, 0);
  for (let i = 0; i < n; i++) { w32(out, pixOff + 8 * i, dataOff - pixOff); w32(out, pixOff + 8 * i + 4, d.length); }
  out.set(d, dataOff);
  return out;
}
/** Encoding options for part k (0..5) of a character group. */
function partOptions(k, extra = {}) { return Object.assign({ figure: true, keepLength: k === 1 || k === 4 }, extra); }

// ------------------------------------------------------- character groups
// One character = 6 consecutive sprites: body, eyes, mouth (large) and the same small.
const GROUP_PARTS = [
  { key: 'body', w: 64, h: 64, n: 20 }, { key: 'eyes', w: 64, h: 32, n: 20 }, { key: 'mouth', w: 64, h: 32, n: 18 },
  { key: 'body_s', w: 32, h: 32, n: 24 }, { key: 'eyes_s', w: 32, h: 16, n: 14 }, { key: 'mouth_s', w: 32, h: 16, n: 14 },
];
function findGroups(entries) {
  const out = [];
  for (let i = 0; i + 5 < entries.length; i++) {
    let ok = true;
    for (let k = 0; k < 6 && ok; k++) {
      const h = spriteHeader(entries[i + k]), p = GROUP_PARTS[k];
      ok = h.sw === p.w && h.sh === p.h && h.numSprites === p.n && h.bpp <= 3;
    }
    if (ok) out.push(i);
  }
  return out;
}

/** Egg: small (32x32, 5 frames) at i, big (64x64, 5 frames) at i+3. -1 if not found. */
// Baby, child and teen share inherited eye images, adults have their own. Anchor: the eye
// image of the first adult, identical in all six editions.
const ADULT_EYE_CRC = 2777596871;
function eyeSig(e) {
  const subs = spriteDecode(e).subs; let n = 0; for (const x of subs) n += x.data.length;
  const b = new Uint8Array(n); let o = 0; for (const x of subs) { b.set(x.data, o); o += x.data.length; }
  return crc32(b) >>> 0;
}
function findFirstAdult(entries, groups) {
  const sigs = groups.map(g => { try { return eyeSig(entries[g + 1]); } catch (e) { return -1; } });
  const i = sigs.indexOf(ADULT_EYE_CRC);
  if (i >= 0) return groups[i];
  const seen = new Set();
  let last = 0;
  for (const [index, signature] of sigs.entries()) {
    if (seen.has(signature)) last = index;
    seen.add(signature);
  }
  return groups[Math.min(groups.length - 1, last + 1)];
}
function findEgg(entries) {
  for (let i = 0; i + 3 < entries.length; i++) {
    const a = spriteHeader(entries[i]), b = spriteHeader(entries[i + 3]);
    if (a.sw === 32 && a.sh === 32 && a.numSprites === 5 && b.sw === 64 && b.sh === 64 && b.numSprites === 5) return i;
  }
  return -1;
}

// ------------------------------------------------------- launcher ROM (1.6.8)
/*
 * "Start device only": the Paradise keeps its setup (language, clock, birthday, continue or reset,
 * planet name), everything else becomes the smallest possible image of the same frame, so the room
 * goes to the programs. Kept: every image before the first character set (screens, buttons, frames)
 * and the pictures the setup and its intro showed in the Paradise emulator (Land), found by content in
 * every edition.
 */
const LAUNCH_KEEP_CRC = [0xe73bd469, 0x287aa401, 0xce0a2a87, 0x1d427953, 0x70c4b300, 0x5ebe8cc7, 0x5fe0481b, 0xb5b75196,
  0x53ff02fb, 0x9e3c2e47, 0x1d2e4d3e, 0x786d7183, 0x7bc20923, 0xc6e5b7b7, 0xf5e876d9, 0x3a8acbb5, 0x615b997e, 0x6c829b75,
  0xc5f0155f, 0xbff645c6, 0x4efa5d79, 0x5112672d, 0x8178c20b, 0xe56b3533, 0x0d47aefd, 0xa81e4c59, 0xfbaeefa0, 0x73b23e63];
function launcherKeep(ctx) {
  const first = ctx.groups.length ? ctx.groups[0] : 0, crcs = new Set(LAUNCH_KEEP_CRC), keep = new Set();
  for (let i = 0; i < first; i++) keep.add(i);
  ctx.entries.forEach((e, i) => { if (crcs.has(crc32(e))) keep.add(i); });
  return keep;
}
/** Changed entries for a launcher ROM: Map index -> tiny image (only where it saves room). */
function launcherChanges(ctx) {
  const keep = launcherKeep(ctx), out = new Map();
  ctx.entries.forEach((e, i) => { if (keep.has(i)) return; let t; try { t = spriteTiny(e); } catch (x) { return; } if (t.length < e.length) out.set(i, t); });
  return out;
}
/** Is this ROM already a launcher ROM (most images outside the kept set are tiny)? */
function isLauncher(ctx) {
  const keep = launcherKeep(ctx); let n = 0, tiny = 0;
  ctx.entries.forEach((e, i) => { if (keep.has(i)) return; n++; const h = spriteHeader(e); if (h.bpp === 0 && e.length <= 64 + 8 * h.numSprites) tiny++; });
  return n > 0 && tiny * 10 >= n * 9;
}

// ------------------------------------------------------------------ ROM
function openRom(rom) {
  if (rom.length < ASSET_BASE + 16 || String.fromCharCode(...rom.subarray(0, 8)) !== 'SONIXDEV') throw new Error('not a Paradise flash dump (SONIXDEV header missing)');
  const root = arcParse(rom, ASSET_BASE);
  if (root.ents.length !== 3) throw new Error('unexpected asset archive (' + root.ents.length + ' files)');
  const files = arcFiles(rom, ASSET_BASE);
  const entries = packSplit(files[1]);
  const end = ASSET_BASE + 16 + root.length;
  // free space ends at the first used 4 KB page after the assets (version page / user data)
  let limit = (end + 0xfff) & ~0xfff;
  const page = (p) => { for (let i = p; i < p + 0x1000 && i < rom.length; i++) if (rom[i] !== 0xff) return false; return true; };
  while (limit < rom.length && page(limit)) limit += 0x1000;
  // Edition ID: on its own page at 0xD49000, 0xD29000 or 0xD85000. Previously the first
  // used page after the characters, which went wrong with DOOM or save slots next to it.
  let editionId = editionIdOf(rom);
  if (!editionId) editionId = limit < rom.length ? u32(rom, limit) : 0;
  if (editionId === 8 && u32(rom, 0xD24000) === 0x5641534E)
    limit = Math.min(limit, 0xD23000); // Neon switch journal precedes its active-slot record
  if (editionId >= 5 && editionId <= 7 && u32(rom, 0x109000) === 0x31425352)
    limit = Math.min(limit, 0xD01000); // six-field resident save starts here even when blank
  const groups = findGroups(entries);
  return { rom, root, files, entries, groups, adult: groups.length ? findFirstAdult(entries, groups) : -1, egg: findEgg(entries), assetEnd: end, limit, editionId, edition: EDITIONS[editionId] || ('Edition ' + editionId) };
}
/** New ROM with replaced sprite entries. `changed`: Map index -> Uint8Array. */
function buildRom(ctx, changed, dataPack) {
  const entries = ctx.entries.map((e, i) => changed.has(i) ? changed.get(i) : e);
  const files = [dataPack || ctx.files[0], packJoin(entries), ctx.files[2]];
  const root = arcBuild(files);
  const end = ASSET_BASE + root.length;
  if (end > ctx.limit) throw new Error('too big: assets would end at 0x' + end.toString(16) + ', free space ends at 0x' + ctx.limit.toString(16));
  const out = ctx.rom.slice();
  out.set(root, ASSET_BASE);
  if (end < ctx.assetEnd) out.fill(0xff, end, ctx.assetEnd);
  verifyRom(out, [...changed.keys()]);
  return { rom: out, assetEnd: end, free: ctx.limit - end };
}
function verifyRom(rom, indices) {
  const check = (off) => {
    const a = arcParse(rom, off);
    if (arcChecksum(rom, off, a.length) !== a.chk) throw new Error('checksum wrong at 0x' + off.toString(16));
    for (const e of a.ents) if (u32(rom, off + e.offset) === ARC_MAGIC) check(off + e.offset);
  };
  check(ASSET_BASE);
  const entries = packSplit(arcFiles(rom, ASSET_BASE)[1]);
  for (const i of indices) spriteDecode(entries[i]);
  return true;
}

// ------------------------------------------------------------- sheets
// Sheet of one sprite: subimages left to right, wrapping, no gaps.
function sheetLayout(w, h, n) {
  const cols = Math.max(1, Math.min(n, Math.floor(1280 / w) || 1));
  return { cols, rows: Math.ceil(n / cols), w, h };
}
function sheetFromSubs(subs) {
  const L = sheetLayout(subs[0].w, subs[0].h, subs.length);
  const W = L.cols * L.w, H = L.rows * L.h, px = new Uint8ClampedArray(W * H * 4);
  subs.forEach((s, i) => blit(px, W, s, (i % L.cols) * L.w, ((i / L.cols) | 0) * L.h));
  return { w: W, h: H, data: px };
}
function subsFromSheet(img, w, h, n) {
  const L = sheetLayout(w, h, n);
  if (img.w !== L.cols * w || img.h !== L.rows * h) throw new Error('sheet must be ' + L.cols * w + 'x' + L.rows * h + ' px, got ' + img.w + 'x' + img.h);
  const out = [];
  for (let i = 0; i < n; i++) out.push(crop(img, (i % L.cols) * w, ((i / L.cols) | 0) * h, w, h));
  return out;
}
// Character sheet: the 6 parts as rows, cells at fixed positions.
const GROUP_SHEET_W = 1280, GROUP_ROWS_Y = [0, 64, 96, 128, 160, 176], GROUP_SHEET_H = 192;
function groupSheet(parts) { // parts: 6 arrays of subimages
  const px = new Uint8ClampedArray(GROUP_SHEET_W * GROUP_SHEET_H * 4);
  parts.forEach((subs, k) => subs.forEach((s, i) => blit(px, GROUP_SHEET_W, s, i * GROUP_PARTS[k].w, GROUP_ROWS_Y[k])));
  return { w: GROUP_SHEET_W, h: GROUP_SHEET_H, data: px };
}
function groupFromSheet(img) {
  if (img.w !== GROUP_SHEET_W || img.h !== GROUP_SHEET_H) throw new Error('character sheet must be ' + GROUP_SHEET_W + 'x' + GROUP_SHEET_H + ' px, got ' + img.w + 'x' + img.h);
  return GROUP_PARTS.map((p, k) => { const a = []; for (let i = 0; i < p.n; i++) a.push(crop(img, i * p.w, GROUP_ROWS_Y[k], p.w, p.h)); return a; });
}
function blit(dst, DW, s, x0, y0) {
  for (let y = 0; y < s.h; y++) dst.set(s.data.subarray(y * s.w * 4, (y + 1) * s.w * 4), ((y0 + y) * DW + x0) * 4);
}
function crop(img, x0, y0, w, h) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) px.set(img.data.subarray(((y0 + y) * img.w + x0) * 4, ((y0 + y) * img.w + x0 + w) * 4), y * w * 4);
  return { w, h, data: px };
}
function emptyImage(w, h) { return { w, h, data: new Uint8ClampedArray(w * h * 4) }; }
function sameImage(a, b) { if (a.w !== b.w || a.h !== b.h) return false; for (let i = 0; i < a.data.length; i += 4) { if (a.data[i + 3] < 128 && b.data[i + 3] < 128) continue; for (let k = 0; k < 4; k++) if (Math.abs(a.data[i + k] - b.data[i + k]) > 4) return false; } return true; }

// --------------------------------------------------------------- character card
const DIM_DIMS = { 3528: [42, 42], 25600: [80, 160], 2560: [32, 40], 2400: [80, 15], 4800: [160, 15], 1536: [32, 24], 7168: [64, 56] };
const DIM_POSES = ['idle1', 'idle2', 'walk1', 'walk2', 'run1', 'run2', 'train1', 'train2', 'happy', 'sleep', 'attack', 'dodge'];
const DIM_BABY_POSES = ['idle1', 'idle2', 'happy', 'attack', 'sleep'];
function dimLoad(raw) {
  const d = raw.map(b => b ^ 0xff);
  const b = 0x100000;
  if (String.fromCharCode(...d.subarray(b, b + 8)) !== 'GP_SPIFI') throw new Error('no sprite package');
  const n = u32(d, b + 0x48), offs = [];
  for (let i = 0; i <= n; i++) offs.push(u32(d, b + 0x4c + 4 * i));
  const sprites = [];
  for (let i = 0; i < n; i++) {
    const dims = DIM_DIMS[offs[i + 1] - offs[i]]; if (!dims) { sprites.push(null); continue; }
    const [w, h] = dims, o = b + offs[i], px = new Uint8ClampedArray(w * h * 4);
    for (let k = 0; k < w * h; k++) {
      const v = u16(d, o + 2 * k); if (v === 0x07e0) continue;
      const c = rgb565ToRgb(v); px.set([c[0], c[1], c[2], 255], 4 * k);
    }
    sprites.push({ w, h, data: px });
  }
  const isSize = (s, w, h) => s && s.w === w && s.h === h;
  const chars = []; let i = 0;
  while (i < n) {
    const s = sprites[i];
    if (isSize(s, 80, 15) || isSize(s, 160, 15)) {
      let j = i + 1; const frames = [];
      while (j < n && (isSize(sprites[j], 32, 24) || isSize(sprites[j], 64, 56))) frames.push(sprites[j++]);
      if (j < n && isSize(sprites[j], 80, 160)) j++;
      const baby = frames.length > 0 && frames[0].w === 32;
      const poses = baby ? DIM_BABY_POSES : DIM_POSES, f = {};
      frames.forEach((im, k) => { if (poses[k]) f[poses[k]] = im; });
      if (frames.length) chars.push({ index: chars.length, name: s, baby, frames: f });
      i = j;
    } else i++;
  }
  const eggs = sprites.slice(0, 24).filter(s => isSize(s, 32, 40));
  return { chars, eggs };
}

// ------------------------------------------------------------ TamaSma cards (1.6.8)
/*
 * Character cards of the Tamagotchi Smart (1 or 2 MB). Header at 0x10 "BANDAINTPD...TAMASUMA"; at 0x1000 the list
 * of packs (u16 0x3232, u16 count, then 16 bytes each: offset at +8, size at +16, from 0x1000). Pack 0: data (20
 * tables, offsets in u16 units), pack 1: pictures (offsets of image sets, sprites, colours, pixels).
 * Image set: first sprite u16, width and height in sprites u8 u8, first colour / 4 u16. Sprite: pixel index u16,
 * x and y offset i16 (centre), properties u16 (bits 0-1 bpp 2/4/6/8, 4-5 width 8..64, 6-7 height, 15 four times).
 * Pixels MSB first, index * sprite bytes. Colours 15 bit, bit 15 = transparent.
 * Characters (table 11, 96 bytes): id, type (1 egg, 2 baby, 3 child, 4 teen, 5 adult, 6 other), frame group at +28.
 * Frame groups (table 18): 53 frames of 4 bytes (first layer, count; 0xFFFF = none). Layers (table 15): a mask of
 * which u16 follow (bit 0 x, 1 y, 2 sub-image, 4, 5, 8 unknown, 9 type, 10 image id). Image ids with bit 15 are
 * on the card (low byte = image set), others are in the toy (accessories): left out. Type 3 body, 1 face.
 */
function smaDetect(raw) { return raw.length >= 0x1100 && String.fromCharCode(...raw.subarray(0x10, 0x1A)) === 'BANDAINTPD' && String.fromCharCode(...raw.subarray(0x20, 0x28)) === 'TAMASUMA'; }
const SMA_POSES = { idle1: 1, idle2: 2, happy: 3, walk1: 22, walk2: 23, run1: 22, run2: 23, train1: 11, train2: 12, sleep: 1, attack: 11, dodge: 7 };
function smaLoad(raw) {
  if (!smaDetect(raw)) throw new Error('no TamaSma card');
  const d = raw, B = 0x1000, s16 = (o) => { const v = u16(d, o); return v > 32767 ? v - 65536 : v; };
  if (u16(d, B) !== 0x3232) throw new Error('no pack list');
  const dp = B + u32(d, B + 8), sp = B + u32(d, B + 24);
  const to = []; for (let i = 0; i < 20; i++) to.push(dp + u32(d, dp + 4 * i) * 2);
  const tab = (i) => [to[i], to[i + 1] - to[i]];
  // pictures
  const [io, so, po, xo] = [0, 4, 8, 12].map((k) => sp + u32(d, sp + k));
  const sprites = [];
  for (let o = so; o + 8 <= po; o += 8) {
    const pr = u16(d, o + 6), q = pr >> 15, bpp = [2, 4, 6, 8][pr & 3];
    const w = [8, 16, 32, 64][(pr >> 4) & 3] * (q ? 4 : 1), h = [8, 16, 32, 64][(pr >> 6) & 3] * (q ? 4 : 1);
    sprites.push({ idx: u16(d, o), ox: s16(o + 2), oy: s16(o + 4), bpp, w, h });
  }
  const sets = []; for (let o = io; o + 6 <= so; o += 6) sets.push({ fs: u16(d, o), ws: d[o + 2], hs: d[o + 3], pal: u16(d, o + 4) });
  const colour = (i) => u16(d, po + 2 * i);
  const cache = new Map();
  const subimage = (si, sub) => {
    const key = si * 4096 + sub; if (cache.has(key)) return cache.get(key);
    const st = sets[si]; if (!st) return null;
    const s0 = sprites[st.fs]; if (!s0) return null;
    const W = st.ws * s0.w, H = st.hs * s0.h, img = emptyImage(W, H), first = st.fs + sub * st.ws * st.hs;
    for (let r = 0; r < st.hs; r++) for (let c = 0; c < st.ws; c++) {
      const sp1 = sprites[first + r * st.ws + c]; if (!sp1) return null;
      const n = sp1.w * sp1.h * sp1.bpp / 8, base = xo + sp1.idx * n;
      for (let i = 0; i < sp1.w * sp1.h; i++) {
        const bit = i * sp1.bpp; let v = 0;
        for (let k = 0; k < sp1.bpp; k++) { const b = bit + k; v = (v << 1) | ((d[base + (b >> 3)] >> (7 - (b & 7))) & 1); }
        const col = colour(st.pal * 4 + v); if (col >> 15) continue;
        const o = ((r * sp1.h + ((i / sp1.w) | 0)) * W + c * sp1.w + (i % sp1.w)) * 4;
        img.data.set([((col >> 10) & 31) << 3, ((col >> 5) & 31) << 3, (col & 31) << 3, 255], o);
      }
    }
    const f = sprites[first], res = { img, ox: f.ox - (s0.w >> 1), oy: f.oy - (s0.h >> 1) };
    cache.set(key, res); return res;
  };
  // frames
  const [lo, ls] = tab(15), layers = [];
  for (let i = 0; i + 2 <= ls;) {
    const m = u16(d, lo + i), L = { x: 0, y: 0, sub: 0, type: 0, img: 0 };
    for (const [bit, key] of [[0, 'x'], [1, 'y'], [2, 'sub'], [4, ''], [5, ''], [8, ''], [9, 'type'], [10, 'img']]) {
      if (!(m & (1 << bit))) continue;
      i += 2; if (key) L[key] = key === 'x' || key === 'y' ? s16(lo + i) : u16(d, lo + i);
    }
    layers.push(L); i += 2;
  }
  const [fo, fsz] = tab(18), frames = [];
  for (let k = 0; k + 4 <= fsz; k += 4) { const li = u16(d, fo + k), n = u16(d, fo + k + 2); frames.push(li === 0xFFFF ? null : layers.slice(li, li + n)); }
  const render = (f) => {
    const can = emptyImage(128, 128);
    for (const L of f || []) {
      if (!(L.img & 0x8000) || (L.type !== 1 && L.type !== 3)) continue;
      const si = subimage(L.img & 0xFF, L.sub); if (!si) continue;
      const x0 = 64 + L.x + si.ox, y0 = 100 + L.y + si.oy;
      for (let y = 0; y < si.img.h; y++) for (let x = 0; x < si.img.w; x++) {
        const s = (y * si.img.w + x) * 4; if (!si.img.data[s + 3]) continue;
        const X = x0 + x, Y = y0 + y; if (X < 0 || Y < 0 || X >= 128 || Y >= 128) continue;
        can.data.set(si.img.data.subarray(s, s + 4), (Y * 128 + X) * 4);
      }
    }
    return can;
  };
  // characters
  const [co, cs] = tab(11), chars = [], eggs = [];
  for (let k = 0; k + 96 <= cs; k += 96) {
    const type = u16(d, co + k + 2), grp = u16(d, co + k + 28) & 0xFF, fr = frames.slice(grp * 53, grp * 53 + 53);
    if (type < 1 || type > 5 || !fr[1]) continue;
    const imgs = {}; for (const [p, i] of Object.entries(SMA_POSES)) imgs[p] = render(fr[i] || fr[1]);
    // one box around all poses, so they keep their place to each other
    let bb = [128, 128, -1, -1];
    for (const im of Object.values(imgs)) for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) if (im.data[(y * 128 + x) * 4 + 3]) { bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], y); bb[2] = Math.max(bb[2], x); bb[3] = Math.max(bb[3], y); }
    if (bb[2] < 0) continue;
    const f = {}; for (const p in imgs) f[p] = crop(imgs[p], bb[0], bb[1], bb[2] - bb[0] + 1, bb[3] - bb[1] + 1);
    if (type === 1) { eggs.push(place(f.idle1, 32, 40, 1)); continue; }
    chars.push({ index: chars.length, name: null, baby: type === 2, stage: type, frames: f });
  }
  return { chars, eggs, kind: 'sma' };
}
const BODY_POSE_MAP = ['idle1', 'idle2', 'walk1', 'happy', 'idle1', 'walk2', 'idle2', 'idle1', 'happy', 'run1', 'run2', 'attack', 'train1', 'dodge', 'sleep', 'sleep', 'train2', 'dodge', 'idle1', 'idle2'];
const SMALL_POSE_MAP = ['idle1', 'idle2', 'walk1', 'idle1', 'idle2', 'happy', 'idle1', 'idle2', 'happy', 'idle1', 'walk1', 'walk2', 'attack', 'train1', 'walk1', 'walk2', 'idle1', 'walk1', 'idle2', 'walk2', 'sleep', 'sleep', 'happy', 'happy'];
const BABY_FALLBACK = { walk1: 'idle1', walk2: 'idle2', run1: 'idle1', run2: 'idle2', train1: 'attack', train2: 'idle2', dodge: 'idle2' };
function pose(ch, name) { return ch.frames[name] || ch.frames[BABY_FALLBACK[name] || 'idle1'] || ch.frames.idle1; }
/** Scale (nearest up, box down) and place bottom-centred on a W x H canvas. */
function place(img, W, H, scale, bottom) {
  let s = img;
  if (scale !== 1) {
    const nw = Math.max(1, Math.round(img.w * scale)), nh = Math.max(1, Math.round(img.h * scale)), px = new Uint8ClampedArray(nw * nh * 4);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
      const x0 = Math.floor(x / scale), y0 = Math.floor(y / scale), x1 = Math.max(x0 + 1, Math.floor((x + 1) / scale)), y1 = Math.max(y0 + 1, Math.floor((y + 1) / scale));
      let r = 0, g = 0, b = 0, a = 0, cnt = 0;
      for (let yy = y0; yy < Math.min(y1, img.h); yy++) for (let xx = x0; xx < Math.min(x1, img.w); xx++) {
        const o = (yy * img.w + xx) * 4; cnt++; const al = img.data[o + 3];
        a += al; r += img.data[o] * al; g += img.data[o + 1] * al; b += img.data[o + 2] * al;
      }
      const o = (y * nw + x) * 4;
      if (cnt && a / cnt >= 110) { px[o] = r / a; px[o + 1] = g / a; px[o + 2] = b / a; px[o + 3] = 255; }
    }
    s = { w: nw, h: nh, data: px };
  }
  if (s.w > W || s.h > H) { const f = Math.min(W / s.w, H / s.h); return place(s, W, H, f, bottom); }
  const out = emptyImage(W, H);
  blit(out.data, W, s, (W - s.w) >> 1, (bottom === undefined ? H : bottom) - s.h);
  return out;
}
/** 6 parts for a character group from a card character. */
/** Egg frames for the small and big egg sprite from a card (frames 0,1,4,6,7). */
function dimEggSubs(eggs) {
  const pick = [0, 1, 4, 6, 7].map(k => eggs[Math.min(k, eggs.length - 1)]);
  return { small: pick.map(e => place(e, 32, 32, 0.625, 28)), big: pick.map(e => place(e, 64, 64, 1.25, 54)) };
}
function dimCharParts(ch, bigScale, smallScale) {
  if (bigScale === undefined) bigScale = ch.baby ? 2 : 1;
  if (smallScale === undefined) smallScale = ch.baby ? 1 : 0.5;
  const body = BODY_POSE_MAP.map(p => place(pose(ch, p), 64, 64, bigScale));
  const small = SMALL_POSE_MAP.map(p => place(pose(ch, p), 32, 32, smallScale));
  const blank = (k) => Array.from({ length: GROUP_PARTS[k].n }, () => emptyImage(GROUP_PARTS[k].w, GROUP_PARTS[k].h));
  return [body, blank(1), blank(2), small, blank(4), blank(5)];
}


// ------------------------------------------------------------------ eyes
// The game draws the eyes as their own layer over the body, and also into the
// cell (deepest zoom). For a foreign character the eye is moved out of the body
// into that layer, and the layer is placed on the character's eye through the
// composite definitions in the data pack (5 x u16: sprite, flags, x, y, subimage;
// y is the bottom edge, x the centre). Expressions: open eye, closed = a line,
// '- -' (sleep) = empty. Measured in the emulator: hatch, field, zoom, cell.
const EYE_OPEN = new Set([0, 3, 4, 5, 8, 10, 11, 12, 15, 16, 17]), EYE_EMPTY = new Set([7, 19]);
const EYE_OPEN_S = new Set([0, 3, 5, 6, 9, 10, 11, 13]), EYE_EMPTY_S = new Set();
const EYE_STEPS = [[EYE_OPEN, EYE_OPEN_S], [new Set([0, 3, 8, 12, 15, 16]), new Set([0, 5, 6, 13])], [new Set([0, 12]), new Set([0, 5, 13])], [new Set([0]), new Set([5, 13])]];
const lum = (d, o) => (d[o] * 3 + d[o + 1] * 6 + d[o + 2]) / 10;
function pix(img, x, y) { const o = (y * img.w + x) * 4; return img.data.subarray(o, o + 4); }
function skinColor(img, r) {
  const cnt = new Map();
  for (let y = r[1] - 2; y <= r[3] + 2; y++) for (let x = r[0] - 2; x <= r[2] + 2; x++) {
    if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) continue;
    if (x < 0 || y < 0 || x >= img.w || y >= img.h) continue;
    const c = pix(img, x, y); if (c[3] < 128 || lum(c, 0) <= 70) continue;
    const k = (c[0] << 16) | (c[1] << 8) | c[2]; cnt.set(k, (cnt.get(k) || 0) + 1);
  }
  let best = 0, bk = 0; for (const [k, n] of cnt) if (n > best) { best = n; bk = k; }
  return best ? [(bk >> 16) & 255, (bk >> 8) & 255, bk & 255] : [0, 0, 0];
}
function cloneImg(img) { return { w: img.w, h: img.h, data: new Uint8ClampedArray(img.data) }; }
function inpaint(dst, src, r) {
  const skin = skinColor(src, r);
  const ok = (c) => c[3] >= 128 && lum(c, 0) > 70 && Math.abs(c[0] - skin[0]) + Math.abs(c[1] - skin[1]) + Math.abs(c[2] - skin[2]) < 120;
  for (let y = r[1]; y <= r[3]; y++) for (let x = r[0]; x <= r[2]; x++) {
    if (pix(src, x, y)[3] < 128) continue;
    let best = null;
    for (let d = 1; d < 12 && !best; d++) for (const [xx, yy] of [[r[0] - d, y], [r[2] + d, y], [x, r[1] - d], [x, r[3] + d]]) {
      if (xx < 0 || yy < 0 || xx >= src.w || yy >= src.h) continue;
      const c = pix(src, xx, yy); if (ok(c)) { best = c; break; }
    }
    const o = (y * dst.w + x) * 4; const c = best || [skin[0], skin[1], skin[2], 255];
    dst.data[o] = c[0]; dst.data[o + 1] = c[1]; dst.data[o + 2] = c[2]; dst.data[o + 3] = 255;
  }
}
function findTemplate(img, tmpl, ax, ay, radius) {
  let best = null;
  for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
    const x0 = ax + dx, y0 = ay + dy;
    if (x0 < 0 || y0 < 0 || x0 + tmpl.w > img.w || y0 + tmpl.h > img.h) continue;
    let err = 0;
    for (let y = 0; y < tmpl.h; y++) for (let x = 0; x < tmpl.w; x++) {
      const a = pix(tmpl, x, y), b = pix(img, x0 + x, y0 + y);
      if (a[3] < 128 && b[3] < 128) continue;
      if ((a[3] < 128) !== (b[3] < 128)) { err++; continue; }
      if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 60) err++;
    }
    if (!best || err < best[2]) best = [x0, y0, err];
  }
  return best;
}
function shiftImg(img, dx, dy) {
  if (!dx && !dy) return img;
  const out = emptyImage(img.w, img.h);
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= img.w || yy >= img.h) continue;
    out.data.set(pix(img, x, y), (yy * img.w + xx) * 4);
  }
  return out;
}
/** Remove the eye (rect in the idle1 frame) from every pose, return frames and the eye patches. */
function dimRemoveEye(ch, r) {
  const idle = ch.frames.idle1;
  const tmpl = crop(idle, r[0], r[1], r[2] - r[0] + 1, r[3] - r[1] + 1);
  const frames = {};
  for (const [name, im] of Object.entries(ch.frames)) {
    const hit = findTemplate(im, tmpl, r[0], r[1], 6);
    let im2 = im;
    if (hit && hit[2] <= tmpl.w * tmpl.h * 0.25) {
      im2 = cloneImg(im);
      inpaint(im2, im, [hit[0], hit[1], hit[0] + tmpl.w - 1, hit[1] + tmpl.h - 1]);
      im2 = shiftImg(im2, r[0] - hit[0], r[1] - hit[1]);
    }
    frames[name] = im2;
  }
  const skin = skinColor(idle, r);
  const open = emptyImage(idle.w, idle.h), closed = emptyImage(idle.w, idle.h);
  for (let y = r[1]; y <= r[3]; y++) for (let x = r[0]; x <= r[2]; x++) {
    const c = pix(idle, x, y);
    if (c[3] >= 128 && Math.abs(c[0] - skin[0]) + Math.abs(c[1] - skin[1]) + Math.abs(c[2] - skin[2]) > 60) open.data.set(c, (y * idle.w + x) * 4);
  }
  const mid = ((r[1] + r[3]) >> 1) + 1;
  for (let x = r[0] + 1; x < r[2]; x++) if (pix(idle, x, mid)[3] >= 128) closed.data.set([16, 16, 24, 255], (mid * idle.w + x) * 4);
  return { ch: Object.assign({}, ch, { frames }), open, closed };
}
/** Guess the eye: bright pixel next to dark ones in the upper part. Returns a rect or null. */
function dimGuessEye(ch) {
  const im = ch.frames.idle1; let bb = [im.w, im.h, -1, -1];
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (pix(im, x, y)[3] >= 128) { bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], y); bb[2] = Math.max(bb[2], x); bb[3] = Math.max(bb[3], y); }
  if (bb[2] < 0) return null;
  let best = null;
  for (let y = bb[1]; y < bb[1] + (bb[3] - bb[1]) * 0.6; y++) for (let x = bb[0]; x <= bb[2]; x++) {
    const c = pix(im, x, y); if (c[3] < 128 || lum(c, 0) < 200) continue;
    let dark = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= im.w || yy >= im.h) continue; const q = pix(im, xx, yy); if (q[3] >= 128 && lum(q, 0) < 60) dark++; }
    const score = dark * 2 - (y - bb[1]) * 0.2;
    if (dark >= 2 && (!best || score > best[0])) best = [score, x, y];
  }
  return best ? eyeRectAt(ch, best[1], best[2]) : null;
}
/** Rect around the eye at (x, y): all non-skin pixels within 5 px. */
function eyeRectAt(ch, x, y) {
  const im = ch.frames.idle1; const r0 = [x - 1, y - 1, x + 1, y + 1]; const skin = skinColor(im, [x - 4, y - 4, x + 4, y + 4]);
  let r = [x, y, x, y];
  for (let yy = Math.max(0, y - 5); yy <= Math.min(im.h - 1, y + 5); yy++) for (let xx = Math.max(0, x - 5); xx <= Math.min(im.w - 1, x + 5); xx++) {
    const c = pix(im, xx, yy); if (c[3] < 128) continue;
    if (Math.abs(c[0] - skin[0]) + Math.abs(c[1] - skin[1]) + Math.abs(c[2] - skin[2]) > 60) { r[0] = Math.min(r[0], xx); r[1] = Math.min(r[1], yy); r[2] = Math.max(r[2], xx); r[3] = Math.max(r[3], yy); }
  }
  void r0;
  return r;
}
/** Character parts with eye layer. Returns {parts, eyeBig:[dx,top], eyeSmall:[dx,top]} or null. */
function dimCharPartsWithEyes(ch, rect, bigScale, smallScale) {
  if (bigScale === undefined) bigScale = ch.baby ? 2 : 1;
  if (smallScale === undefined) smallScale = ch.baby ? 1 : 0.5;
  const rm = dimRemoveEye(ch, rect);
  const mask = emptyImage(ch.frames.idle1.w, ch.frames.idle1.h);
  for (let y = rect[1]; y <= rect[3]; y++) for (let x = rect[0]; x <= rect[2]; x++) mask.data.set([255, 255, 255, 255], (y * mask.w + x) * 4);
  const one = (W, H, eyeH, scale, poses, n, openSet, emptySet) => {
    const m = place(mask, W, H, scale); let bb = [W, H, -1, -1];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m.data[(y * W + x) * 4 + 3]) { bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], y); bb[2] = Math.max(bb[2], x); bb[3] = Math.max(bb[3], y); }
    if (bb[2] < 0) return null;
    const top = Math.max(0, Math.min(H - eyeH, bb[1] - (eyeH >> 2)));
    let dx = ((bb[0] + bb[2] + 1) >> 1) - (W >> 1);
    if ((bb[0] - dx) & 1) dx += 1;   // even start column packs better (4 bpp)
    const body = poses.map(p => place(pose(rm.ch, p), W, H, scale));
    const layer = (patch) => crop(shiftImg(place(patch, W, H, scale), -dx, 0), 0, top, W, eyeH);
    const lo = layer(rm.open), lc = layer(rm.closed), em = emptyImage(W, eyeH);
    const eyes = Array.from({ length: n }, (_, j) => emptySet.has(j) ? em : (openSet.has(j) ? lo : lc));
    return { body, eyes, lo, lc, em, off: [dx, top] };
  };
  const big = one(64, 64, 32, bigScale, BODY_POSE_MAP, 20, EYE_OPEN, EYE_EMPTY);
  const small = one(32, 32, 16, smallScale, SMALL_POSE_MAP, 14, EYE_OPEN_S, EYE_EMPTY_S);
  if (!big || !small) return null;
  const blank = (k) => Array.from({ length: GROUP_PARTS[k].n }, () => emptyImage(GROUP_PARTS[k].w, GROUP_PARTS[k].h));
  return { parts: [big.body, big.eyes, blank(2), small.body, small.eyes, blank(5)], eyeBig: big.off, eyeSmall: small.off, big, small };
}
/** Fewer open expressions until the eye sprite fits its original byte length. */
function eyeVariants(layer, isBig) {
  const n = isBig ? 20 : 14, empty = isBig ? EYE_EMPTY : EYE_EMPTY_S;
  return EYE_STEPS.map(st => Array.from({ length: n }, (_, j) => empty.has(j) ? layer.em : (st[isBig ? 0 : 1].has(j) ? layer.lo : layer.lc)));
}
const s16v = (v) => (v > 32767 ? v - 65536 : v);
/* 1.6.8 (EYE_V2): the layer table of the data pack read the way the game reads it. A layer is a mask word, then one
 * word per set bit (0 x, 1 y, 2 sub-image, 3..8 other, 9 type, 10 picture), the picture comes last. x and y are the
 * centre of the picture. Frames (table 18) point into it. The old scan took the word after the picture as the start
 * of its fields, which are those of the next layer (eyes moved the mouth). EYE_V2 = false brings the old way back. */
const EYE_V2 = true;
function paraLayers(dp) {
  try {
    const u = (o) => dp[o] | (dp[o + 1] << 8), U = (o) => (u(o) | (u(o + 2) << 16)) >>> 0;
    const to = []; for (let i = 0; i < 20; i++) to.push(U(4 * i) * 2);
    const lo = to[15], le = to[16], fo = to[18], fe = to[19];
    if (!(lo < le && le <= dp.length && fo < fe && fe <= dp.length)) return null;
    const layers = [];
    for (let i = lo; i + 2 <= le;) {
      const m = u(i); if (m & 0xF800) return null;
      const L = { m, offset: i, x: 0, y: 0, sub: 0, type: 0, img: -1, ox: -1, oy: -1 };
      for (let b = 0; b <= 10; b++) {
        if (!(m & (1 << b))) continue; i += 2;
        if (b === 0) { L.x = s16v(u(i)); L.ox = i; } else if (b === 1) { L.y = s16v(u(i)); L.oy = i; }
        else if (b === 2) L.sub = u(i); else if (b === 9) L.type = u(i); else if (b === 10) L.img = u(i);
      }
      layers.push(L); i += 2;
    }
    function frameAt(index) {
      const at = fo + 4 * index;
      if (index < 0 || at + 4 > fe) return null;
      const first = u(at), count = u(at + 2);
      return first !== 0xFFFF && first + count <= layers.length ? layers.slice(first, first + count) : null;
    }
    const frames = [];
    for (let i = 0; i < (fe - fo) / 4; i++) {
      const frame = frameAt(i);
      if (frame) frames.push(frame);
    }
    return { layers, frames, frameAt };
  } catch (e) { return null; }
}
/* body and eye layer of every frame showing both (each eye layer once); null when the table cannot be read */
function eyePairs(dp, bodyId, eyeId) {
  if (!EYE_V2) return null;
  const P = paraLayers(dp); if (!P) return null;
  const out = [], seen = new Set();
  for (const f of P.frames) {
    const b = f.find((l) => l.img === bodyId), e = f.find((l) => l.img === eyeId);
    if (!b || !e || seen.has(e) || e.ox < 0 || e.oy < 0) continue;
    seen.add(e); out.push({ b, e });
  }
  return out;
}
function eyeMove(dataPack, bodyId, eyeId, fn) {
  const pr = eyePairs(dataPack, bodyId, eyeId); if (!pr) return null;
  const d = dataPack.slice();
  for (const { b, e } of pr) { const [x, y] = fn(b, e); w16(d, e.ox, x & 0xffff); w16(d, e.oy, y & 0xffff); }
  return { dataPack: d, count: pr.length };
}
/** Hide a character's eye layer on the field: move every eye entry far off screen.
 *  The eye sprite itself stays untouched, so the cell keeps the original eyes with all moods. */
function hideEyes(dataPack, bodyId, eyeId, far = 2000) {
  const v2 = eyeMove(dataPack, bodyId, eyeId, (b) => [b.x + far, b.y - far]); if (v2) return v2;
  const d = dataPack.slice(); const n = d.length >> 1; let count = 0;
  const w = (i) => d[2 * i] | (d[2 * i + 1] << 8);
  for (let i = 0; i < n - 12; i++) {
    if (w(i) !== bodyId || w(i + 1) < 1000 || w(i + 1) > 1600 || w(i + 4) > 40) continue;
    for (let j = i + 5; j < i + 12; j++) if (w(j) === eyeId && w(j + 1) >= 1000 && w(j + 1) <= 1600) {
      const bx = s16v(w(i + 2)), by = s16v(w(i + 3));
      w16(d, 2 * (j + 2), (bx + far) & 0xffff); w16(d, 2 * (j + 3), (by - far) & 0xffff);
      count++; break;
    }
  }
  return { dataPack: d, count };
}
/** Place the eye layer of a character at (dx, top) relative to its body in every composite definition. */
function setEyeOffset(dataPack, bodyId, eyeId, hBody, hEye, dx, top) {
  /* EYE_V2: same width; centres: eye top = body top + top */
  const v2 = eyeMove(dataPack, bodyId, eyeId, (b) => [b.x + dx, b.y - (hBody >> 1) + top + (hEye >> 1)]); if (v2) return v2;
  const d = dataPack.slice(); const n = d.length >> 1; let count = 0;
  const w = (i) => d[2 * i] | (d[2 * i + 1] << 8);
  for (let i = 0; i < n - 12; i++) {
    if (w(i) !== bodyId || w(i + 1) < 1000 || w(i + 1) > 1600 || w(i + 4) > 40) continue;
    for (let j = i + 5; j < i + 12; j++) if (w(j) === eyeId && w(j + 1) >= 1000 && w(j + 1) <= 1600) {
      const bx = s16v(w(i + 2)), by = s16v(w(i + 3));
      w16(d, 2 * (j + 2), (bx + dx) & 0xffff); w16(d, 2 * (j + 3), (by + top - (hBody - hEye)) & 0xffff);
      count++; break;
    }
  }
  return { dataPack: d, count };
}
/* 1.6.8: where a character's eye layer sits relative to its body, as most of its composite entries have it ([x, y]
 * of the top left corners, y counted from the top of the body), or null. */
/* The first composite entry of a character: sub-images of body and eyes and the eye layer's offset (for a preview) */
function eyeFirst(dataPack, bodyId, eyeId) {
  const pr = eyePairs(dataPack, bodyId, eyeId);
  if (pr) {   /* dx, dy: top left of the eyes inside the body picture (same width; height from the caller) */
    if (!pr.length) return null;
    const { b, e } = pr.find((p) => p.e.sub === 0) || pr[0];
    return { bs: b.sub, es: e.sub, dx: e.x - b.x, dy: e.y - b.y, centred: true };
  }
  const d = dataPack, n = d.length >> 1, w = (i) => d[2 * i] | (d[2 * i + 1] << 8);
  for (let i = 0; i < n - 12; i++) {
    if (w(i) !== bodyId || w(i + 1) < 1000 || w(i + 1) > 1600 || w(i + 4) > 40) continue;
    for (let j = i + 5; j < i + 12; j++) if (w(j) === eyeId && w(j + 1) >= 1000 && w(j + 1) <= 1600) return { bs: w(i + 4), es: w(j + 4), dx: s16v(w(j + 2)) - s16v(w(i + 2)), dy: s16v(w(j + 3)) - s16v(w(i + 3)) };
  }
  return null;
}
/* 1.6.8: one frame of a character for the preview: body sub-image, eyes and mouth (sub-image and centre offset to
 * the body). Prefers a frame with the eyes open (sub-image 0). */
function faceFirst(dataPack, bodyId, eyeId, mouthId) {
  const P = EYE_V2 ? paraLayers(dataPack) : null; if (!P) return null;
  let best = null;
  for (const f of P.frames) {
    const b = f.find((l) => l.img === bodyId), e = f.find((l) => l.img === eyeId); if (!b || !e) continue;
    const m = f.find((l) => l.img === mouthId), r = { bs: b.sub, eye: { sub: e.sub, dx: e.x - b.x, dy: e.y - b.y }, mouth: m ? { sub: m.sub, dx: m.x - b.x, dy: m.y - b.y } : null };
    if (!best) best = r;
    if (e.sub === 0 && m && m.sub === 0) return r;
    if (e.sub === 0 && m && !best.mouth) best = r;
  }
  return best;
}
/* 1.6.8: every pose of a character (frames with body and eyes; each pair of eye and mouth layers once): body
 * sub-image, eyes and mouth with sub-image, centre offset to the body and where their x and y words are (to move
 * one pose alone). */
function facePoses(dataPack, bodyId, eyeId, mouthId, layers = EYE_V2 ? paraLayers(dataPack) : null) {
  if (!layers) return [];
  const out = [], seen = new Set();
  const part = (l, b) => (l && l.ox >= 0 && l.oy >= 0 ? { sub: l.sub, dx: l.x - b.x, dy: l.y - b.y, ox: l.ox, oy: l.oy } : null);
  for (const f of layers.frames) {
    const b = f.find((l) => l.img === bodyId), e = f.find((l) => l.img === eyeId); if (!b || !e) continue;
    const m = f.find((l) => l.img === mouthId), key = e.ox + ':' + (m ? m.ox : -1);
    if (seen.has(key)) continue; seen.add(key);
    out.push({ bs: b.sub, eye: part(e, b), mouth: part(m, b) });
  }
  return out;
}
/* move single layers: list of { ox, oy, d: [dx, dy] } (word positions from facePoses) */
function layersMove(dataPack, list) {
  const d = dataPack.slice(), r = (o) => s16v(d[o] | (d[o + 1] << 8));
  for (const { ox, oy, d: v } of list) { if (ox < 0 || oy < 0) continue; w16(d, ox, (r(ox) + v[0]) & 0xffff); w16(d, oy, (r(oy) + v[1]) & 0xffff); }
  return d;
}
function eyeRelGet(dataPack, bodyId, eyeId, hBody, hEye) {
  const pr = eyePairs(dataPack, bodyId, eyeId);
  if (pr) {
    const seen = new Map();
    for (const { b, e } of pr) { const k = (e.x - b.x) + ',' + (e.y - b.y + ((hBody - hEye) >> 1)); seen.set(k, (seen.get(k) || 0) + 1); }
    let best = null, bn = 0; for (const [k, c] of seen) if (c > bn) { bn = c; best = k; }
    return best ? best.split(',').map(Number) : null;
  }
  const d = dataPack, n = d.length >> 1, w = (i) => d[2 * i] | (d[2 * i + 1] << 8), seen = new Map();
  for (let i = 0; i < n - 12; i++) {
    if (w(i) !== bodyId || w(i + 1) < 1000 || w(i + 1) > 1600 || w(i + 4) > 40) continue;
    for (let j = i + 5; j < i + 12; j++) if (w(j) === eyeId && w(j + 1) >= 1000 && w(j + 1) <= 1600) {
      const k = (s16v(w(j + 2)) - s16v(w(i + 2))) + ',' + (s16v(w(j + 3)) - s16v(w(i + 3)) + hBody - hEye); seen.set(k, (seen.get(k) || 0) + 1); break;
    }
  }
  let best = null, bn = 0; for (const [k, c] of seen) if (c > bn) { bn = c; best = k; }
  return best ? best.split(',').map(Number) : null;
}
/* 1.6.8: move a character's eye layer by (dx, dy) in every composite entry (the animation stays as it is) */
function shiftEyes(dataPack, bodyId, eyeId, dx, dy) {
  const v2 = eyeMove(dataPack, bodyId, eyeId, (b, e) => [e.x + dx, e.y + dy]); if (v2) return v2;
  const d = dataPack.slice(); const n = d.length >> 1; let count = 0;
  const w = (i) => d[2 * i] | (d[2 * i + 1] << 8);
  for (let i = 0; i < n - 12; i++) {
    if (w(i) !== bodyId || w(i + 1) < 1000 || w(i + 1) > 1600 || w(i + 4) > 40) continue;
    for (let j = i + 5; j < i + 12; j++) if (w(j) === eyeId && w(j + 1) >= 1000 && w(j + 1) <= 1600) {
      w16(d, 2 * (j + 2), (s16v(w(j + 2)) + dx) & 0xffff); w16(d, 2 * (j + 3), (s16v(w(j + 3)) + dy) & 0xffff);
      count++; break;
    }
  }
  return { dataPack: d, count };
}
// Known eye positions (idle frame) for the first supported card, keyed by a pixel checksum of idle1.
const DIM_EYE_PRESETS = { '108888711': [14, 19, 18, 23], '116452384': [28, 8, 33, 13], '581122605': [31, 7, 36, 12], '1245232413': [19, 20, 34, 25], '1336972138': [25, 36, 36, 42], '1500027408': [27, 10, 34, 16], '1848189483': [17, 23, 24, 30], '2311689890': [26, 18, 32, 24], '2355390565': [29, 25, 36, 31], '2531248920': [4, 12, 17, 16], '2626563298': [4, 11, 22, 19], '2954084235': [26, 31, 31, 36], '3228635844': [25, 12, 34, 17], '3828096515': [25, 10, 30, 16], '3939049875': [22, 16, 27, 22] };
// Characters on that card without visible eyes (null = no eye layer).
Object.assign(DIM_EYE_PRESETS, { '1999209136': null, '26973819': null });
function dimEyePreset(ch) { const k = String(crc32(ch.frames.idle1.data)); return k in DIM_EYE_PRESETS ? DIM_EYE_PRESETS[k] : undefined; }

// ------------------------------------------------------------ number test
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
function numberImage(text, w, h, scale) {
  const img = emptyImage(w, h);
  const set = (x, y, r, g, b) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const o = (y * w + x) * 4; img.data.set([r, g, b, 255], o); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1; set(x, y, edge ? 230 : 255, edge ? 30 : 255, edge ? 30 : 255); }
  const tw = text.length * 4 * scale - scale, x0 = (w - tw) >> 1, y0 = (h - 5 * scale) >> 1;
  [...text].forEach((ch, i) => { const g = DIGITS[+ch]; for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (g[r * 3 + c] === '1') for (let yy = 0; yy < scale; yy++) for (let xx = 0; xx < scale; xx++) set(x0 + (i * 4 + c) * scale + xx, y0 + r * scale + yy, 0, 0, 0); });
  return img;
}

// ------------------------------------------------------------------- ZIP
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(d) { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = CRC_TABLE[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
/** Minimal ZIP writer (stored). files: [{name, data: Uint8Array}] */
function zipBuild(files) {
  const enc = new TextEncoder(), local = [], central = []; let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = crc32(f.data);
    const lh = new Uint8Array(30 + name.length);
    w32(lh, 0, 0x04034b50); w16(lh, 4, 20); w16(lh, 8, 0); w32(lh, 14, crc); w32(lh, 18, f.data.length); w32(lh, 22, f.data.length); w16(lh, 26, name.length); lh.set(name, 30);
    const ch = new Uint8Array(46 + name.length);
    w32(ch, 0, 0x02014b50); w16(ch, 4, 20); w16(ch, 6, 20); w32(ch, 16, crc); w32(ch, 20, f.data.length); w32(ch, 24, f.data.length); w16(ch, 28, name.length); w32(ch, 42, off); ch.set(name, 46);
    local.push(lh, f.data); central.push(ch); off += lh.length + f.data.length;
  }
  const cd = concat(central), end = new Uint8Array(22);
  w32(end, 0, 0x06054b50); w16(end, 8, files.length); w16(end, 10, files.length); w32(end, 12, cd.length); w32(end, 16, off);
  return concat([...local, cd, end]);
}
const zipLimits = Object.freeze({ bytes: 128 * 1024 ** 2, memberBytes: 32 * 1024 ** 2, entries: 4096 });
/** Read selected ZIP entries with bounded inflation and validate the entire directory. */
async function zipRead(buf, inflateRaw, limits = zipLimits, include = () => true) {
  if (buf.length > limits.bytes) throw new Error('ZIP exceeds the import limit.');
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (u32(buf, i) === 0x06054b50 && i + 22 + u16(buf, i + 20) === buf.length) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('not a ZIP file');
  const n = u16(buf, eocd + 10), central = u32(buf, eocd + 16);
  const end = central + u32(buf, eocd + 12);
  if (n > limits.entries) throw new Error('ZIP exceeds the import limit.');
  if (end > eocd || u32(buf, eocd + 4) || u16(buf, eocd + 8) !== n)
    throw new Error('Invalid ZIP directory.');

  const members = [], dec = new TextDecoder();
  let p = central, total = 0;
  for (let k = 0; k < n; k++) {
    if (p + 46 > end || u32(buf, p) !== 0x02014b50) throw new Error('Invalid ZIP entry.');
    const flags = u16(buf, p + 8), method = u16(buf, p + 10);
    const crc = u32(buf, p + 16), csize = u32(buf, p + 20), size = u32(buf, p + 24);
    const nlen = u16(buf, p + 28), xlen = u16(buf, p + 30), clen = u16(buf, p + 32), lo = u32(buf, p + 42);
    if (p + 46 + nlen + xlen + clen > end || lo + 30 > central || u32(buf, lo) !== 0x04034b50 ||
        u16(buf, p + 34) || (flags & 1) || u16(buf, lo + 6) !== flags || u16(buf, lo + 8) !== method)
      throw new Error('Invalid ZIP entry.');
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + xlen + clen;
    const localNameLength = u16(buf, lo + 26);
    const start = lo + 30 + localNameLength + u16(buf, lo + 28);
    if (start + csize > central || (method === 0 && csize !== size) ||
        dec.decode(buf.subarray(lo + 30, lo + 30 + localNameLength)) !== name)
      throw new Error('Invalid ZIP entry.');
    if (name.endsWith('/') || !include(name)) continue;
    total += size;
    if (total > limits.bytes || size > limits.memberBytes) throw new Error('ZIP exceeds the import limit.');
    members.push({ name, method, start, csize, size, crc });
  }
  if (p !== end) throw new Error('Invalid ZIP directory.');
  const out = [];
  for (const { name, method, start, csize, size, crc } of members) {
    const raw = buf.subarray(start, start + csize);
    let data;
    if (method === 0) data = raw;
    else if (method === 8) data = await inflateRaw(raw, size);
    else throw new Error('unsupported ZIP compression in ' + name);
    if (data.length !== size || crc32(data) !== crc) throw new Error('Invalid ZIP entry.');
    out.push({ name, data });
  }
  return out;
}


// ------------------------------------------------------------- fields (worlds)
/*
 * What belongs to which field. Every edition carries complete sets of characters
 * for several field types. Neon Planets has three additional fields and shares
 * sprite groups across characters. The character table has 30-byte records:
 * id, animation id, name index, stage, line, ..., field at word 7.
 * Field maps are 7 sprites of 64x64x64 per field (Tropical/Glacier: plus 7 overlay
 * sprites of 64x64x32), close-ups are 6 sprites of 64x64x4 per field type.
 */
const FIELD_NAMES = { 1: 'Land', 2: 'Water', 3: 'Sky', 4: 'Forest', 5: 'Tropical', 6: 'Glacier',
  7: 'Cosmic Planet', 8: 'New Tamagotchi Planet', 9: 'Tamagotchi Planet' };
function charTable(dp) {
  const u32 = (o) => (dp[o] | (dp[o + 1] << 8) | (dp[o + 2] << 16) | (dp[o + 3] << 24)) >>> 0;
  const u16 = (o) => dp[o] | (dp[o + 1] << 8);
  const n = u32(0);
  for (let t = 0; t < Math.min(n, 40); t++) {
    const a = u32(4 + 4 * t) * 2, b = u32(8 + 4 * t) * 2;
    if (b > a && b <= dp.length && (b - a) % 30 === 0 && b - a >= 60 && u16(a) === 0xFFFF && u16(a + 30) === 1000) {
      const out = [];
      for (let o = a; o < b; o += 30) out.push({
        id: u16(o), animation: u16(o + 2), name: u16(o + 4) + 1, stage: u16(o + 6), line: u16(o + 8),
        rank: u16(o + 10), field: u16(o + 14), flags: u16(o + 16),
      });
      return out;
    }
  }
  return [];
}
/** Character records with their first sprite index. Several Neon records may
 *  use the same group, especially the younger stages and returning adults. */
function characterSprites(ctx) {
  const chars = charTable(ctx.files[0]).filter((c) => c.id > 1000 && c.id < 9000);
  if (ctx.editionId === 8) {
    // Neon has 169 groups. Its fallback uses animation 26, and the
    // playable sprite sets in pack order use 27 through 194.
    const animations = [...new Set(chars.map(c => c.animation))].sort((a, b) => a - b);
    if (animations.length + 1 !== ctx.groups.length || !animations.every((a, i) => a === i + 27)) return [];
    return chars.map(c => ({ ...c, group: ctx.groups[c.animation - 26] }));
  }
  const transplant = root.ParaLabNeonTransplant ||
    (typeof require !== 'undefined' && u32(ctx.rom, 0x107000) === 0x5747524E ? require('../device/rom-patches/experimental-neon/transplant.js') : null);
  if (transplant?.installed(ctx.rom) || root.ParaLabSpecialFood?.installed(ctx.rom)) {
    // Imported animations can reuse individual sprites from unrelated groups.
    // The pre-existing figures still occupy the original contiguous groups.
    const legacy = chars.filter(c => c.field < 7);
    if (ctx.groups.length < legacy.length + 1) return [];
    return legacy.map((c, i) => ({ ...c, group: ctx.groups[i + 1] }));
  }
  if (chars.length + 1 !== ctx.groups.length) return [];
  return chars.map((c, i) => ({ ...c, group: ctx.groups[i + 1] }));
}
function fieldSets(ctx) {
  const chars = characterSprites(ctx);
  const types = [...new Set(chars.map((c) => c.field).filter((f) => FIELD_NAMES[f]))].sort((a, b) => a - b);
  const kind = (i) => { const h = spriteHeader(ctx.entries[i]); return h.sw === 64 && h.sh === 64 ? Math.max(1, h.iw) * Math.max(1, h.ih) : 0; };
  const maps = [];
  ctx.entries.forEach((e, i) => { const k = kind(i); if (k === 64) maps.push(i); });
  // close-ups: the longest run of 64x64x4 sprites, 6 per field type
  let best = [0, 0];
  for (let i = 0; i < ctx.entries.length; i++) { if (kind(i) !== 4) continue; let j = i; while (j + 1 < ctx.entries.length && kind(j + 1) === 4) j++; if (j - i + 1 > best[1] - best[0]) best = [i, j + 1]; i = j; }
  const nClose = Math.floor((best[1] - best[0]) / 6);
  const nMap = Math.floor(maps.length / 7);
  // maps belong to the highest field types present (Tropical/Glacier: Forest, Tropical, Glacier)
  const neon = ctx.editionId === 8;
  const mapTypes = neon ? (nMap === 3 ? [7, 8, 9] : []) : types.slice(Math.max(0, types.length - nMap));
  // Neon stores the six legacy close-up backgrounds and foregrounds in pairs.
  const neonClose = 2237;
  const hasNeonClose = neon && ctx.entries.length >= neonClose + 12 &&
    ctx.entries.slice(neonClose, neonClose + 12).every((_, i) => kind(neonClose + i) === 4);
  return types.map((tp) => {
    const m = mapTypes.indexOf(tp), maps7 = m >= 0 ? maps.slice(7 * m, 7 * m + 7) : [];
    const overlays = [];
    if (maps7.length) { const last = maps7[6]; for (let j = last + 1; j < last + 8 && j < ctx.entries.length && kind(j) === 32; j++) overlays.push(j); }
    let close = [];
    if (hasNeonClose && tp <= 6) close = [neonClose + 2 * (tp - 1), neonClose + 2 * (tp - 1) + 1];
    if (!neon && tp <= nClose) close = Array.from({ length: 6 }, (_, k) => best[0] + 6 * (tp - 1) + k);
    return { type: tp, name: FIELD_NAMES[tp], chars: chars.filter((c) => c.field === tp), maps: maps7, overlays, closeups: close };
  });
}


// ------------------------------------------------------------ texts (1.6.8)
/*
 * The third file of the asset archive is an ARC with one text table per language (JP, EN, FR, DE, PT, ES, IT and
 * two Chinese ones). A table: u16 offsets (in u16 units from the table start; the first one is the number of
 * entries), then the strings, u16 glyph codes ending in 0. Names (Tamas, items, fields) are entries of it. A changed
 * name goes into every table with Latin letters; the strings are laid out anew, so a name may be longer.
 */
const TXT_ENC = { ' ': 305, '&': 375, "'": 376, '.': 381, '!': 370, '?': 388, '/': 382 };
for (let i = 0; i < 26; i++) TXT_ENC[String.fromCharCode(65 + i)] = 318 + i;
for (let i = 0; i < 10; i++) TXT_ENC[String(i)] = 306 + i;
const TXT_DEC = {}; for (const k in TXT_ENC) TXT_DEC[TXT_ENC[k]] = k; TXT_DEC[317] = ' ';
/** Clean a name for the Paradise font: capitals, digits, space and . & ' ! ? / ; null if nothing is left. */
function textClean(s) { const t = String(s || '').toUpperCase().split('').filter((c) => c in TXT_ENC).join('').replace(/\s+/g, ' ').trim(); return t || null; }
function textTablesOf(rom, base = ASSET_BASE) {
  const root = arcParse(rom, base), off = base + root.ents[2].offset;
  if (u32(rom, off) !== ARC_MAGIC) return null;
  const tabs = arcFiles(rom, off).map((b) => {
    const w = (o) => b[o] | (b[o + 1] << 8), n = w(0), offs = [];
    const native = w(2) === n + 2 && w(2 * (n + 1)) * 2 === b.length;
    for (let i = 0; i < (native ? n + 2 : n); i++) offs.push(w(2 * i));
    return { b, n, offs, native };
  });
  return { off, tabs };
}
// Return the byte span of a zero-based native string, including its terminator.
function nativeTextEntry(rom, assets, language, id) {
  if (assets + 64 > rom.length || u32(rom, assets) !== ARC_MAGIC) return null;
  const strings = assets + u32(rom, assets + 52);
  if (strings + 160 > rom.length || u32(rom, strings) !== ARC_MAGIC ||
      u32(rom, strings + 12) !== 9 || language < 0 || language >= 9) return null;
  const descriptor = strings + 20 + language * 16;
  const table = strings + u32(rom, descriptor), size = u32(rom, descriptor + 8);
  if (table + size > rom.length || id < 0 || size < 2 * (id + 3) || u16(rom, table) <= id) return null;
  const start = table + 2 * u16(rom, table + 2 * (id + 1));
  const end = table + 2 * u16(rom, table + 2 * (id + 2));
  if (start < table + 2 * (u16(rom, table) + 2) || end <= start ||
      end > table + size || u16(rom, end - 2) !== 0) return null;
  return { strings, start, end };
}
function txtWords(t, i) { const w = (o) => t.b[o] | (t.b[o + 1] << 8), out = []; for (let o = 2 * t.offs[i]; o + 1 < t.b.length; o += 2) { const c = w(o); if (!c) break; out.push(c); } return out; }
/* Latin table: its words for LAND/WATER/SKY-like entries are capitals or accented letters */
function txtLatin(t) { if (t.n < 20) return false; const ws = txtWords(t, 1); return ws.length > 2 && ws.every((c) => (c >= 305 && c <= 470) || c === 61440); }
/** English text i (Paradise font), '' if it has other glyphs */
function textGet(rom, i) {
  const x = textTablesOf(rom); if (!x) return '';
  const t = x.tabs.find(txtLatin); if (!t || i > (t.native ? t.n : t.n - 1)) return '';
  let s = ''; for (const c of txtWords(t, i)) { if (TXT_DEC[c] === undefined) return ''; s += TXT_DEC[c]; } return s.trim();
}
/** ROM with changed texts. edits: Map text index -> name (cleaned). Throws if the archive would not fit. */
function textApply(rom, edits) {
  if (!edits || !edits.size) return rom;
  const x = textTablesOf(rom); if (!x) throw new Error('text tables not found');
  const tabs = x.tabs.map((t) => {
    if (!txtLatin(t)) return t.b;
    const end = t.b.length >> 1, segs = [];
    const first = t.native ? 1 : 0, last = t.native ? t.n : t.n - 1;
    for (let i = first; i <= last; i++) {
      const a = t.offs[i], b = t.offs[i + 1] ?? end;
      let seg = t.b.subarray(2 * a, 2 * b);
      const nm = edits.has(i) ? textClean(edits.get(i)) : null;
      // Only replace rows that contain exactly one complete string.
      if (nm && i > 0 && (t.native || i < last) && b === a + txtWords(t, i).length + 1) {
        const ns = new Uint8Array(2 * (nm.length + 1)); [...nm].forEach((c, k) => w16(ns, 2 * k, TXT_ENC[c])); seg = ns;
      }
      segs.push(seg);
    }
    let pos = t.offs.length; const head = new Uint8Array(2 * pos);
    segs.forEach((sg, i) => { if (pos > 0xFFFF) throw new Error('text table too long'); w16(head, 2 * (first + i), pos); pos += sg.length >> 1; });
    if (t.native) {
      if (pos > 0xFFFF) throw new Error('text table too long');
      w16(head, 0, t.n);
      w16(head, 2 * (t.n + 1), pos);
    }
    const out = concat([head, ...segs]);
    return (t.b.length & 1) ? concat([out, new Uint8Array(1)]) : out;
  });
  const files = arcFiles(rom, ASSET_BASE); files[2] = arcBuild(tabs);
  const ctx = openRom(rom), root = arcBuild(files), end = ASSET_BASE + root.length;
  if (end > ctx.limit) throw new Error('too big: assets would end at 0x' + end.toString(16));
  const out = rom.slice(); out.set(root, ASSET_BASE);
  if (end < ctx.assetEnd) out.fill(0xff, end, ctx.assetEnd);
  verifyRom(out, []);
  return out;
}

root.ParaLabCore = { paraLayers, faceFirst, facePoses, layersMove, EYE_V2, smaDetect, smaLoad, eyeFirst, eyeRelGet, shiftEyes, textClean, textGet, textApply, textTablesOf, nativeTextEntry, txtWords, TXT_ENC,
  fieldSets, charTable, characterSprites, FIELD_NAMES,
  ASSET_BASE, EDITIONS, editionIdOf, GROUP_PARTS, GROUP_SHEET_W, GROUP_SHEET_H,
  arcParse, arcFiles, arcBuild, arcChecksum, packSplit, packJoin, spriteHeader, characterPaletteVariants, spriteDecode, spriteEncode, spriteBlank, spriteTiny, spriteAlign, partOptions, launcherKeep, launcherChanges, isLauncher,
  lzEnc, lzDecodeSprite, rleEncode, rleDecode, LEGACY_LZ4_TAG, quantize, findGroups, findEgg, openRom, buildRom, verifyRom,
  sheetLayout, sheetFromSubs, subsFromSheet, groupSheet, groupFromSheet, emptyImage, sameImage, crop,
  dimLoad, dimCharParts, dimEggSubs, dimCharPartsWithEyes, dimGuessEye, eyeRectAt, eyeVariants, setEyeOffset, hideEyes, dimEyePreset, DIM_EYE_PRESETS, place, numberImage, zipBuild, zipRead, zipLimits, crc32,
};
if (typeof module !== 'undefined') module.exports = root.ParaLabCore;
})(typeof window !== 'undefined' ? window : globalThis);

/*
 * Paramix Studio: Paramix menu in the ROM (field switch, items, Tamapoints).
 *
 * A small program in the ROM, launched like the emulator and DOOM through the stub
 * (hold A and C on the home screen). It can
 *   - switch the field (Land/Water/Sky or Tropical/Glacier), each field with
 *     its own save, which is packed into a slot when switching,
 *   - put items into the bag and set Tamapoints (as in the TamaParadise app),
 *   - launch an installed program (DOOM, TamaEmu).
 * Anything that depends on the edition lives in the program's settings block and is
 * set here (profiles below, measured on the factory images).
 *
 * Location in flash:
 *   without DOOM: program and catalog from 0x0B1000, slots behind the character data
 *   with DOOM:    program, catalog and slots in the free end of the DOOM program region
 */
(function (root) {
'use strict';

const XIP_DEC = 0x11000;
const xip = (off) => 0x10000000 + off - XIP_DEC;
const APP_OFF = 0xA0000, STUB_OFF = 0xB0000, FELD_OFF = 0xB1000, FELD_END = 0xC0000;
const MENU_FONT_B64 = '__FELD_FONT_B64__';
const MENU_TITLE_B64 = '__FELD_TITLE_B64__';
const DOOM_CODE = 0xB1000, DOOM_SAVE = 0x10E000;
const SLOT_BASE = 0x830000, SLOT_SIZE = 0x58000, GUEST_OFF = 0x940000;
const FELD_MAGIC = 0x444C4546, SLOT_MAGIC = 0x544C5346, CAT_MAGIC = 0x54414350, PMXC = 0x43584D50, PDMC = 0x434D4450;
const PH_RING = 0x77777771, PH_APP = 0x1234ABCD, PH_FELD = 0x6789EF01, PH_AUTO = 0x66666661, PH_ORIG = [0x22222221, 0x33333331, 0x44444441, 0x55555551];
const HOOK_OFF = [0x40, 0x46, 0x4C, 0x52];
const F_FIELDS = 1, F_BAG = 2, F_TAMA = 4, F_SAVES = 8, F_LAUNCH = 16;
const F_RESIDENT_BANKS = 0x4000;
const F_KEEP_AWAKE = 0x8000;
const F_RING = 0x80, F_NO_SHORTCUT = 0x2000; // persisted opt-out; the A+C menu remains enabled
const F_BOOK6 = 256; // native Tama File has the three additional regions
const F_BOOK_SKY = 0x10000; // Jade Forest's separate Sky Tama File
const F_NEON_TRAVEL = 0x20000, F_SINGLE_SLOT_TOYS = 0x40000;
const F_EGG_HUNT = 0x80000;
const F_POINTS_LOCK = 0x100000;
const F_APPS = 512;  // ordinary launcher menu without legacy Paradise save tools
const F_NEON_TAMA = 0x800;
const F_NEON_EDIT = 1024;
const F_NEON_SAVES = 0x1000, NEON_ACTIVE_MAGIC = 0x5641534E;
const SWITCH_JOURNAL_MAGIC = 0x4A575350;
const NEON_SLOT_OFF = 0xD25000, NEON_SLOT_SIZE = 0x20000, NEON_SLOT_COUNT = 3;
const neonSlotRange = () => [NEON_SLOT_OFF - 0x2000, NEON_SLOT_OFF + NEON_SLOT_COUNT * NEON_SLOT_SIZE];
const NEON_BOOT = 0x2B0CC, NEON_BOOT_GUARD = 0x380;
const NEON_BOOT_ORIGINAL = Uint8Array.of(0x80, 0xB5, 0x86, 0xB0, 0x04, 0x90, 0x03, 0x91);
/* GPLAY (1.7.2 test14): play time in DOOM, Wolfenstein, Game Boy and Master System earns Tamapoints (the programs read
 * this flag from the menu's settings block, see emu/src/emu/gplay.h). Only in a ROM with the Paradise. */
const F_GPLAY = 64, GPLAY = true;
/*
 * Launcher ROM (1.6.8): the handlers of every scene after the setup point to the stub's launch entry
 * (+0x20), so the menu comes up instead of the game. The setup scenes below stay. The original handlers
 * are kept in the stub page at +0x400 ("PLNC", count, then per scene: table offset, four handlers).
 */
const LAUNCH_ENTRY = 0x20, LREC_OFF = 0x400, LREC_MAGIC = 0x434E4C50;
// Only the game's own scenes (home, care, events, lab, shop, space); the setup and everything not clearly part of the
// game stay (also SETTING_*: the clock after "continue" may use it). Measured in the Paradise emulator (1.6.8): the four
// handlers 8 bytes behind a scene's name belong to the NEXT scene of the table (the setup runs, in this naming,
// OSEWAGAME_03, STARTUP, CORRECTTIME, LANGUAGE, DATETIME, BIRTHDAY, i.e. really STARTUP, INITIAL_LOGO, LANGUAGE,
// DATETIME, BIRTHDAY, PLANETNAME). So scene N is redirected in the entry of the scene before it.
const LAUNCH_SCENE = /^PSID_(HOME|HOME_\w+|OSEWA_\w+|CELL_STATUS|LABOMENU\w*|LBMENU_\w+|INFO_\w+|SHOP_\w+|BOOK_\w+|HELP_\w+|EVENT_\w+|LABOGAME_\w+|OSEWAGAME_\w+|TAMASPACE_\w+)$/;
const isHandler = (v) => v >= 0x10000000 && v < 0x10100000 && (v & 1) === 1;
/*
 * Per redirected scene a block of 52 bytes in the trampoline pages (behind the menu program): table offset, the four
 * original handlers, then four trampolines "ldr.w r12, <original>; b.w <stub + 0x2C>". The stub starts the menu only
 * once the Paradise has a save, otherwise it jumps to r12 (the original), so a setup after a reset finishes normally.
 * The stub page holds at +0x400: "PLNC", count, offset of the trampoline pages.
 */
const LCHECK_ENTRY = 0x2C, TBLK = 52;
function launchScenes(tab) {
  const ent = Object.entries(tab).sort((x, y) => x[1] - y[1]), r = [];
  for (let i = 1; i < ent.length; i++) if (LAUNCH_SCENE.test(ent[i][0])) r.push(ent[i - 1][1]);
  return r;
}
function launchSize(out, tab) { return page(TBLK * launchScenes(tab).filter((o) => [0, 1, 2, 3].every((k) => isHandler(u32(out, o + 12 + 4 * k)))).length); }
/** Thumb-2 b.w from address `from` to `to` (both in the XIP window): two halfwords */
function bw(from, to) {
  const off = to - (from + 4), S = off < 0 ? 1 : 0, imm = off >>> 1;
  const imm11 = imm & 0x7FF, imm10 = (imm >>> 11) & 0x3FF, I2 = (imm >>> 21) & 1, I1 = (imm >>> 22) & 1;
  const J1 = (~I1 ^ S) & 1, J2 = (~I2 ^ S) & 1;
  return [0xF000 | (S << 10) | imm10, 0x9000 | (J1 << 13) | (J2 << 11) | imm11];
}
const AWAKE_HOOK = 0xF00, AWAKE_MAGIC = 0x314B5741, AWAKE_SAVE = 0xFC0;
// Native sleep-window routine and the separate call that starts a baby nap.
// Entries use offsets relative to the XIP window.
const AWAKE_PROFILES = {
  gen1: [0x6B854, 0xF00D9007, 0xEC16, 0x5BE10, 0xE035],
  jade: [0x6F720, 0xF00E9007, 0xED20, 0x5F27C, 0xE035],
  gen3: [0x7DC1C, 0xF0139007, 0x10812, 0x69218, 0xE043],
  neon: [0x7D758, 0xF0159007, 0x1171C, 0x68158, 0xE043],
};
function linkedBranch(from, to) {
  const [lo, hi] = bw(from, to);
  return (lo | ((hi | 0x4000) << 16)) >>> 0;
}

const NEON_TRAVEL_SITE = 0x29CD0, NEON_TRAVEL_HELPER = 0xF80;
function neonTravelPatch(rom, stub, restore = false, probe = false) {
  const site = NEON_TRAVEL_SITE, at = stub + NEON_TRAVEL_HELPER;
  const stageCheck = 0xBFC82803; // cmp r0, #3; it gt
  const branch = linkedBranch(xip(site), xip(at));
  const optionAddress = 0x18000290 + 0xFC4;
  const magic = 0x3156544E; // NTV1
  if (u32(rom, site - 4) !== 0x0082F3C0 || u32(rom, site + 6) !== 0x1068F643 ||
      u32(rom, site) !== (restore ? branch : stageCheck) ||
      u16(rom, site + 4) !== (restore ? 0xBF00 : 0x2201)) return false;
  if (restore) {
    if (u32(rom, at + 0x14) !== optionAddress || u32(rom, at + 0x18) !== magic) return false;
  } else if (!probe) {
    const labels = 'PLANET TRAVEL ON\0PLANET TRAVEL OFF\0';
    if (!isFF(rom, at, 0x1C + labels.length)) return false;
    // r0 is the growth stage, r2 starts at zero. Replay the original
    // comparison for other stages and for saves without the opt-in marker.
    const code = [
      0x2803, 0xDD06, // cmp r0, #3; ble done
      0x2805, 0xDC03, // cmp r0, #5; bgt locked
      0x4802, 0x7800, // ldr r0, optionAddress; ldrb r0, [r0]
      0x28B6, 0xD000, // cmp r0, #0xb6; beq done
      0x2201, 0x4770, // locked: movs r2, #1; done: bx lr
    ];
    code.forEach((word, i) => w16(rom, at + 2 * i, word));
    w32(rom, at + 0x14, optionAddress);
    w32(rom, at + 0x18, magic);
    for (let i = 0; i < labels.length; i++) rom[at + 0x1C + i] = labels.charCodeAt(i);
  }
  if (probe) return true;
  w32(rom, site, restore ? stageCheck : branch);
  w16(rom, site + 4, restore ? 0x2201 : 0xBF00);
  return true;
}
function keepAwakePatch(rom, stub, profile, restore = false, probe = false) {
  const at = stub + AWAKE_HOOK, entry = AWAKE_PROFILES[profile];
  if (!entry && (!restore || probe)) return false;
  if (!entry) throw new Error('Keep awake hook does not match this ROM');
  const [window, windowTail, nap, setter, napTail] = entry;
  const windowSite = XIP_DEC + window, napSite = XIP_DEC + nap;
  const windowOriginal = 0xB088B580;
  const [lo, hi] = bw(xip(windowSite), xip(at));
  const windowBranch = (lo | (hi << 16)) >>> 0;
  const napOriginal = linkedBranch(xip(napSite), 0x10000000 + setter);
  const napBranch = linkedBranch(xip(napSite), xip(at + 0x14));
  const matches = u32(rom, windowSite + 4) === windowTail &&
    u16(rom, napSite - 2) === 0x201A && u16(rom, napSite + 4) === napTail &&
    u32(rom, windowSite) === (restore ? windowBranch : windowOriginal) &&
    u32(rom, napSite) === (restore ? napBranch : napOriginal);
  const optionAddress = CARE_PROFILES[profile].settings + AWAKE_SAVE;
  const setterAddress = (0x10000000 + setter) | 1;
  const installed = matches && u32(rom, at + 0x24) === optionAddress &&
    u32(rom, at + 0x28) === setterAddress && u32(rom, at + 0x2C) === AWAKE_MAGIC;
  if (probe) return restore ? installed : matches;
  if (restore) {
    if (!installed) throw new Error('Keep awake hook does not match this ROM');
  } else {
    if (!matches || !isFF(rom, at, 0x63)) return false;
    // The saved marker makes the normal sleep window return false and skips
    // the baby-nap event setter. Without it, resume both original routines.
    const code = [0x4908, 0x7809, 0x29A7, 0xD101, 0x2000, 0x4770, 0xB580, 0xB088, 0, 0,
      0x4903, 0x7809, 0x29A7, 0xD001, 0x4902, 0x4708, 0x4770, 0xBF00];
    code.forEach((halfword, i) => w16(rom, at + 2 * i, halfword));
    bw(xip(at + 0x10), xip(windowSite + 4)).forEach((halfword, i) => w16(rom, at + 0x10 + 2 * i, halfword));
    w32(rom, at + 0x24, optionAddress);
    w32(rom, at + 0x28, setterAddress);
    w32(rom, at + 0x2C, AWAKE_MAGIC);
    // Fixed-width menu labels, read directly from the launcher flash page.
    const labels = 'AWAKE ON\0\0AWAKE OFF\0AFFECTS GROWTH\0';
    for (let i = 0; i < labels.length; i++) rom[at + 0x40 + i] = labels.charCodeAt(i);
  }
  w32(rom, windowSite, restore ? windowOriginal : windowBranch);
  w32(rom, napSite, restore ? napOriginal : napBranch);
  return true;
}
function keepAwakeSupport(rom, menu) {
  return keepAwakePatch(rom, menu?.stubOff ?? 0, edition(rom)?.profile.name,
    !!(menu?.flags & F_KEEP_AWAKE), true);
}
const CARE_OFFSET = 0xC00, CARE_RECORD = 0x40, CARE_MAGIC = 0x45524143, CARE_OPTIONS_MAGIC = 0x32524143;
const CARE_STORAGE_MAGIC = 0x33524143;
const CARE_AUTOPILOT_PATCH = 1, CARE_FUEL_PATCH = 2, CARE_NO_LEGACY = 4, CARE_FUEL_ENTRY = 0x68;
const CARE_PROFILES = {
  gen1: { layout: 0, settings: 0x18000B9C, fuelOffset: 0x11F,
    tick: [0x22800, 0xB0D0B580, 0x914E904F, 0xFE7BF067], fuel: [0x67730, 0xF8ADB083, 0xF640000A, 0xF6C130A0] },
  jade: { layout: 1, settings: 0x18000B9C, fuelOffset: 0x123,
    tick: [0x229A0, 0xB0D0B580, 0x914E904F, 0xF837F06C], fuel: [0x6AAD8, 0xF8ADB083, 0xF640000A, 0xF6C130A0] },
  gen3: { layout: 2, settings: 0x18000BE4, fuelOffset: 0x12F,
    tick: [0x244BC, 0xB0CEB580, 0x914C904D, 0xFC5BF07D], fuel: [0x73748, 0xF8ADB083, 0xF640000A, 0xF6C130E8] },
  neon: { layout: 3, settings: 0x18000290, fuelOffset: 0x12F,
    tick: [0x2533C, 0xB0CEB580, 0x914C904D, 0xF96AF07F], fuel: [0x72284, 0xF8ADB083, 0xF240000A, 0xF6C12094] },
};
const TOY_MODE_HELPER = 0xE60, TOY_MODE_SAVE = 0xFCC, TOY_MODE_MAGIC = 0x31594F54;
const TOY_MODE_PROFILES = {
  gen1: [0x4D85C, 0x0540F8D0, 0x00C0F244],
  jade: [0x4F804, 0x0540F8D0, 0x00C0F244],
  gen3: [0x54FCC, 0x0544F8D0, 0x1084F244],
  neon: [0x55692, 0x0544F8D0, 0x009CF643],
};
const TOY_MODE_ORIGINAL = 0x28038AC0;
const TOY_MODE_LABELS = '1-SLOT TOYS ON\0' + '1-SLOT TOYS OFF\0' + 'AFFECTS PLAY\0';
const TOY_MODE_SIZE = 0x20 + TOY_MODE_LABELS.length;
function singleSlotToysPatch(rom, stub, profile, restore = false, probe = false) {
  const entry = TOY_MODE_PROFILES[profile];
  if (!entry) return false;
  const [site, before, after] = entry, at = stub + TOY_MODE_HELPER;
  const branch = linkedBranch(xip(site), xip(at));
  const settings = CARE_PROFILES[profile].settings + TOY_MODE_SAVE;
  const matches = u32(rom, site - 4) === before && u32(rom, site + 4) === 0xE7FFD110 &&
    u32(rom, site + 8) === after && u32(rom, site) === (restore ? branch : TOY_MODE_ORIGINAL);
  if (!matches || (restore && (u32(rom, at + 0x18) !== settings || u32(rom, at + 0x1C) !== TOY_MODE_MAGIC))) return false;
  if (probe) return true;
  if (restore) {
    w32(rom, site, TOY_MODE_ORIGINAL);
    return true;
  }
  if (!isFF(rom, at, TOY_MODE_SIZE)) return false;
  // Normal placement consumes the original comparison flags. Only the
  // placement scene reads the override; rendering and scripts use the item as-is.
  const code = [
    0x8AC0, 0x2804, 0xD104, // ldrh r0,[r0,#22]; cmp r0,#4; bne original comparison
    0x4904, 0x7809, 0x29D3, // ldr r1,settings; ldrb r1,[r1]; cmp r1,#0xd3
    0xBF08, 0x2003,         // it eq; moveq r0,#3
    0x2803, 0x4770,         // cmp r0,#3; bx lr
  ];
  code.forEach((word, i) => w16(rom, at + 2 * i, word));
  w32(rom, at + 0x18, settings);
  w32(rom, at + 0x1C, TOY_MODE_MAGIC);
  for (let i = 0; i < TOY_MODE_LABELS.length; i++) rom[at + 0x20 + i] = TOY_MODE_LABELS.charCodeAt(i);
  w32(rom, site, branch);
  return true;
}
function singleSlotToysSupport(rom, menu) {
  return singleSlotToysPatch(rom, menu?.stubOff ?? 0, edition(rom)?.profile.name,
    !!(menu?.flags & F_SINGLE_SLOT_TOYS), true);
}
// The hunt reads the time bucket once, then reads the found flags three
// times while counting and building candidates. Its later writes stay native.
const HUNT_OPTIONS = 0x270, HUNT_SAVE = 0xFD0, HUNT_MARK = 0xA9;
const HUNT_LABELS = 'HUNT AT NIGHT ON\0HUNT AT NIGHT OFF\0REPEAT HUNT ON\0REPEAT HUNT OFF\0';
const HUNT_PROFILES = {
  gen1: [0x3AE8C, 0x0EFA8, [0x3B034, 0x3B20E, 0x3B234], [0x9960, 0x9B61, 0x9A61]],
  jade: [0x3CE3C, 0x0F0B4, [0x3CFE8, 0x3D1BE, 0x3D1E6], [0x9960, 0x9B61, 0x9A61]],
  gen3: [0x4223A, 0x10C18, [0x42410, 0x42642, 0x4266A], [0x9976, 0x9B77, 0x9A77]],
  neon: [0x42A4C, 0x11B24, [0x42B76, 0x42CFA, 0x42D22], [0x9978, 0x9B79, 0x9A79]],
};
function eggHuntPatch(rom, stub, profile, restore = false, probe = false) {
  const spec = HUNT_PROFILES[profile];
  if (!spec) return false;
  const [time, clock, reads, loads] = spec;
  const readRegs = [0, 2, 1], shifts = [0x40C8, 0x40DA, 0x40D1];
  const sites = [time, ...reads].map(off => XIP_DEC + off);
  const at = stub + HUNT_OPTIONS;
  const originals = [linkedBranch(xip(sites[0]), 0x10000000 + clock),
    ...loads.map((word, i) => word | (shifts[i] << 16))];
  const branches = sites.map((site, i) => linkedBranch(xip(site), xip(at + 16 * i)));
  if (sites.some((site, i) => u32(rom, site) !== (restore ? branches[i] : originals[i]) ||
      u16(rom, site + 4) !== [0xF88D, 0x07C0, 0xF002, 0xF001][i])) return false;

  if (probe && !restore) return true;
  const helper = new Uint8Array(0x48 + HUNT_LABELS.length);
  const emit = (off, code) => code.forEach((word, i) => w16(helper, off + 2 * i, word));
  // At night the hunt sees a valid time bucket. When off, tail-call the native classifier.
  emit(0, [0x490F, 0x7809, 0x2900 | HUNT_MARK, 0xD101, 0x2000, 0x4770, 0x490D, 0x4708]);
  loads.forEach((load, i) => {
    const off = 16 * (i + 1);
    const scratch = (load >> 8) & 7; // This register gets reloaded from the stack below.
    // Repeat mode treats previously found entries as available for this round.
    emit(off, [0x4800 | (scratch << 8) | ((0x40 - off - 4) >> 2),
      0x7840 | (scratch << 3) | scratch, 0x2800 | (scratch << 8) | HUNT_MARK,
      0xBF08, 0x2000 | (readRegs[i] << 8), load, shifts[i], 0x4770]);
  });
  w32(helper, 0x40, CARE_PROFILES[profile].settings + HUNT_SAVE);
  w32(helper, 0x44, (0x10000000 + clock) | 1);
  for (let i = 0; i < HUNT_LABELS.length; i++) helper[0x48 + i] = HUNT_LABELS.charCodeAt(i);
  if (restore ? !helper.every((byte, i) => rom[at + i] === byte) : !isFF(rom, at, helper.length)) return false;
  if (probe) return true;
  if (!restore) rom.set(helper, at);
  sites.forEach((site, i) => w32(rom, site, restore ? originals[i] : branches[i]));
  return true;
}
const POINTS_LOCK_HELPER = 0xEB0, POINTS_LOCK_SAVE = 0xFD2;
const POINTS_LOCK_PROFILES = {
  gen1: [0xD442, 0xF230, 0xB0],
  jade: [0xD6AA, 0xF33C, 0xB0],
  gen3: [0xF232, 0x10E58, 0xBC],
  neon: [0xFC42, 0x11D64, 0xBC],
};
function pointsLockPatch(rom, stub, profile, restore = false, probe = false) {
  const spec = POINTS_LOCK_PROFILES[profile];
  if (!spec) return false;
  const [adjust, spend, points] = spec;
  const sites = [adjust, spend].map(off => XIP_DEC + off);
  const at = stub + POINTS_LOCK_HELPER, original = (points << 16) | 0xF8C1;
  const jump = (from, to) => {
    const [lo, hi] = bw(xip(from), xip(to));
    return (lo | (hi << 16)) >>> 0;
  };
  const branches = [jump(sites[0], at), jump(sites[1], at + 24)];
  const preceding = [0x0100F6C1, 0x1A800000 | points];
  const following = [0x4770B004, 0xF88D2001];
  if (sites.some((site, i) => u32(rom, site) !== (restore ? branches[i] : original) ||
      u32(rom, site + 4) !== following[i])) return false;
  if (u32(rom, sites[0] - 4) !== preceding[0] || u32(rom, sites[1] - 4) !== preceding[1] ||
      u16(rom, sites[1] - 6) !== 0xF8D1) return false;

  if (probe && !restore) return true;
  const helper = new Uint8Array(44);
  // Adjust: the game has already computed the capped result. Suppress a
  // smaller balance when locked, then run the original leaf epilogue.
  const code = [0x4A09, 0x7812, 0x2ABA, 0xD103, 0xF8D1, 0x2000 | points, 0x4290, 0xD301,
    0xF8C1, points, 0xB004, 0x4770,
    // Spend: the game already checked affordability. Preserve its success
    // return, item/transaction effects, and original link register.
    0x4B03, 0x781B, 0x2BBA, 0xD001, 0xF8C1, points];
  code.forEach((word, i) => w16(helper, 2 * i, word));
  w32(helper, 36, jump(at + 36, sites[1] + 4));
  w32(helper, 40, CARE_PROFILES[profile].settings + POINTS_LOCK_SAVE);
  if (restore ? !helper.every((byte, i) => rom[at + i] === byte) : !isFF(rom, at, helper.length)) return false;
  if (probe) return true;
  if (!restore) rom.set(helper, at);
  sites.forEach((site, i) => w32(rom, site, restore ? original : branches[i]));
  return true;
}
function gameplayPatchSupport(rom, menu) {
  const profile = edition(rom)?.profile.name, stub = menu?.stubOff ?? 0, flags = menu?.flags ?? 0;
  return (profile === 'neon' && neonTravelPatch(rom, stub, !!(flags & F_NEON_TRAVEL), true) ? F_NEON_TRAVEL : 0) |
    (eggHuntPatch(rom, stub, profile, !!(flags & F_EGG_HUNT), true) ? F_EGG_HUNT : 0) |
    (pointsLockPatch(rom, stub, profile, !!(flags & F_POINTS_LOCK), true) ? F_POINTS_LOCK : 0);
}
const CARE_B64 = '__FELD_CARE_B64__';
function careOptions(rom, menu) {
  if (!menu) return 0;
  const at = menu.stubOff + CARE_OFFSET;
  if (u32(rom, at + CARE_RECORD) !== CARE_MAGIC) return 0;
  const magic = u32(rom, at + 0x58);
  return magic === CARE_STORAGE_MAGIC || magic === CARE_OPTIONS_MAGIC
    ? u32(rom, at + 0x5C) & (CARE_AUTOPILOT_PATCH | CARE_FUEL_PATCH) : CARE_AUTOPILOT_PATCH;
}
function careBookOverlap(rom, menu) {
  return !!(menu && ((menu.flags & F_BOOK_SKY) ||
    ((menu.flags & F_BOOK6) && u32(rom, menu.stubOff + 0x304) <= 3)));
}
function careUsesLegacyStorage(rom, menu) {
  return !!menu && u32(rom, menu.stubOff + CARE_OFFSET + 0x58) !== CARE_STORAGE_MAGIC;
}
function careSiteMatches(rom, [off, original, ...tail], helper) {
  return tail.every((word, i) => u32(rom, off + 4 * (i + 1)) === word)
    && (helper === undefined ? u32(rom, off) === original :
      bw(xip(off), xip(helper)).every((word, i) => u16(rom, off + 2 * i) === word));
}
function careSupport(rom, menu) {
  const profile = CARE_PROFILES[edition(rom)?.profile.name];
  if (!profile) return 0;
  const installed = careOptions(rom, menu), at = menu ? menu.stubOff + CARE_OFFSET : undefined;
  if (!careSiteMatches(rom, profile.tick, installed ? at : undefined)) return 0;
  return CARE_AUTOPILOT_PATCH | (careSiteMatches(rom, profile.fuel,
    installed & CARE_FUEL_PATCH ? at + CARE_FUEL_ENTRY : undefined) ? CARE_FUEL_PATCH : 0);
}
function careInstall(rom, stub, profile, options, bookOverlap) {
  const { layout, settings, tick, fuel, fuelOffset } = CARE_PROFILES[profile];
  if (!careSiteMatches(rom, tick) || (options & CARE_FUEL_PATCH && !careSiteMatches(rom, fuel)))
    throw new Error('Optional care patches do not match this firmware');
  const bytes = CARE_B64.startsWith('__')
    ? (typeof require === 'undefined' ? null : require('node:fs').readFileSync(__dirname + '/../device/menu/paradise-care.bin'))
    : b64(CARE_B64);
  const at = stub + CARE_OFFSET;
  if (!bytes || u32(bytes, CARE_RECORD) !== CARE_MAGIC || u32(bytes, 0x58) !== CARE_STORAGE_MAGIC ||
      bytes.length > 0x1000 - CARE_OFFSET ||
      !isFF(rom, at, bytes.length)) throw new Error('Paradise care helper does not fit the menu launcher');
  const code = new Uint8Array(bytes);
  w32(code, 0x44, tick[0]);
  w32(code, 0x48, settings);
  w32(code, 0x4C, layout);
  w32(code, 0x50, tick[1]);
  bw(xip(at + 0x54), xip(tick[0] + 4)).forEach((word, i) => w16(code, 0x54 + 2 * i, word));
  w32(code, 0x5C, options | (bookOverlap ? CARE_NO_LEGACY : 0));
  w32(code, 0x60, options & CARE_FUEL_PATCH ? fuel[0] : 0);
  w32(code, 0x64, settings + fuelOffset);
  rom.set(code, at);
  bw(xip(tick[0]), xip(at)).forEach((word, i) => w16(rom, tick[0] + 2 * i, word));
  if (options & CARE_FUEL_PATCH)
    bw(xip(fuel[0]), xip(at + CARE_FUEL_ENTRY)).forEach((word, i) => w16(rom, fuel[0] + 2 * i, word));
}
function careStrip(rom, stub) {
  const at = stub + CARE_OFFSET;
  if (u32(rom, at + CARE_RECORD) !== CARE_MAGIC) return;
  const profile = Object.values(CARE_PROFILES).find(({ layout, settings, tick }) =>
    layout === u32(rom, at + 0x4C) && tick[0] === u32(rom, at + 0x44) &&
    settings === u32(rom, at + 0x48) && tick[1] === u32(rom, at + 0x50));
  const options = careOptions(rom, { stubOff: stub });
  if (!profile || !careSiteMatches(rom, profile.tick, at) || ![1, 2, 3].includes(options) ||
      (options & CARE_FUEL_PATCH && (profile.fuel[0] !== u32(rom, at + 0x60) ||
        !careSiteMatches(rom, profile.fuel, at + CARE_FUEL_ENTRY))))
    throw new Error('Paradise care hook does not match this ROM');
  w32(rom, profile.tick[0], profile.tick[1]);
  if (options & CARE_FUEL_PATCH) w32(rom, profile.fuel[0], profile.fuel[1]);
}

function neonGuard(rom, stub, enable) {
  const guard = stub + NEON_BOOT_GUARD;
  const writeBranch = (out, off, from, to) => bw(xip(from), xip(to)).forEach((h, i) => w16(out, off + 2 * i, h));
  const branch = new Uint8Array(4);
  writeBranch(branch, 0, NEON_BOOT, guard);
  if (!NEON_BOOT_ORIGINAL.subarray(4).every((b, i) => rom[NEON_BOOT + 4 + i] === b))
    throw new Error('Neon save boot routine does not match this ROM');
  const before = enable ? NEON_BOOT_ORIGINAL.subarray(0, 4) : branch;
  if (!before.every((b, i) => rom[NEON_BOOT + i] === b)) throw new Error('Neon save boot hook does not match this ROM');
  if (!enable) { rom.set(NEON_BOOT_ORIGINAL, NEON_BOOT); return; }
  // Preserve the native entry's registers and two overwritten instructions.
  // The six journal checks mirror switch_record() in the firmware menu.
  const code = Uint8Array.from((
    '0fb4104810490268914215d1c9434268914211d10d49826891420dd1c943' +
    'c268914209d10169022906d8c9434269914202d10fbc000000000fbc80b5' +
    '86b00000000000bf000000000000000000000000').match(/../g), x => parseInt(x, 16));
  if (!isFF(rom, guard, code.length)) throw new Error('Neon save boot helper does not fit the launcher');
  writeBranch(code, 0x34, guard + 0x34, stub + LAUNCH_ENTRY);
  writeBranch(code, 0x3E, guard + 0x3E, NEON_BOOT + 4);
  const [journal] = neonSlotRange();
  w32(code, 0x44, 0x60000000 + journal);
  w32(code, 0x48, SWITCH_JOURNAL_MAGIC);
  w32(code, 0x4C, journal);
  rom.set(code, guard);
  rom.set(branch, NEON_BOOT);
}
function launchRedirect(out, tab, stubOff, tOff) {
  const list = launchScenes(tab).filter((o) => [0, 1, 2, 3].every((k) => isHandler(u32(out, o + 12 + 4 * k))));
  if (list.length > 200) throw new Error('too many scenes');
  out.fill(0xFF, tOff, tOff + page(TBLK * list.length));
  list.forEach((o, i) => {
    const b = tOff + TBLK * i;
    w32(out, b, o);
    for (let k = 0; k < 4; k++) {
      w32(out, b + 4 + 4 * k, u32(out, o + 12 + 4 * k));
      const t = b + 20 + 8 * k, lit = b + 4 + 4 * k, imm = ((t + 4) & ~3) - lit;   // literal behind: ldr.w r12, [pc, #-imm]
      w16(out, t, 0xF85F); w16(out, t + 2, 0xC000 | imm);
      const [h1, h2] = bw(xip(t + 4), xip(stubOff) + LCHECK_ENTRY); w16(out, t + 4, h1); w16(out, t + 6, h2);
      w32(out, o + 12 + 4 * k, xip(t) | 1);
    }
  });
  const at = stubOff + LREC_OFF;
  out.fill(0xFF, at, stubOff + 0x1000);
  w32(out, at, LREC_MAGIC); w32(out, at + 4, list.length); w32(out, at + 8, tOff);
}
/** Undo launchRedirect (the record in the stub page and the trampoline pages). */
function launchRestore(out, stubOff) {
  const at = stubOff + LREC_OFF;
  if (u32(out, at) !== LREC_MAGIC) return false;
  const n = Math.min(u32(out, at + 4), 200), tOff = u32(out, at + 8);
  if (tOff < 0x90000 || tOff + TBLK * n > 0x110000) return false;
  for (let i = 0; i < n; i++) { const b = tOff + TBLK * i, o = u32(out, b); for (let k = 0; k < 4; k++) w32(out, o + 12 + 4 * k, u32(out, b + 4 + 4 * k)); }
  out.fill(0xFF, tOff, tOff + page(TBLK * n));
  out.fill(0xFF, at, at + 12);
  return true;
}
/** Is the ROM a launcher ROM (menu with the launch flag)? */
function isLaunch(rom, tpl) { const f = feldFind(rom, tpl); return !!f && f.version >= 2 && (f.flags & F_LAUNCH) !== 0; }
// Six fields (six.js): helper page at 0x10F000, set byte in the settings block
const SIX_OFF = 0x10F000, SIX_MAGIC = 0x31584953, SIX_FLAG = 0xF04, CODE_END = 0x10F000;
const isSix = (rom) => rom.length > SIX_OFF + 4 && u32(rom, SIX_OFF) === SIX_MAGIC;
/* 1.7.2: lab games per start field (six fields version 7): a fresh field from the menu gets its game family
   in the settings byte 0xF05 (0 Tropical/Glacier, 1 Land/Water/Sky, 2 Forest = Jade Forest). Switching the
   field in the game leaves the byte alone. */
const FELD_GAMES = true, SIX_GAMES_FAM = 0xF05;
const sixGames = (rom) => FELD_GAMES && isSix(rom) && u32(rom, SIX_OFF + 4) >= 7 && (u32(rom, SIX_OFF + 32) & 4) === 4;

const rgb = (r, g, b) => ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);
/*
 * Editions. ID page: word 0 = ID, footer u16 h0, u16 h1, C minus ID,
 * inverse. Factory settings (0xEFE000/0xEFF000): zeros and these bytes, plus the
 * checksum, which the program computes itself. Bag and money as in the app.
 */
const ED_GEN3_4 = 7;
const PROFILES = [
  { name: 'gen1', idPage: 0xD49000, edIds: [1, 2, 3], ids: [1, 2, 3], names: ['LAND', 'WATER', 'SKY'], h: [1, 4], c: 0x70169E2C,
    cols: [rgb(80, 200, 60), rgb(40, 120, 255), rgb(120, 210, 255)], fieldByte: 439,
    common: [[8, 0x11], [16, 0xc0], [17, 0xa8], [168, 1], [576, 0x3f], [577, 0x1f], [1856, 1]],
    field: [[[4, 0x0c], [170, 2], [439, 0]], [[4, 4], [170, 1], [439, 1]], [[4, 4], [170, 1], [439, 2]]],
    bag: [0xb4, 0x240, 0x740], tama: 0x104, level: 0x7C },
  // Jade Forest: one ID (4), three fields in the save (byte 443): LAND, WATER, FOREST (texts 14 to 16 in the ROM).
  // 1.6.9: the block has 4 bytes more from about 0xf8 on (the firmware's offsets from 0x114 are 4 higher than Land's):
  // the bag list is at 0x244 and its amounts at 0x744 (count getter LDR [r0,#0x740] from block + 4), the money stays at 0xb4
  { name: 'jade', idPage: 0xD49000, edIds: [4], ids: [0, 0, 0], names: ['LAND', 'WATER', 'FOREST'], h: [2, 0], c: 0x849633DB,
    cols: [rgb(80, 200, 60), rgb(40, 120, 255), rgb(60, 190, 110)], fieldByte: 443,
    common: [[4, 4], [8, 17], [16, 192], [17, 168], [168, 1], [170, 3], [580, 63], [581, 31], [1860, 1]],
    field: [[[443, 0]], [[443, 1]], [[443, 2]]], bag: [0xb4, 0x244, 0x744], tama: 0x108, level: 0x7C },
  // Tropical and Glacier: same firmware, three fields (byte 499): TROPICAL, ICE (Glacier), FOREST
  // 1.7.6 GEN3_ID4 (User: Forest and Sky kept the ID of the save before, the special characters there never came): the
  // Tropical/Glacier firmware takes the ID 4, 5 or 6 and makes the home of it (1/5 first, 2/6 second, 3/4 third), so
  // Forest and Sky get the ID 4. Read back, such a page counts as edition 7 (Tropical/Glacier family, third home).
  { name: 'gen3', idPage: 0xD29000, edIds: [5, 6, ED_GEN3_4], ids: [5, 6, 4], names: ['TROPICAL', 'GLACIER', 'FOREST'], h: [3, 1], c: 0x96CB83B8,
    cols: [rgb(255, 150, 60), rgb(150, 220, 255), rgb(60, 190, 110)], fieldByte: 499,
    common: [[4, 4], [8, 17], [12, 109], [13, 1], [16, 192], [17, 168], [180, 1], [182, 1], [624, 62], [625, 31], [1904, 1]],
    field: [[[499, 0]], [[499, 1]], [[499, 2]]], bag: [0xc0, 0x270, 0x770], tama: 0x114, level: 0x88 },
  // Neon saves rotate across five pages and use a new galaxy layout.
  { name: 'neon', idPage: 0xD85000, edIds: [8], ring: true, ids: [0, 0, 0], names: ['COSMIC PLANET', 'NEW TAMAGOTCHI PLANET', 'TAMAGOTCHI PLANET'], h: [4, 0], c: 0x99431749,
    cols: [rgb(255, 150, 60), rgb(150, 220, 255), rgb(60, 190, 110)],
    common: [], field: [], bag: [0xC0, 0x284, 0x784], fieldByte: 0x207, tama: 0x114 },
];
const NAMES = { 1: 'Land', 2: 'Water', 3: 'Sky', 4: 'Jade Forest', 5: 'Tropical', 6: 'Glacier', 7: 'Tropical/Glacier', 8: 'Neon Planets' };
/* Tropical/Glacier with six fields: the second three are slots 0..2 with the set byte 1. */
function profileOf(rom, p) {
  if (!isSix(rom)) return p;
  const g = PROFILES[0];
  if (p.name === 'gen3') {
    const fam = sixGames(rom) ? [0, 0, 2, 1, 1, 1] : null, field = p.field.concat(p.field.map((f) => f.concat([[SIX_FLAG, 1]])));
    return Object.assign({}, p, {
      ids: p.ids.concat(p.ids), names: p.names.concat(g.names), cols: p.cols.concat(g.cols),
      field: fam ? field.map((f, i) => f.concat([[SIX_GAMES_FAM, fam[i]]])) : field, six: SIX_FLAG, sixMap: [0, 1, 2, 255, 3, 4, 5, 255],
    });
  }
  // Jade Forest: Sky is slot 1 (Water) with the set byte
  if (p.name === 'jade') return Object.assign({}, p, {
    ids: p.ids.concat([0]), names: p.names.concat(['SKY']), cols: p.cols.concat([g.cols[2]]),
    field: p.field.concat([[[p.fieldByte, 1], [SIX_FLAG, 1]]]), six: SIX_FLAG, sixMap: [0, 1, 2, 255, 0, 3, 2, 255],
  });
  return p;
}
const cap = (s) => s.charAt(0) + s.slice(1).toLowerCase();
const NEON_FIELD_NAMES = ['Cosmic Planet', 'New Tamagotchi Planet', 'Tamagotchi Planet'];
const NEON_MENU_NAMES = ['COSMIC', 'NEW TAMA', 'TAMA PLANET'];

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
function w16(b, o, v) { b[o] = v & 255; b[o + 1] = (v >>> 8) & 255; }
function w32(b, o, v) { b[o] = v & 255; b[o + 1] = (v >>> 8) & 255; b[o + 2] = (v >>> 16) & 255; b[o + 3] = (v >>> 24) & 255; }
function isFF(b, a, n) { for (let i = a; i < a + n; i++) if (b[i] !== 0xFF) return false; return true; }
const page = (n) => (n + 0xFFF) & ~0xFFF;
function b64(s) {
  if (typeof atob === 'function') { const t = atob(s); const o = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) o[i] = t.charCodeAt(i); return o; }
  return new Uint8Array(Buffer.from(s, 'base64'));
}
function findWord(b, v, from = 0, to = b.length) { for (let i = from; i + 4 <= to; i += 2) if (u32(b, i) === v) return i; return -1; }

/** Edition of the ROM: { profile, id } or null. */
function edition(rom) {
  // 1.7.3 test11: the ID page with a fitting footer first, Tropical/Glacier before Land (a Glacier was read as Land:
  // at 0xD49000 it has save data whose first word can be 1..6); without a footer the first word as before
  // 1.7.3 test13: a clean ROM keeps its ID page at CLEAN_ID (top, so 0xD49000 does not split the room for programs)
  for (const at of [null, CLEAN_ID]) for (const p of PROFILES.slice().reverse()) {
    const a = at || p.idPage;
    if (a + 0x1000 > rom.length) continue;
    const id = u32(rom, a), k = u32(rom, a + 0xFF8);
    if (((k + id) >>> 0) !== p.c || u32(rom, a + 0xFFC) !== (~k >>> 0)) continue;
    if (p.ring) {
      if (id === 7) return { profile: p, id: 8, at: a };
    } else if (id === 4 && p.name === 'gen3') return { profile: p, id: ED_GEN3_4, at: a };
    else if (id !== ED_GEN3_4 && p.edIds.includes(id)) return { profile: p, id, at: a };
  }
  for (const p of PROFILES) {
    const id = u32(rom, p.idPage);
    if (!p.ring && id !== ED_GEN3_4 && p.edIds.includes(id)) return { profile: p, id, at: p.idPage };
  }
  return null;
}
/** Family of an edition ID (same firmware, only the active field differs): 'gen1' (Land, Water, Sky), 'jade', 'gen3'. */
function familyOf(id) { const p = PROFILES.find((q) => q.edIds.includes(id)); return p ? p.name : null; }
/** Edition ID (1 Land ... 8 Neon Planets) or 0. */
function feldId(rom) { const e = edition(rom); return e ? e.id : 0; }
/** Does this edition have native fields backed by a known save profile? */
function canFields(rom) { const e = edition(rom); return !!(e && e.profile.ids.length); }
/** The fields of this ROM (names). */
function fieldNames(rom) { const e = edition(rom); return e?.id === 8 ? NEON_FIELD_NAMES.slice() : e ? profileOf(rom, e.profile).names.map(cap) : []; }
/** Text rows for Paradise fields, ordered by the Menu field profiles. */
function fieldNameRows(rom, includeExtra = isSix(rom)) {
  const e = edition(rom);
  if (!e || e.profile.ring) return [];
  if (includeExtra && e.profile.name === 'jade') return [14, 15, 16, 66];
  if (includeExtra && e.profile.name === 'gen3') return FIELD_TEXT.slice();
  return FIELD_TEXT.slice(0, e.profile.ids.length);
}
/** Active field (name), read from the save. */
function fieldNow(rom) {
  const e = edition(rom); if (!e) return '';
  const P = profileOf(rom, e.profile);
  if (e.id === 8) {
    const S = root.ParaLabSaves || (typeof require !== 'undefined' ? require('./saves.js') : null);
    const ring = new Map();
    for (let a = 0xD86000; a < 0xD8B000; a += 0x1000) ring.set(a, rom.subarray(a, a + 0x1000));
    const set = S && S.neonSettings(ring);
    return NEON_FIELD_NAMES[set?.page[P.fieldByte]] || NAMES[e.id];
  }
  if (!P.ids.length) return NAMES[e.id];
  let f = rom[0xEFE000 + P.fieldByte];
  if (P.six && f < 4) f = P.sixMap[(rom[0xEFE000 + P.six] === 1 ? 4 : 0) + f];
  return f < P.names.length ? cap(P.names[f]) : NAMES[e.id];
}

/** Program in the ROM: 0 none, 1 DOOM, 2 emulator (TamaEmu, T7Emu or T18Emu, see emuType). */
function appKind(rom) {
  if (u32(rom, APP_OFF + 0x140) === 0x37584D50) return 2;   // "PMX7": T7Emu
  if (u32(rom, APP_OFF + 0x140) === 0x38584D50) return 2;   // "PMX8": T18Emu
  if (u32(rom, APP_OFF + 0x140) === 0x31584D50) return 2;   // "PMX1": V1Emu (1.6.8)
  if (u32(rom, APP_OFF + 0x140) !== PMXC) return 0;
  for (let i = 0x140; i < 0x400; i += 4) if (u32(rom, APP_OFF + i) === PDMC) return 1;
  return 2;
}

/*
 * Where is the stub? Normally at 0x0B0000 (shared with the emulator and DOOM).
 * In editions whose firmware code still occupies that spot (Tropical, Glacier),
 * right after the code in the first free region below 0x110000.
 */
/** Shared with paradise-zh-patcher: a complete erase page, never save-pool
 * padding. Validate the marker before trusting or reallocating this region. */
function languagePatchPages(rom) {
  const pages = [];
  for (let p = 0x90000; p < 0x110000; p += 0x1000) {
    const magic = String.fromCharCode(...rom.subarray(p + 0x80, p + 0x88));
    if (magic !== 'ZHLANG01' && magic !== 'ZHLANG02') continue;
    const version = magic === 'ZHLANG02' ? 2 : 1;
    let sum = 0; for (let i = 0; i < 0x80; i++) sum += rom[p + i];
    let valid = u32(rom, p + 0x88) === version && u32(rom, p + 0x8C) === p && u32(rom, p + 0x98) === 0x1000 &&
      u32(rom, p + 0x94) < (version === 1 ? 3 : 4) && u32(rom, p + 0x9C) === sum;
    if (version === 1) valid = valid && u32(rom, p + 36) === u32(rom, p + 0x90);
    else {
      const flags = u32(rom, p + 0xA0), label = u32(rom, p + 0xA4), stub = u32(rom, p + 0xA8);
      let metaSum = 0; for (let i = 0; i < 0xAC; i++) metaSum += rom[p + i];
      valid = valid && flags > 0 && flags <= 3 && u32(rom, p + 0xAC) === metaSum;
      valid = valid && (flags & 1 ? u32(rom, p + 36) === u32(rom, p + 0x90) : u32(rom, p + 0x90) === 0xFFFFFFFF);
      valid = valid && (flags & 2 ? label === u32(rom, p + 36 + (flags & 1 ? 12 : 0)) && stub >= 0x90000 && stub < 0x110000 && !(stub & 4095) : label === 0xFFFFFFFF && stub === 0);
    }
    if (!valid)
      throw new Error('damaged language-patch reservation; refusing to overwrite it');
    pages.push(p);
  }
  return pages;
}
function freeStubOff(rom, codeEnd, programSize) {
  const fitsFixed = STUB_OFF + 0x1000 + programSize <= Math.min(FELD_END, codeEnd);
  if (fitsFixed && isFF(rom, STUB_OFF, 0x1000 + programSize)) return STUB_OFF;
  let p = codeEnd;
  while (p > 0x90000 && isFF(rom, p - 0x1000, 0x1000)) p -= 0x1000;
  return p === STUB_OFF && !fitsFixed ? p + 0x1000 : p;
}
function feldAt(rom, stubOff, ph) {
  const v = u32(rom, stubOff + ph);
  if (v < 0x10000000 || v >= 0x11000000) return null;
  const off = v - 0x10000000 + XIP_DEC;
  const c = off + 0x140;
  if (off + 0x200 > rom.length || u32(rom, c) !== FELD_MAGIC) return null;
  const version = u32(rom, c + 4);
  const f = { off, stubOff, version, slotOff: u32(rom, c + 8), slotSize: u32(rom, c + 12), nslots: u32(rom, c + 16), flags: F_FIELDS, catOff: 0, catN: 0 };
  if (version >= 2) { f.flags = u32(rom, c + 36); f.catOff = u32(rom, c + 272); f.catN = u32(rom, c + 276); }
  if (f.flags & F_RING) {
    // Official 1.7.6 uses this bit for the Neon ring. Those menus have no
    // fork flags. Earlier forks set it for the optional shortcut instead.
    const neon = u32(rom, c + 28) === 0xD85000;
    if (!neon || ((f.flags & F_APPS) && !(f.flags & F_NO_SHORTCUT))) {
      const code = rom.subarray(off, Math.min(off + 0x10000, rom.length));
      const legacy = !neon || new TextDecoder().decode(code).includes('PMXVER:1.7.5-');
      if (legacy) f.flags = (f.flags & ~F_RING) | F_NO_SHORTCUT;
    }
  }
  f.slotOff2 = version >= 4 ? u32(rom, c + 364) : 0; f.slotN1 = version >= 4 ? u32(rom, c + 368) : 0;
  f.poolExtraOff = version >= 11 ? u32(rom, c + 612) : 0;
  f.poolExtraPages = version >= 11 ? u32(rom, c + 616) : 0;
  f.poolGaps = [];
  if (version >= 12) {
    if (c + 640 > rom.length) return null;
    const slots = Array.from({ length: f.nslots <= 6 ? f.nslots : 0 }, (_, i) => [slotAddr(f, i), slotAddr(f, i) + f.slotSize]);
    for (let i = 0; i < 2; i++) {
      const start = u32(rom, c + 624 + i * 8), count = u32(rom, c + 628 + i * 8);
      if (!start && !count) continue;
      const end = start + count * 0x1000;
      const limit = f.flags & F_RESIDENT_BANKS ? 0xD01000 : 0xD28000;
      if (f.nslots !== 6 || !(f.flags & F_FIELDS) || !count || start % 0x1000 ||
          (i === 0 ? start < f.off + u32(rom, c + 620) || end > CODE_END : start < SLOT_BASE || end > limit) ||
          slots.some(([a, b]) => start < b && end > a)) return null;
      f.poolGaps.push([start, end]);
    }
  }
  if ((f.flags & F_NEON_SAVES) && (f.slotOff !== NEON_SLOT_OFF || f.slotSize !== NEON_SLOT_SIZE ||
      f.nslots !== NEON_SLOT_COUNT || f.slotOff2 || f.slotN1 || f.poolExtraOff || f.poolExtraPages)) return null;
  if ((f.poolExtraOff || f.poolExtraPages) && (!poolExtraValid(f) || c + 620 > rom.length)) return null;
  return f;
}
/** Flash address of slot i (from menu version 4 the slots can lie in two regions). */
function slotAddr(f, i) { return f.slotOff2 && f.slotN1 && i >= f.slotN1 ? f.slotOff2 + (i - f.slotN1) * f.slotSize : f.slotOff + i * f.slotSize; }
/** Is the menu installed? Returns { off, stubOff, version, slotOff, slotSize, nslots, flags, catOff, catN } or null. */
function feldFind(rom, tpl) {
  const ph0 = findWord(tpl, PH_FELD);
  if (ph0 < 0) return null;
  // older stubs: menu address at 0xF0 (up to 1.2.6), 0x118 (1.2.7) and 0x148 (1.6.0 to 1.6.7)
  for (const ph of [...new Set([ph0, 0xF0, 0x118, 0x148])]) {
    const f = feldAt(rom, STUB_OFF, ph);
    if (f) return f;
    for (let p = 0x90000; p < 0x110000; p += 0x1000) { const g = p !== STUB_OFF && feldAt(rom, p, ph); if (g) return g; }
  }
  return null;
}

function menuVersion(rom, off, size = 0x10000) {
  return new TextDecoder().decode(rom.subarray(off, off + size))
    .match(/(?:PLVER|PMXVER):([0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?)\x00/)?.[1] || '';
}

function menuPayload(artifact) {
  const tail = String.fromCharCode(...artifact.subarray(-32));
  return /^(?:PLBLD|PMXBLD):[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?\x00+$/.test(tail)
    ? artifact.subarray(0, -32) : artifact;
}

// Older Menu builds used the ParaLab web release number for their display.
// Keep those bytes when the rebuilt program differs only in version strings.
function preserveMenuVersion(rom, rebuilt, off, size = 0x10000) {
  const oldVersion = menuVersion(rom, off, size), newVersion = menuVersion(rebuilt, off, size);
  if (!oldVersion || oldVersion === newVersion || oldVersion.length !== newVersion.length) return;
  const before = rom.subarray(off, off + size), after = rebuilt.subarray(off, off + size);
  if (before.length !== after.length) return;
  const oldTag = new TextEncoder().encode(oldVersion + '\0'), newTag = new TextEncoder().encode(newVersion + '\0');
  for (let i = 0; i < after.length; i++) {
    if (after[i] === newTag[0] && after[i + newTag.length - 1] === 0 &&
        newTag.every((byte, j) => after[i + j] === byte && before[i + j] === oldTag[j])) {
      i += newTag.length - 1;
    } else if (after[i] !== before[i]) return;
  }
  rebuilt.set(before, off);
  return true;
}

/** More programs of the menu (version 5): { name0, apps: [{ src, name }] } (empty without). */
function feldApps(rom, tpl) {
  const f = feldFind(rom, tpl), r = { name0: '', apps: [] };
  if (!f || f.version < 5) return r;
  const c = f.off + 0x140, str = (o) => { let t = ''; for (let k = 0; k < 12 && rom[o + k]; k++) t += String.fromCharCode(rom[o + k]); return t; };
  r.name0 = str(c + 380);
  const n = Math.min(u32(rom, c + 392), f.version >= 8 ? 12 : 6);
  for (let i = 0; i < n; i++) { const o = i < 6 ? c + 396 + 16 * i : c + 504 + 16 * (i - 6); r.apps.push({ src: u32(rom, o), name: str(o + 4) }); }
  // 1.6.9 test13 (version 9): main program of the start device out of the list, start when switched on
  if (f.version >= 9) { r.v9 = true; r.mainSrc = u32(rom, c + 600); r.auto = (u32(rom, c + 604) & 1) === 1; r.noClock = (u32(rom, c + 604) & 2) === 2; }   // 1.7.3 test7: clean ROM, clock not asked at the start
  if (f.version >= 7) r.dl = u32(rom, c + 500);   // test20: the flash app of the start device (DOWNLOAD)
  return r;
}
/** Saved slots (raw bytes) of a ROM with the menu, for moving them over. */
/*
 * Saved fields and the shared pool (1.2.12). The header page of field i sits at the start
 * of its slot. Older menus put the packed data right after it; from 1.2.12 the header says
 * "POOL" (word 5) and lists the pool pages (word 6 = count, u16 list at 2032). The pool is
 * every slot page except the header pages, numbered slot by slot.
 */
const POOL_MAGIC = 0x4C4F4F50, DPG_OFF = 2032, DPG_MAX = 1024;
const SLOT_TIME_MAGIC = 0x43544D50, SLOT_TIME_OFF = 4080;
function poolPages(f) { return f.slotSize / 0x1000 - 1; }
function poolExtraValid(f) {
  const a=f.poolExtraOff||0, n=f.poolExtraPages||0;
  return Number.isInteger(a) && Number.isInteger(n) && a>=0xF00000 && a<0xFF0000 && a%0x1000===0 && n>0 && n<=Math.floor((0xFF0000-a)/0x1000);
}
function poolCount(f) {
  return f.nslots * poolPages(f) + (poolExtraValid(f) ? f.poolExtraPages : 0) +
    (f.poolGaps || []).reduce((count, [a, b]) => count + (b - a) / 0x1000, 0);
}
function poolAddr(f, k) {
  const n = poolPages(f), base = f.nslots * n;
  if (k < base) return slotAddr(f, Math.floor(k / n)) + (k % n + 1) * 0x1000;
  let offset = (k - base) * 0x1000;
  if (poolExtraValid(f)) {
    if (offset < f.poolExtraPages * 0x1000) return f.poolExtraOff + offset;
    offset -= f.poolExtraPages * 0x1000;
  }
  for (const [a, b] of f.poolGaps || []) {
    if (offset < b - a) return a + offset;
    offset -= b - a;
  }
}
function slotRanges(f) {
  const ranges=Array.from({length:f.nslots},(_,i)=>[slotAddr(f,i),slotAddr(f,i)+f.slotSize]);
  if(f.flags & F_NEON_SAVES) ranges.push([f.slotOff-0x2000,f.slotOff]);
  if(poolExtraValid(f)) ranges.push([f.poolExtraOff,f.poolExtraOff+f.poolExtraPages*0x1000]);
  ranges.push(...(f.poolGaps || []));
  return ranges;
}
function neonActive(rom, f) {
  const at = f.slotOff - 0x1000, slot = u32(rom, at + 8);
  return u32(rom, at) === NEON_ACTIVE_MAGIC && u32(rom, at + 4) === (~NEON_ACTIVE_MAGIC >>> 0)
    && slot < f.nslots && u32(rom, at + 12) === (~slot >>> 0) ? slot : -1;
}
function neonSwitchPending(rom, f, base = 0) {
  const magic = SWITCH_JOURNAL_MAGIC, address = f.slotOff - 0x2000, at = address - base, slot = u32(rom, at + 16);
  return u32(rom, at) === magic && u32(rom, at + 4) === (~magic >>> 0) &&
    u32(rom, at + 8) === address && u32(rom, at + 12) === (~address >>> 0) &&
    slot < f.nslots && u32(rom, at + 20) === (~slot >>> 0);
}
/** Read slot i with read(addr, len) (sync, or async with slotReadAsync). { head, field, bytes, stream } or null. */
function slotParse(f, i, head) {
  if (u32(head, 0) !== SLOT_MAGIC) return null;
  const field = u32(head, 4), bytes = u32(head, 12);
  if (field < 1 || field > 6 || u32(head, 8) > 500) return null;
  const pool = u32(head, 20) === POOL_MAGIC, nd = pool ? u32(head, 24) : 0, np = poolCount(f), list = [];
  if (pool) {
    if (nd > DPG_MAX || bytes > nd * 0x1000) return null;
    for (let k = 0; k < nd; k++) { const x = head[DPG_OFF + 2 * k] | (head[DPG_OFF + 2 * k + 1] << 8); if (x >= np) return null; list.push(poolAddr(f, x)); }
  } else if (bytes > f.slotSize - 0x1000) return null;
  return { head, field, bytes, pool, list, b: slotAddr(f, i) };
}
function slotFill(p, chunk, k) { p.stream.set(chunk.subarray(0, Math.min(chunk.length, p.bytes - k * 0x1000)), k * 0x1000); }
function slotRead(rom, f, i) {
  const p = slotParse(f, i, rom.subarray(slotAddr(f, i), slotAddr(f, i) + 0x1000));
  if (!p) return null;
  p.stream = new Uint8Array(p.bytes);
  if (p.pool) p.list.forEach((a, k) => slotFill(p, rom.subarray(a, a + 0x1000), k));
  else p.stream.set(rom.subarray(p.b + 0x1000, p.b + 0x1000 + p.bytes));
  return p;
}
async function slotReadAsync(read, f, i, progress) {
  const head = new Uint8Array(await read(slotAddr(f, i), 0x1000));
  const p = slotParse(f, i, head);
  if (!p) {
    if (head.length !== 0x1000 || u32(head, 0) === SLOT_MAGIC) throw new Error('stored save header damaged');
    return null;
  }
  p.stream = new Uint8Array(p.bytes);
  const total = p.pool ? p.list.length * 0x1000 : (p.bytes + 0xFFF) & ~0xFFF;
  progress?.(0, total);
  if (p.pool) {
    for (let k = 0; k < p.list.length; k++) {
      slotFill(p, await read(p.list[k], 0x1000), k);
      progress?.((k + 1) * 0x1000, total);
    }
  } else {
    p.stream.set((await read(p.b + 0x1000, total, progress)).subarray(0, p.bytes));
  }
  return p;
}
function packedSlotPage(save, index) {
  const start = index * 0x1000, data = new Uint8Array(0x1000).fill(0xFF);
  data.set(save.stream.subarray(start, Math.min(save.bytes, start + 0x1000)));
  return data;
}
function poolRequirements(saved, nslots) {
  const core = root.ParaLabCore || (typeof require !== 'undefined' && require('./core.js'));
  const pages = new Map(), requirements = [];
  let count = 0;
  for (const save of saved || []) {
    if (save.index < 0 || save.index >= nslots) continue;
    for (let i = 0; i * 0x1000 < save.bytes; i++) {
      const data = packedSlotPage(save, i), hash = core.crc32(data);
      const sameHash = pages.get(hash);
      if (sameHash?.some(other => data.every((value, k) => value === other[k]))) continue;
      if (sameHash) sameHash.push(data);
      else pages.set(hash, [data]);
      count++;
    }
    requirements.push({ index: save.index, count });
  }
  return requirements;
}
function storedSlotError(profile, neon, index, cause, capacity) {
  const error = new Error(neon ? 'stored save ' + (index + 1) + ' does not fit here' :
    'the stored save of ' + cap(profile.names[index]) + ' does not fit here', { cause });
  error.code = capacity ? 'slotPoolFull' : cause?.code;
  error.p = { f: index + 1, ...capacity };
  return error;
}
/**
 * Write a saved field into slot i of image out (pool format). used: Set of pool pages taken
 * by fields already placed. Returns the written addresses; throws if the pool is full.
 */
function slotPlace(out, f, i, s, used) {
  const n = poolCount(f), nd = Math.ceil(s.bytes / 0x1000), pages = [], own = i * poolPages(f);
  if (nd > DPG_MAX) throw new Error('the stored saves do not fit into the room for the fields');
  // Plan before writing. Only identical complete pages may share an allocation;
  // used pages are immutable, including pages referenced by another save.
  const pending = new Map(), added = new Set();
  for (let k = 0; k < nd; k++) {
    const pg = packedSlotPage(s, k);
    let found = -1;
    for (const x of [...used, ...added]) {
      const data = pending.get(x) || out.subarray(poolAddr(f, x), poolAddr(f, x) + 0x1000);
      let same = true; for (let q = 0; q < 0x1000; q++) if (data[q] !== pg[q]) { same = false; break; }
      if (same) { found = x; break; }
    }
    if (found < 0) {
      for (let r = 0; r < n; r++) { const x = (own + r) % n; if (!used.has(x) && !added.has(x)) { found = x; break; } }
      if (found < 0) {
        const error = new Error('the stored saves do not fit into the room for the fields');
        error.code = 'slotPoolFull';
        throw error;
      }
      added.add(found); pending.set(found, pg);
    }
    pages.push(found);
  }
  const h = new Uint8Array(0x1000).fill(0xFF);
  h.set(s.head.subarray(0, DPG_OFF));
  // Imported UART saves carry clock origins outside the pool-page table.
  h.set(s.head.subarray(SLOT_TIME_OFF, 0x1000), SLOT_TIME_OFF);
  w32(h, 4, i + 1); w32(h, 20, POOL_MAGIC); w32(h, 24, nd); w32(h, 28, 0);
  pages.forEach((x, k) => { h[DPG_OFF + 2 * k] = x & 255; h[DPG_OFF + 2 * k + 1] = x >> 8; });
  const b = slotAddr(f, i), written = [b];
  for (const [x, pg] of pending) { const a = poolAddr(f, x); out.set(pg, a); used.add(x); written.push(a); }
  out.set(h, b);
  return written;
}

// ---------------------------------------------------------------- one stored save as pages (1.6.8)
/* The menu packs every page with LZSS: flag byte for 8 entries (bit = reference), reference = 2 bytes
 * ((distance-1)<<4 | (length-3)), length field 15: one more byte added to 18 (up to 273). Same as device/menu/main.c. */
function lzUnpack(inp, n) {
  const out = new Uint8Array(0x1000); let i = 0, o = 0;
  while (o < 0x1000) {
    if (i >= n) throw new Error('stored save damaged');
    const f = inp[i++];
    for (let b = 0; b < 8 && o < 0x1000; b++) {
      if (f & (1 << b)) {
        if (i + 2 > n) throw new Error('stored save damaged');
        const v = inp[i] | (inp[i + 1] << 8); i += 2;
        const off = (v >> 4) + 1; let len = (v & 15) + 3;
        if ((v & 15) === 15) { if (i >= n) throw new Error('stored save damaged'); len += inp[i++]; }
        if (off > o || o + len > 0x1000) throw new Error('stored save damaged');
        for (let k = 0; k < len; k++, o++) out[o] = out[o - off];
      } else { if (i >= n) throw new Error('stored save damaged'); out[o++] = inp[i++]; }
    }
  }
  if (i !== n) throw new Error('stored save damaged');
  return out;
}
function lzPack(p) {
  const out = [], head = new Int32Array(4096).fill(-1), prev = new Int32Array(4096).fill(-1);
  const h = (i) => ((p[i] * 1089 + p[i + 1] * 33 + p[i + 2]) & 4095);
  let i = 0, fpos = 0, bit = 8;
  while (i < 0x1000) {
    if (bit === 8) { fpos = out.length; out.push(0); bit = 0; }
    let best = 0, boff = 0;
    if (i + 3 <= 0x1000) {
      let j = head[h(i)], tries = 0;
      while (j >= 0 && tries < 48) {
        let l = 0; while (l < 273 && i + l < 0x1000 && p[j + l] === p[i + l]) l++;
        if (l > best) { best = l; boff = i - j; if (l === 273) break; }
        j = prev[j]; tries++;
      }
    }
    const step = best >= 3 ? best : 1;
    if (best >= 3) {
      const ln = best - 3; out[fpos] |= 1 << bit;
      if (ln < 15) { const v = ((boff - 1) << 4) | ln; out.push(v & 255, v >> 8); }
      else { const v = ((boff - 1) << 4) | 15; out.push(v & 255, v >> 8, ln - 15); }
    } else out.push(p[i]);
    bit++;
    for (let k = 0; k < step; k++, i++) if (i + 3 <= 0x1000) { const x = h(i); prev[i] = head[x]; head[x] = i; }
  }
  return Uint8Array.from(out);
}
/** Pages of a stored save (from slotRead/slotReadAsync): Map address -> 4 KB. */
function slotClock(p, h) {
  if (u32(h, SLOT_TIME_OFF) !== SLOT_TIME_MAGIC) return p;
  const from = u32(h, SLOT_TIME_OFF + 4), to = u32(h, SLOT_TIME_OFF + 8);
  if (u32(h, SLOT_TIME_OFF + 12) !== ((SLOT_TIME_MAGIC ^ from ^ to) >>> 0)) throw new Error('stored save clock damaged');
  const crc = () => {
    let c = 0;
    for (let i = 4; i < p.length; i++) { c ^= p[i]; for (let b = 0; b < 8; b++) c = c & 1 ? (c >>> 1) ^ 0xA001 : c >>> 1; }
    return c;
  };
  const c = crc(), days = u32(p, 12), sec = u32(p, 16), base = days * 86400 + sec + from - to;
  if (u16(p, 0) !== c || u16(p, 2) !== (~c & 0xFFFF) || days > 40000 || sec >= 86400 || base < 0 || base > 0xFFFFFFFF) throw new Error('stored save clock damaged');
  w32(p, 12, Math.floor(base / 86400)); w32(p, 16, base % 86400);
  const next = crc(); w16(p, 0, next); w16(p, 2, ~next);
  return p;
}
function slotPages(s, resolveClock = true) {
  const np = u32(s.head, 8), pages = new Map(); let pos = 0, sum = 0;
  for (let k = 0; k < s.bytes; k++) sum = (sum + s.stream[k]) >>> 0;
  if (np > 500 || sum !== u32(s.head, 16)) throw new Error('stored save damaged');
  for (let k = 0; k < np; k++) {
    const pg = u16(s.head, 32 + 4 * k), n = u16(s.head, 34 + 4 * k);
    if (!n || pos + n > s.bytes || (k && pg <= u16(s.head, 28 + 4 * k))) throw new Error('stored save damaged');
    const addr = pg * 0x1000, p = lzUnpack(s.stream.subarray(pos, pos + n), n);
    pages.set(addr, resolveClock && (addr === 0xEFE000 || addr === 0xEFF000) ? slotClock(p, s.head) : p); pos += n;
  }
  if (pos !== s.bytes) throw new Error('stored save damaged');
  return pages;
}
function slotExportPages(pages, head) {
  const result = new Map(pages);
  if (u32(head, SLOT_TIME_OFF) !== SLOT_TIME_MAGIC) return result;
  for (const address of [0xEFE000, 0xEFF000]) {
    const data = pages.get(address);
    if (data && !data.every(byte => byte === 255)) result.set(address, slotClock(Uint8Array.from(data), head));
  }
  return result;
}
/** A save (Map address -> 4 KB, only pages from..to that are not empty) packed like the menu does, for slotPlace. */
function slotBuild(pages, i, from, to, sourceHead, extra = []) {
  const head = new Uint8Array(0x1000).fill(0xFF), parts = []; let np = 0, bytes = 0, sum = 0;
  if (sourceHead) head.set(sourceHead.subarray(SLOT_TIME_OFF), SLOT_TIME_OFF);
  for (const a of [...pages.keys()].sort((x, y) => x - y)) {
    const d = pages.get(a);
    if (((a < from || a >= to) && !extra.some(([start, end]) => a >= start && a < end)) || d.length !== 0x1000 || d.every((v) => v === 0xFF)) continue;
    if (np >= 500) throw new Error('save too big for a slot');
    const c = lzPack(d); parts.push(c);
    w16(head, 32 + 4 * np, a >>> 12); w16(head, 34 + 4 * np, c.length); np++;
    bytes += c.length; for (const v of c) sum = (sum + v) >>> 0;
  }
  const stream = new Uint8Array(bytes); let o = 0; for (const c of parts) { stream.set(c, o); o += c.length; }
  w32(head, 0, SLOT_MAGIC); w32(head, 4, i + 1); w32(head, 8, np); w32(head, 12, bytes); w32(head, 16, sum);
  return { head, field: i + 1, bytes, stream };
}
/** Pool pages used by the stored saves (heads: slot index -> header page or null), except slot skip. */
function poolUsed(f, heads, skip) {
  const used = new Set();
  heads.forEach((h, j) => {
    if (j === skip || !h) return;
    const p = slotParse(f, j, h);
    if (!p) {
      if (h.length !== 0x1000 || u32(h, 0) === SLOT_MAGIC) throw new Error('stored save header damaged');
      return;
    }
    if (p.pool) for (let k = 0; k < u32(h, 24); k++) used.add(h[DPG_OFF + 2 * k] | (h[DPG_OFF + 2 * k + 1] << 8));
    else for (let k = 0; k < Math.ceil(p.bytes / 0x1000); k++) used.add(j * poolPages(f) + k);
  });
  return used;
}
/** Field number a settings block (4 KB) stands for, -1 unknown. */
function fieldOfSettings(rom, p) {
  const e = edition(rom); if (!e || !p) return -1;
  const P = profileOf(rom, e.profile);
  let f = p[P.fieldByte];
  if (P.six && f < 4) f = P.sixMap[(p[P.six] === 1 ? 4 : 0) + f];
  return f < P.names.length ? f : -1;
}
/**
 * The save slots of the menu for the Studio (1.6.8): { f, saves (numbered saves or one per field), live (slot of the
 * save now in use, it is not stored in a slot), list: [{ i, used }] } or null without slots.
 */
function saveSlots(rom, tpl) {
  const f = feldFind(rom, tpl);
  if (!f || !(f.flags & F_FIELDS) || f.nslots < 1) return null;
  const saves = f.version >= 6 && (f.flags & F_SAVES) !== 0 && f.nslots >= 2, list = [];
  for (let i = 0; i < f.nslots; i++) list.push({ i, used: !!slotParse(f, i, rom.subarray(slotAddr(f, i), slotAddr(f, i) + 0x1000)) });
  let live = -1;
  if (f.flags & F_NEON_SAVES) live = neonActive(rom, f);
  else if (saves) {
    const v = rom[0xEFE000 + 0xF06];
    if (v >= 1 && v <= f.nslots) live = v - 1; else { const fr = list.find((x) => !x.used); live = fr ? fr.i : 0; }
  } else live = fieldOfSettings(rom, rom.subarray(0xEFE000, 0xEFF000));
  return { f, saves, live, list };
}
function feldSlots(rom, tpl) {
  const f = feldFind(rom, tpl);
  if (!f || !(f.flags & F_FIELDS)) return [];
  const out = [];
  if (f.flags & F_NEON_SAVES) {
    out.neonActive = neonActive(rom, f);
    if (out.neonActive < 0 || neonSwitchPending(rom, f)) throw new Error('finish Neon save recovery on the device before rebuilding the menu');
  }
  for (let i = 0; i < f.nslots; i++) {
    if (i === out.neonActive) continue;
    const s = slotRead(rom, f, i);
    if (!s) continue;
    // Slot ID: from menu version 3 the field number + 1, before that (v0.9.4/v0.9.5) the edition ID
    out.push(Object.assign(s, { index: f.version >= 3 ? s.field - 1 : i }));
  }
  return out;
}

// ---------------------------------------------------------------- catalog
/*
 * Items from the user's own image, as in the TamaParadise app (Bilder.kt):
 * picture table found by its shape, item table (46-byte records), English
 * text table found by its marker words. Name = text number in the record plus one.
 */
const SATZ = 46, CH_A = 318;
const SONDER = { 305: ' ', 317: ' ', 375: '&', 376: "'", 381: '.', 370: '!', 388: '?', 382: '/' };
for (let i = 0; i < 10; i++) SONDER[306 + i] = String(i);   // 1.6.8: digits (names changed in the Studio)
const WORTE = ['FOOD', 'SNACKS', 'OUTSIDE TOY', 'LAB LOG', 'MILK'];
/*
 * The image table of the ROM. Only searched inside the asset archive (from 0x111000 to
 * its end): programs built in by the Studio (DOOM, TamaEmu) contain tables that look
 * alike, and DOOM sits before the archive's image table.
 */
function bildTabelle(d) {
  const end = Math.min(d.length, assetEnd(d));
  for (let o = 0x111000; o + 4 < end; o += 4) {
    const e0 = u32(d, o);
    if (e0 < 0x1000 || e0 > 0x8000 || e0 % 4) continue;
    let prev = e0, ok = true;
    for (let i = 1; i < 60; i++) { const w = u32(d, o + 4 * i); if (w <= prev || w > 0x1000000) { ok = false; break; } prev = w; }
    if (!ok) continue;
    const k = o + e0;
    if (k + 24 >= d.length) continue;
    const g = u32(d, k), p = u32(d, k + 20);
    if (p > 24 && p < g && g >= 1 && g <= 0x20000 && p % 8 === 0 && d[k + 8] > 0 && d[k + 9] > 0) return o;
  }
  return -1;
}
function itemTabelle(d, nb) {
  let best = -1, bn = 0;
  for (let o = 0; o + SATZ < d.length; o += 2) {
    const k0 = u16(d, o);
    if (k0 < 5001 || k0 > 9999) continue;
    const seen = new Set(); let n = 0;
    while (n < 400 && o + n * SATZ + 5 < d.length) {
      const k = u16(d, o + n * SATZ), b = u16(d, o + n * SATZ + 4);
      if (k < 5001 || k > 9999 || b >= nb || seen.has(k)) break;
      seen.add(k); n++;
    }
    if (n > bn) { bn = n; best = o; }
    if (n > 8) o += n * SATZ - 2;
  }
  return [best, bn];
}
function zeichenkette(d, t, n) {
  const ab = u16(d, t + 2 * n);
  if (ab <= 0 || ab > 0x8000) return '';
  let o = t + 2 * ab, s = '';
  while (s.length < 40) {
    const c = u16(d, o);
    if (c === 0) break;
    if (c >= CH_A && c < CH_A + 26) s += String.fromCharCode(65 + c - CH_A);
    else if (SONDER[c] !== undefined) s += SONDER[c];
    else return '';
    o += 2;
  }
  return s.trim();
}
function wort3(d, t, n) {
  const ab = u16(d, t + 2 * n);
  if (ab <= 0 || ab > 0x8000) return false;
  for (let k = 0; k < 3; k++) { const c = u16(d, t + 2 * ab + 2 * k); if (c < CH_A || c >= CH_A + 26) return false; }
  return true;
}
function textTabelle(d) {
  let best = -1, bp = 0;
  for (let o = 0; o < d.length - 8; o += 2) {
    const n = u16(d, o);
    if (n < 100 || n > 4000 || !(u16(d, o + 2) > n && u16(d, o + 4) > u16(d, o + 2) && u16(d, o + 6) > u16(d, o + 4)) || !wort3(d, o, 1)) continue;
    let prev = n, ok = true;
    for (let i = 1; i < Math.min(n, 200); i++) { const w = u16(d, o + 2 * i); if (w < prev || w > 0x8000) { ok = false; break; } prev = w; }
    if (!ok) continue;
    let p = 0; for (let k = 1; k < 120; k++) if (WORTE.includes(zeichenkette(d, o, k))) p++;
    if (p > bp) { bp = p; best = o; }
  }
  return bp >= 2 ? best : -1;
}
/*
 * Byte sum of an item picture entry, as the menu computes it after copying the entry
 * to RAM (header, sub-image table, palette, pixel data of all sub-images). 0 = unknown.
 */
function picSum(d, P, pic) { const i = picInfo(d, P, pic); return i ? i.sum : 0; }
/* Where the picture entry lies in flash, its length, byte sum and first word (or null). */
function picInfo(d, P, pic) {
  const n = u32(d, P) / 4; if (pic >= n) return null;
  const e = P + u32(d, P + 4 * pic); if (e & 3) return null;
  const flags = d[e + 4], bpp = d[e + 5], sw = d[e + 8], sh = d[e + 9];
  if (bpp > 3 || !sw || !sh) return null;
  const iw = d[e + 12] || 1, ih = d[e + 13] || 1, cnt = iw * ih, bits = 1 << bpp, mask = (1 << bits) - 1;
  const need = (sw * sh * bits + 7) >> 3, po = u16(d, e + 18), px = u16(d, e + 20);
  let end = px + 8 * cnt;
  for (let c = 0; c < cnt; c++) {
    let x;
    if (flags & 0x60) { const w = u32(d, e + px + 8 * c), off = w & 0x7FFFFFFF, ln = u32(d, e + px + 8 * c + 4); x = px + off + ((w & 0x80000000) ? need : ln); }
    else x = px + (c + 1) * need;
    if (x > end) end = x;
  }
  end = Math.max(end, po + 2 * (mask + 1));
  if (end > 12288 || e + end > d.length) return null;
  let sum = 0; for (let i = 0; i < end; i++) sum += d[e + i];
  return { addr: e, len: end, sum: (sum & 0xFFFF) || 1, head: u32(d, e) };
}
const NEON_ITEM_LIMITS = [0, 10, 10, 10, 10, 5, 5, 5, 1];
function neonBagLayout(d) {
  const save = root.ParaLabSaves || (typeof require !== 'undefined' ? require('./saves.js') : null);
  return !!save?.neonSaveLayout(d) && u32(d, 0x8F61C) === 0xF88DB081
    && u32(d, 0x8F648) === 0x0780F8D0 && u32(d, 0x8F670) === 0x08C0F8D0
    && NEON_ITEM_LIMITS.every((limit, type) => d[0xA6738 + type] === limit);
}
/** The data pack stores halfword offsets. Its item table is entry 10. */
function packedItemTable(d, count) {
  const base = 0x111000;
  if (u32(d, base) !== 0x32435241 || u32(d, base + 12) !== 3) return [-1, 0];
  const pack = base + u32(d, base + 20), size = u32(d, base + 28);
  if (u32(d, base + 16) || pack < base + 64 || pack + size > assetEnd(d) || pack + size > d.length) return [-1, 0];
  const start = 2 * u32(d, pack + 40), end = 2 * u32(d, pack + 44);
  if (!count || start < 48 || end > size || end - start !== count * SATZ) return [-1, 0];
  return [pack + start, count];
}
/** Catalog: [{ id, fixed, pic, sum, name }] ascending, only groups 5 to 8. */
function itemCatalog(d) {
  const bt = bildTabelle(d);
  if (bt < 0) return [];
  const editionId = edition(d)?.id;
  const neon = editionId === 8;
  const imported = u32(d, 0x107FD0) === 0x31495A4E;
  const importedCount = [0, 305, 305, 305, 333, 400, 400, 400][editionId];
  const [it, n] = neon || imported ? packedItemTable(d, neon ? 406 : importedCount) : itemTabelle(d, u32(d, bt) / 4);
  if (it < 0 || n < 100) return [];
  const tt = textTabelle(d);
  const out = [];
  for (let i = 0; i < n; i++) {
    const o = it + i * SATZ, id = u16(d, o);
    if (id < (neon ? 5000 : 5001) || id > 8999) continue;
    const max = neon ? NEON_ITEM_LIMITS[d[o + 22]] : 0;
    if ((neon && !max) || (imported && !d[o + 22])) continue;
    const pic = u16(d, o + 4) || (imported ? u16(d, o + 6) : 0);
    const pi = (neon || imported) && !pic ? null : picInfo(d, bt, pic);
    out.push({ id, max, fixed: u16(d, o + 24) === 0xFFFF, pic, sum: pi ? pi.sum : 0, at: pi, text: u16(d, o + 2) + 1, name: tt >= 0 ? zeichenkette(d, tt, u16(d, o + 2) + 1) : '' });
  }
  out.sort((a, b) => a.id - b.id);
  out.pack = bt;
  return out;
}
/*
 * Characters for the TAMA menu (1.6.8): baby, kid, young and adult of the character table with their
 * English names. fixed 2, stage, field = index + 1 in the menu's field list (P.names), 0 = none.
 */
const FIELD_DEFAULT = new Set(['LAND', 'WATER', 'SKY', 'FOREST', 'TROPICAL', 'ICE', 'GLACIER']);
/** Text numbers of the field names (1.6.8): the three fields at 14..16, the further ones of six fields at 64..66 */
const FIELD_TEXT = [14, 15, 16, 64, 65, 66];
const TYPE_NAMES = { 1: 'LAND', 2: 'WATER', 3: 'SKY', 4: 'FOREST', 5: 'TROPICAL', 6: 'GLACIER' };
const TPRV_MAGIC = 0x56525054, TPRV_RECORD = 72;
function byteSum(b) { let s = 0; for (const v of b) s += v; return (s & 65535) || 1; }
/* References only: selected compressed cells/palettes stay in the ROM archive.
 * The renderer needs neither game RAM nor calls into firmware code. */
function characterPreviewData(d, C, ctx) {
  const entry = ctx.root.ents[1];
  // ARC may include up to three alignment bytes in clen. This is ordinary
  // uncompressed storage, including ROMs rebuilt by the Studio.
  if (entry.flags || (entry.clen !== entry.ulen && entry.clen !== ((entry.ulen + 3) & ~3))) return new Map();
  const pack = 0x111000 + ctx.root.ents[1].offset;
  const chars = C.characterSprites(ctx);
  if (!chars.length) return new Map();
  const poses = new Map(), groups = new Set(ctx.groups), layers = C.paraLayers(ctx.files[0]);
  if (!layers) return new Map();
  for (const f of layers.frames) {
    const b = f.find(l => groups.has(l.img)); if (!b) continue;
    const e = f.find(l => l.img === b.img + 1), m = f.find(l => l.img === b.img + 2); if (!e || !m) continue;
    const prev = poses.get(b.img), neutral = e.sub === 0 && m.sub === 0;
    if (prev && (prev.neutral || !neutral)) continue;
    poses.set(b.img, { neutral, bs: b.sub, es: e.sub, ms: m.sub, ex: e.x - b.x, ey: e.y - b.y, mx: m.x - b.x, my: m.y - b.y });
  }
  const palette = C.characterPaletteVariants(ctx.entries);
  const variants = palette ? {
    addr: pack + u32(ctx.files[1], palette.index * 4) + palette.offset, sum: byteSum(palette.bytes),
  } : null;
  const part = (i, sub) => {
    const e = ctx.entries[i]; if (!e) return null;
    const h = C.spriteHeader(e);
    if (h.bpp !== 2 || h.iw !== 1 || h.ih !== 1 || sub >= h.numSprites || h.sw > 64 || h.sh > 64) return null;
    const base = pack + u32(ctx.files[1], i * 4), raw = h.sw * h.sh / 2;
    let off = h.pixOffset + sub * raw, len = raw, flags = h.flags;
    if (flags & 0x60) {
      const v = u32(e, h.pixOffset + sub * 8);
      off = h.pixOffset + (v & 0x7FFFFFFF); len = v >>> 31 ? raw : u32(e, h.pixOffset + sub * 8 + 4);
      if (v >>> 31) flags &= ~0x60;
    }
    if (!len || len > 12288 || off + len > e.length || h.palOffset + 32 > e.length) return null;
    return { addr: base + off, len, raw, pal: base + h.palOffset, w: h.sw, h: h.sh,
      flags: (flags & 0xE4) | h.bpp, tr: h.transp, sum: byteSum(e.subarray(off, off + len)), palSum: byteSum(e.subarray(h.palOffset, h.palOffset + 32)) };
  };
  const out = new Map();
  function add(id, indices, subs, pose) {
    const parts = indices.map((index, i) => part(index, subs[i]));
    if (parts.every(Boolean) && [pose.ex, pose.ey, pose.mx, pose.my].every(n => Math.abs(n) <= 64)) {
      out.set(id, { parts, pose, variants });
    }
  }
  for (const c of chars) {
    const g = c.group, p = poses.get(g);
    if (p) add(c.id, [g, g + 1, g + 2], [p.bs, p.es, p.ms], p);
  }

  // Remapped Neon sprites may share slots with legacy characters. The
  // native neutral animation frame identifies each layer independently.
  if (ctx.editionId !== 8) {
    for (const c of C.charTable(ctx.files[0])) {
      if (c.id >= 9000 || c.field < 7 || c.field > 9 || c.stage < 3 || c.stage > 5) continue;
      const neutral = layers.frameAt(54 * c.animation + 1);
      if (!neutral) continue;
      const [b, e, m] = [0, 1, 15].map(type => neutral.find(layer => layer.type === type && layer.sub === 0));
      if (!b || !e || !m) continue;
      add(c.id, [b.img, e.img, m.img], [b.sub, e.sub, m.sub],
        { ex: e.x - b.x, ey: e.y - b.y, mx: m.x - b.x, my: m.y - b.y });
    }
  }
  return out;
}
function charCatalog(d, P, withPreview = false) {
  const C = typeof ParaLabCore !== 'undefined' ? ParaLabCore : (typeof require !== 'undefined' ? require('./core.js') : null);
  if (!C) return [];
  let ctx; try { ctx = C.openRom(d); } catch (e) { return []; }
  const tt = textTabelle(d), out = [], previews = withPreview ? characterPreviewData(d, C, ctx) : new Map();
  const nt = root.ParaLabNeonTransplant || (typeof require !== 'undefined'
    ? require('../device/rom-patches/experimental-neon/transplant.js') : null);
  const imported = nt?.installed(d);
  const gen3Book = P.name === 'gen3' && imported;
  for (const c of C.charTable(ctx.files[0])) {
    if (c.id < 1001 || c.id > 4999 || c.stage < 2 || c.stage > 5 || (c.stage !== 2 && !C.FIELD_NAMES[c.field])) continue;
    const nm = (tt >= 0 ? zeichenkette(d, tt, c.name) : '') || ('NO. ' + c.id);
    const fi = P.name === 'neon' || (imported && c.field >= 7) ? c.field - 1
      : gen3Book && c.field > 0 ? [0, 3, 4, 5, 2, 0, 1][c.field]
      : P.names.indexOf(TYPE_NAMES[c.field]);
    out.push({ id: c.id, fixed: 2, pic: 0, sum: (c.stage & 255) | ((fi + 1) << 8), at: null, name: nm.replace(/\s+/g, ' '), preview: previews.get(c.id) });
  }
  return out;
}
/** Characters the TAMA menu offers (for the Studio's save editor too): [{ id, stage, field, name }] */
function characters(d) {
  const e = edition(d); if (!e) return [];
  const P = profileOf(d, e.profile);
  return charCatalog(d, P).map((c) => ({ id: c.id, stage: c.sum & 255, field: (c.sum >> 8) - 1, name: c.name }));
}
function saveEditorRoster(rom, editionId, menu, names, assets = rom) {
  const id = editionId, neon = id === 8, six = id >= 5 && id <= 7;
  const sky = !!(menu?.flags & F_BOOK_SKY);
  const book6 = !!(menu?.flags & F_BOOK6);
  const version = book6 ? u32(rom, menu.stubOff + 0x304) : 0;
  const imported = version === 3 ? 6 : version >= 4 ? 3 : 0;
  const groups = assets && !neon ? characters(assets) : [];
  const fields = neon ? 3 : imported ? imported + 3 : sky ? book6 ? 7 : 4 : book6 ? names.length : 3;
  const results = [];
  for (let field = 0; field < fields; field++) {
    const extraSky = sky && field === (book6 ? 6 : 3);
    const extraNeon = imported && field >= imported && field < imported + 3;
    const max = neon ? field === 0 ? 22 : 21 : extraNeon ? field === imported + 1 ? 38 : 24 : 22;
    const group = groups.filter(entry => entry.stage >= 3 && entry.field === (extraSky ? 3 : extraNeon ? 6 + field - imported : field));
    const neonPointer = neon && assets ? u32(assets, 0xB0A28 + 8 * field) - 0x10000000 + XIP_DEC : 0;
    const nativeNeon = neonPointer > 0 && neonPointer + 2 * max <= assets.length && u32(assets, 0xB0A2C + 8 * field) === max;
    if (!neon && assets && group.length !== max) continue;
    if (id <= 3 && !assets) continue;
    const from = neon ? 0x94 + 4 * field : extraSky ? 0xF80 : extraNeon ? 0xF98 + 8 * (field - imported) :
      id <= 3 ? 0x88 : field < 3 ? (six ? 0x94 : 0x88) + 4 * field : 0xF80 + 4 * (field - 3);
    const title = extraSky ? 'Sky' : extraNeon ? NEON_FIELD_NAMES[field - imported] : names[field];
    for (let index = 0; index < max; index++) {
      const character = group[index]?.id ?? (nativeNeon ? u16(assets, neonPointer + index * 2) : null);
      const bit = from * 8 + (id <= 3 ? character % 1000 : index);
      results.push({ bit, viewed: bit + 8 * (extraNeon ? 24 : !neon && field >= 3 ? 12 : 16),
        id: character, index, field, title, extension: !neon && field >= 3 });
    }
  }
  return results;
}
/*
 * Catalog: 8 byte header, 28 bytes per entry, then "PEXT" and 12 bytes per entry:
 * flash address of the picture entry, its length, byte sum, first word. The menu
 * reads the picture straight from there (no lookup in the ROM's image table).
 * On Neon, the upper nibble of the picture word holds the native item limit.
 */
const EXT_MAGIC = 0x54584550;
function catalogBlob(cat, residents) {
  const x = 8 + 28 * cat.length;
  const previews = cat.filter(c => c.preview), end = x + 4 + 12 * cat.length;
  const previewEnd = end + (previews.length ? 24 + TPRV_RECORD * previews.length : 0);
  const b = new Uint8Array(previewEnd + (residents?.length || 0));
  if (residents) b.set(residents, previewEnd);
  w32(b, x, EXT_MAGIC);
  cat.forEach((c, i) => { const o = x + 4 + 12 * i; if (c.at) { w32(b, o, c.at.addr); w16(b, o + 4, c.at.len); w16(b, o + 6, c.at.sum); w32(b, o + 8, c.at.head); } });
  w32(b, 0, CAT_MAGIC); w32(b, 4, cat.length);
  cat.forEach((c, i) => {
    const o = 8 + 28 * i, nm = c.name.slice(0, 20);
    w16(b, o, c.id); b[o + 2] = c.fixed === 2 ? 2 : c.fixed ? 1 : 0; b[o + 3] = nm.length; w16(b, o + 4, c.pic | ((c.max || 0) << 12)); w16(b, o + 6, c.sum || 0);
    for (let k = 0; k < nm.length; k++) b[o + 8 + k] = nm.charCodeAt(k);
  });
  if (previews.length) {
    w32(b, end, TPRV_MAGIC); w32(b, end + 4, 1); w32(b, end + 8, TPRV_RECORD); w32(b, end + 12, previews.length);
    const variants = previews[0].preview.variants;
    w32(b, end + 16, variants ? variants.addr : 0); w32(b, end + 20, variants ? variants.sum : 0);
    previews.forEach((c, i) => {
      const o = end + 24 + TPRV_RECORD * i, p = c.preview;
      w16(b, o, c.id);
      p.parts.forEach((v, j) => {
        const q = o + 4 + 20 * j;
        w32(b, q, v.addr); w16(b, q + 4, v.len); w16(b, q + 6, v.raw); w32(b, q + 8, v.pal);
        b[q + 12] = v.w; b[q + 13] = v.h; b[q + 14] = v.flags; b[q + 15] = v.tr;
        w16(b, q + 16, v.sum); w16(b, q + 18, v.palSum);
      });
      [p.pose.ex, p.pose.ey, p.pose.mx, p.pose.my].forEach((v, j) => w16(b, o + 64 + j * 2, v & 65535));
    });
  }
  return b;
}

// ---------------------------------------------------------------- install and remove
function doomCodeEnd(rom) {
  let e = DOOM_SAVE;
  while (e > DOOM_CODE && rom[e - 1] === 0xFF) e--;
  return page(e);
}
function assetEnd(rom) { return 0x111000 + 16 + u32(rom, 0x111000 + 8); }

// During the vanilla active-Tama rebuild, retain the settings' eyes, breeding
// generation and color for Paramix's pending marker (0xFF000000 in record zero's length).
// The original native generator and its subsequent flag clearing stay in place.
const APPEARANCE_REBUILD = [
  ['gen1', 0x41E84, '41f69c30c1f60000b0f805000009c007e8b1ffe740f6a031c1f60001b1f80401a1f806010120a1f80e0191f8190140f01f0081f81901', '41f69c31', 'de02', 'f861'],
  ['jade', 0x43E8C, '41f69c30c1f60000b0f805000009c007e8b1ffe740f6a031c1f60001b1f80801a1f80a010120a1f8120191f81d0140f01f0081f81d01', '41f69c31', 'de02', 'f461'],
  ['gen3', 0x48A50, '41f6e430c1f60000b0f805000009c007e8b1ffe740f6e831c1f60001b1f81401a1f816010120a1f81e0191f8290140f01f0081f82901', '41f6e431', 'dc02', 'e861'],
  ['neon', 0x4902C, '41f29020c1f60000b0f805000009c007e8b1ffe740f29421c1f60001b1f81401a1f816010120a1f81e0191f8290140f01f0081f82901', '41f29021', 'e402', 'e861'],
].map(([family, off, stock, flag, record, delta]) => {
  const bytes = (hex) => Uint8Array.from(hex.match(/../g), (b) => parseInt(b, 16));
  // Test the original rebuild flag, then the pending marker. On an ordinary
  // rebuild, copy body to eyes, set breeding generation to 1 and use the default color.
  const patched = bytes(flag + 'c1f600014879c0061fd54ef20c12c6f2' + record +
    '1268b2f17f4f0bd0a1f6' + delta + '0888488001204881487d40f01f00487500bf00bf');
  return { family, off, stock: bytes(stock), patched };
});
function appearancePatchPage(edition) {
  const profile = APPEARANCE_REBUILD.find(entry => entry.family === familyOf(edition));
  return profile ? profile.off & ~0xFFF : null;
}
function appearancePatchStatus(edition, rom, start = 0) {
  const profile = APPEARANCE_REBUILD.find(entry => entry.family === familyOf(edition));
  if (!profile) return null;
  const at = profile.off - start;
  if (profile.patched.every((byte, i) => rom[at + i] === byte)) return 'patched';
  if (profile.stock.every((byte, i) => rom[at + i] === byte)) return 'stock';
  return null;
}
function installAppearancePatch(rom) {
  const id = feldId(rom), status = appearancePatchStatus(id, rom);
  if (status === 'patched') return rom;
  if (status !== 'stock' || (id === 8 && !neonAppearance(rom))) throw new Error('Invalid Appearance');
  const out = new Uint8Array(rom);
  appearanceRebuild(out, true);
  return out;
}
function neonAppearance(rom) {
  const table = 0xAE954;
  if (feldId(rom) !== 8 || u32(rom, table) !== 0x60E4E000 ||
      u32(rom, table + 4) !== 0x60D8F000 || u32(rom, table + 8) !== 0x60E52000) return null;
  const { off, stock, patched } = APPEARANCE_REBUILD[3];
  if (stock.every((byte, i) => rom[off + i] === byte)) return 'stock';
  if (patched.every((byte, i) => rom[off + i] === byte)) return 'patched';
  return null;
}
function appearanceRebuild(rom, install) {
  for (const { off, stock, patched } of APPEARANCE_REBUILD) {
    if (off === 0x4902C && !neonAppearance(rom)) continue;
    const before = install ? stock : patched;
    if (!before.every((byte, i) => rom[off + i] === byte)) continue;
    rom.set(install ? patched : stock, off);
    return;
  }
}

/** Remove the menu (program, catalog, slots, stub). Call feldSlots() first if the saves should be kept. */
function feldStrip(rom, emb, E) {
  const S = root.ParaLabSettings || (typeof require !== 'undefined' ? require('./settings.js') : null);
  const H = root.ParaLabHomeMenu || (typeof require !== 'undefined' ? require('./home_menu.js') : null);
  const Six = root.ParaLabSix || (typeof require !== 'undefined' ? require('./six.js') : null);
  const withoutHome = H ? H.stripEntry(rom) : rom;
  const out = new Uint8Array(S ? S.stripEntry(withoutHome) : withoutHome);
  const f = feldFind(out, emb.stub);
  if (!f) return out;
  if (Six) Six.sixBookStrip(out, f.stubOff);
  if (!emb.preserveAppearance) appearanceRebuild(out, false);
  careStrip(out, f.stubOff);
  if (f.flags & F_KEEP_AWAKE) keepAwakePatch(out, f.stubOff, edition(out)?.profile.name, true);
  if ((f.flags & F_SINGLE_SLOT_TOYS) && !singleSlotToysPatch(out, f.stubOff, edition(out)?.profile.name, true))
    throw new Error('Single-slot outdoor toys patch does not match this ROM');
  if ((f.flags & F_NEON_TRAVEL) && !neonTravelPatch(out, f.stubOff, true))
    throw new Error('Neon Planets travel hook does not match this ROM');
  if ((f.flags & F_EGG_HUNT) && !eggHuntPatch(out, f.stubOff, edition(out)?.profile.name, true))
    throw new Error('Egg hunt patch does not match this ROM');
  if ((f.flags & F_POINTS_LOCK) && !pointsLockPatch(out, f.stubOff, edition(out)?.profile.name, true))
    throw new Error('Points lock patch does not match this ROM');
  const tab = E.sceneTable(out);
  launchRestore(out, f.stubOff);   // start device: scene handlers back, trampolines gone (before the menu area is erased)
  const prev = f.stubOff === STUB_OFF ? E.installedOrigs(out, tab) : [0, 1, 2, 3].map((k) => u32(out, f.stubOff + 0x94 + 4 * k));
  // Program and catalog
  const size = f.version >= 11 || (f.flags & F_APPS) ? u32(rom, f.off + 0x140 + 620) : 0;
  const validSize = size > 0 && size <= 0x10000 && size % 0x1000 === 0 && f.off + size <= 0x110000;
  if ((f.flags & F_APPS) && !validSize) throw new Error('invalid launcher program size');
  let end = f.off + (validSize ? size : f.version >= 2 ? 0x8000 : 0x4000);
  if (f.catOff > f.off && u32(rom, f.catOff) === CAT_MAGIC) {
    let ce = f.catOff + 8 + (f.version >= 3 ? 28 : 24) * f.catN;
    if (u32(rom, ce) === EXT_MAGIC) ce += 4 + 12 * f.catN;
    if (u32(rom, ce) === TPRV_MAGIC && u32(rom, ce + 4) === 1 && u32(rom, ce + 8) === TPRV_RECORD && u32(rom, ce + 12) <= 256) ce += 24 + TPRV_RECORD * u32(rom, ce + 12);
    if (u32(rom, ce) === 0x31435352 && u32(rom, ce + 8) === 0x104 && u32(rom, ce + 4) <= 256)
      ce += 16 + 0x104 * u32(rom, ce + 4);
    // A large catalog may live behind the asset archive, separately from code.
    if (f.catOff >= page(assetEnd(rom)) && ce <= rom.length) {
      out.fill(0xFF, f.catOff, page(ce));
      if (f.stubOff === STUB_OFF && f.off < FELD_END) end = FELD_END;
    }
    else end = Math.max(end, page(ce));
  }
  if (f.slotOff > f.off && f.slotOff < end) end = f.slotOff;
  end = Math.min(end, f.stubOff === STUB_OFF && f.off < FELD_END ? FELD_END : (isSix(out) ? CODE_END : 0x110000));
  out.fill(0xFF, f.off, end);
  // Slots: never erase into the character data
  if (f.nslots && f.slotSize) {
    if (f.slotOff2 && f.slotN1) {
      for (let i = 0; i < f.nslots; i++) { const b = slotAddr(f, i); if (b >= page(assetEnd(out)) || b < 0x111000) out.fill(0xFF, b, b + f.slotSize); }
    } else {
      const from = f.slotOff < 0x800000 ? f.slotOff : Math.max(f.slotOff, page(assetEnd(out)));
      out.fill(0xFF, from, f.slotOff + f.nslots * f.slotSize);
    }
  }
  if(poolExtraValid(f)) out.fill(0xFF,f.poolExtraOff,f.poolExtraOff+f.poolExtraPages*0x1000);
  for (const [start, end] of f.poolGaps) out.fill(0xFF, start, end);
  if (f.flags & F_NEON_SAVES) {
    neonGuard(out, f.stubOff, false);
    out.fill(0xFF, f.slotOff - 0x2000, f.slotOff);
  }
  // the flash app of the start device (version 7)
  if (f.version >= 7) { const d = u32(out, f.off + 0x140 + 500); if (d >= 0x10000000 && d < 0x11000000) { const o = d - 0x10000000 + XIP_DEC; if (o >= 0x111000 && o + 0x10000 <= out.length) out.fill(0xFF, o, o + 0x10000); } }
  if (prev) {
    if (f.stubOff === STUB_OFF && appKind(out) && emb.oldStub) return E.installApp(out, out.slice(APP_OFF, APP_OFF + 0x10000), emb.oldStub, { keep: true });   // 1.6.8: before, this freed the blocks of T18Emu
    prev.forEach((v, k) => w32(out, tab.PSID_HOME + 12 + 4 * k, v));
    out.fill(0xFF, f.stubOff, f.stubOff + 0x1000);
  }
  return out;
}

/* A six-field ROM owns the rain/game payload at F00000. Reserve only the
 * trailing erased pages after every referenced cell, restoration table and
 * non-erased byte, never an interior hole or the FF0000 rescue region. */
function sixPoolTail(rom, limit = 0xFF0000) {
  const a=0xF00000,z=limit;
  if(u32(rom,a)!==0x42584953) return null;
  const n=u32(rom,a+4), data=a+8+n*260;
  if(!n || n>256 || data>z) return null;
  const pack=0x111000+u32(rom,0x111000+36);
  if(pack<0x111000 || pack+4>rom.length) return null;
  let end=data;
  for(let k=0;k<n;k++){
    const o=a+8+k*260,id=u32(rom,o);
    if(pack+id*4+4>rom.length) return null;
    const h=pack+u32(rom,pack+id*4),pix=h+u16(rom,h+20);
    if(h<pack || pix<pack || pix+64*8>rom.length) return null;
    for(let t=0;t<64;t++){
      const r=u32(rom,o+4+t*4);if(r===0xFFFFFFFF)continue;
      const len=u32(rom,pix+t*8+4),at=data+r;
      if(!len || at<data || at>=z || len>z-at) return null;
      end=Math.max(end,at+len);
    }
  }
  const S=root.ParaLabSix||(typeof require!=='undefined'?require('./six.js'):null),info=S&&S.sixInfo(rom);
  if(!info || info.kind!=='gen3') return null;
  if(info.games){
    const rest=info.gamesRest;
    if(rest<a || rest+4>z) return null;
    const count=u32(rom,rest);
    if(count>1024 || rest+4+count*16>z) return null;
    end=Math.max(end,rest+4+count*16);
  }
  for(let p=z;p>end;p--)if(rom[p-1]!==255){end=Math.max(end,p);break;}
  end=page(end);
  return end<z?{poolExtraOff:end,poolExtraPages:(z-end)/0x1000}:null;
}
function planSixSlots(rom, nslots, code, assets, minSize, includeGaps, tail) {
  const [codeStart, codeEnd] = code, [assetStart, assetEnd] = assets;
  const slotsIn = ([start, end], size) => Math.max(0, Math.floor((end - start) / size));
  for (let slotSize = SLOT_SIZE; slotSize >= minSize; slotSize -= 0x1000) {
    const codeSlots = Math.min(nslots, slotsIn(code, slotSize)), assetSlots = nslots - codeSlots;
    if (slotsIn(assets, slotSize) < assetSlots) continue;
    const slotOff = codeSlots ? codeStart : assetStart;
    const slotOff2 = codeSlots && assetSlots ? assetStart : 0;
    const poolGaps = includeGaps ? [
      [codeStart + codeSlots * slotSize, codeEnd],
      [assetStart + assetSlots * slotSize, assetEnd]
    ].map(([start, end]) => {
      let freeEnd = start;
      while (freeEnd < end && isFF(rom, freeEnd, 0x1000)) freeEnd += 0x1000;
      return freeEnd > start ? [start, freeEnd] : [0, 0];
    }) : [];
    const geometry = { nslots, slotOff, slotSize, slotOff2, slotN1: codeSlots, ...tail,
      poolGaps: poolGaps.filter(([start]) => start) };
    if (Array.from({ length: nslots }, (_, i) => slotAddr(geometry, i)).some(at => !isFF(rom, at, slotSize)))
      continue;
    return { ...geometry, gapDescriptors: poolGaps };
  }
  return null;
}
/**
 * Install the menu into an image without a menu (after emulator/DOOM).
 * opts: { fields, bag, appsOnly }, saved: feldSlots() of the source ROM,
 * emb: { feld, stub } (embedded), E: ParaLabEmu. Returns a new image.
 */
function feldApply(rom, opts, saved, emb, E) {
  if (rom.length !== 0x1000000) throw new Error('the Paradise image must be 16 MB');
  const payload = menuPayload(emb.feld);
  const out = new Uint8Array(rom);
  const S = root.ParaLabSettings || (typeof require !== 'undefined' ? require('./settings.js') : null);
  const H = root.ParaLabHomeMenu || (typeof require !== 'undefined' ? require('./home_menu.js') : null);
  const Six = root.ParaLabSix || (typeof require !== 'undefined' ? require('./six.js') : null);
  if (S) S.inspect(out); // validate existing Language helpers even when the shortcut is disabled
  const shortcutPage = H && opts.paralabShortcut !== false && !opts.launch && !opts.clean ? H.planPage(out) : null;
  if (shortcutPage !== null) out.set(S.prepareLabel(out).rom);
  const legacyLz = root.ParaLabLegacyLz4 || (typeof require !== 'undefined' ? require('../device/rom-patches/experimental-lz4/patch.js') : null);
  const lz4Page = legacyLz?.isInstalled(out) ? legacyLz.helperPage : CODE_END;
  const neonGrowth = root.ParaLabNeonTransplant || (typeof require !== 'undefined' ? require('../device/rom-patches/experimental-neon/transplant.js') : null);
  const neonGrowthPage = neonGrowth && (neonGrowth.installed(out) || neonGrowth.itemsInstalled(out)) ? neonGrowth.growthPage : CODE_END;
  const lab = root.ParaLabLabRelease || (typeof require !== 'undefined' ? require('./lab_release') : null);
  const specialFood = root.ParaLabSpecialFood?.inspect(out);
  const residentBanks = root.ParaLabResidentBanks || (typeof require !== 'undefined' ? require('./paradise_resident_banks.js') : null);
  const banks = residentBanks?.inspect(out);
  const languagePages = languagePatchPages(out);
  const codeEnd = Math.min(CODE_END, lz4Page, neonGrowthPage, ...languagePages,
    shortcutPage ?? CODE_END, lab?.codePage(out) ?? CODE_END, specialFood?.page ?? CODE_END, banks?.page ?? CODE_END);
  if (feldFind(out, emb.stub)) throw new Error('the menu is already built in');
  const ed = edition(out);
  if (!ed) throw new Error('edition not recognised');
  const P = profileOf(out, ed.profile);
  const launch = !!opts.launch;
  const keepAwake = !launch && !opts.clean && !!opts.keepAwake;
  const singleSlotToys = !launch && !opts.clean && !!opts.singleSlotToys;
  const canPatchGameplay = !launch && !opts.clean;
  const eggHunt = canPatchGameplay && !!opts.eggHunt;
  const neonTravel = canPatchGameplay && !!opts.neonTravel;
  const pointsLock = canPatchGameplay && !!opts.pointsLock;
  const care = launch || opts.clean ? 0 :
    (opts.autopilot ? CARE_AUTOPILOT_PATCH : 0) | (opts.infiniteFuel ? CARE_FUEL_PATCH : 0);
  const neonLaunch = P.ring && launch;
  const neonSaves = P.ring && !!opts.fields && !launch;
  const neonBag = P.ring && !!opts.bag && !launch;
  const appsOnly = P.ring && !launch && (!!opts.appsOnly || neonSaves || neonBag || !!opts.neonTama || !!care || keepAwake || singleSlotToys || eggHunt || neonTravel || pointsLock);
  const save = (appsOnly || neonLaunch) && (root.ParaLabSaves || (typeof require !== 'undefined' ? require('./saves.js') : null));
  const neonEdit = save && save.neonSaveLayout(out);
  const neonTama = appsOnly && !!opts.neonTama;
  if ((keepAwake || singleSlotToys) && P.ring && !neonEdit) throw new Error('Neon Planets save layout does not match this firmware');
  if (neonTama && (!neonEdit || !neonAppearance(out))) throw new Error('Neon Planets appearance routine does not match this firmware');
  if (neonSaves && !neonEdit) throw new Error('Neon Planets save layout does not match this firmware');
  if (neonBag && (!neonEdit || !neonBagLayout(out))) throw new Error('Neon Planets item save layout does not match this firmware');
  if (neonLaunch && (!neonEdit || findWord(emb.stub, PH_RING) < 0)) throw new Error('Neon Planets launcher requires the settings ring');
  if (P.ring && (opts.tama || opts.gplay)) throw new Error('use the Neon Planets menu tools');
  const v6 = u32(emb.feld, findWord(emb.feld, FELD_MAGIC) + 4) >= 6;
  const book9 = !launch && !!neonGrowth?.installed(out);
  if (book9) neonGrowth.fixLayerIndices(out);
  const gplay = GPLAY && !!opts.gplay && !launch && !opts.clean; const fields = !!opts.fields && !launch, bag = !!opts.bag && !launch, tama = !!opts.tama && v6 && !launch, saves = fields && v6 && opts.saves !== false;
  if (care & CARE_AUTOPILOT_PATCH && !(tama || neonTama)) throw new Error('Autopilot requires the Tama Editor');
  if (!fields && !bag && !tama && !gplay && !launch && !appsOnly && !book9 && !care && !keepAwake && !singleSlotToys && !eggHunt && !neonTravel && !pointsLock) throw new Error('nothing chosen');
  if (launch && (u32(emb.stub, LAUNCH_ENTRY) !== 0x4C01B672 || (u32(emb.stub, LCHECK_ENTRY) & 0xF800) !== 0xF000)) throw new Error('launcher template does not fit');   // cpsid i; ldr r4, feld_src / b.w lcheck
  const tab = E.sceneTable(out);
  if (!tab.PSID_HOME) throw new Error('home screen not found');
  const prev = E.installedOrigs(out, tab);
  const kind = appKind(out), fsz = page(payload.length);
  const stubOff = prev || kind ? STUB_OFF : freeStubOff(out, codeEnd, fsz);
  if (!prev && !isFF(out, stubOff, 0x1000)) throw new Error('no room for the launcher');
  const catList = bag ? itemCatalog(out) : [];
  if (neonBag && (!catList.length || new Set(catList.map(c => c.id)).size !== catList.length || catList.some(c => c.pic >= 0x1000))) {
    throw new Error('Neon Planets item catalog does not match this firmware');
  }
  if (tama || neonTama || book9 || (neonEdit && !launch)) {
    const chars = charCatalog(out, P, tama || neonTama);
    if (neonTama && !chars.some(c => c.preview)) throw new Error('Neon Planets character preview data is missing');
    catList.push(...(neonEdit && !neonTama ? chars.filter(c => (c.sum >> 8) >= 7) : chars));
    catList.sort((a, b) => a.id - b.id);
  }
  const residentEditor = (tama || neonTama) && !opts.clean && !launch;
  const PRes = opts.residentCatalog !== false && residentEditor && root.ParaLabResidents;
  const residentCatalog = PRes ? PRes.catalog(out, root.ParaLabCore) : null;
  const cat = bag || tama || neonTama || book9 || (neonEdit && !launch) ? catalogBlob(catList, residentCatalog) : new Uint8Array(0);
  const csz = page(cat.length);
  const doom = kind === 1;
  const doomEnd = Math.min(DOOM_SAVE, ...languagePages);
  let prog = doom ? doomCodeEnd(out) : stubOff + 0x1000;
  // DOOM with T18Emu as a further program (start device, 1.6.8): its flash part at 0x0F0000 lies in DOOM's free end
  const tsz = launch ? launchSize(out, E.sceneTable(out)) : 0;   // start device: trampoline pages behind the menu
  if (doom) while (prog + fsz + csz + tsz <= doomEnd && !isFF(out, prog, fsz + csz + tsz)) prog += 0x1000;
  let codeCat = csz, catOff = cat.length ? prog + fsz : 0, catEnd = 0;
  const progEnd = Math.min(stubOff === STUB_OFF ? FELD_END : CODE_END, codeEnd);
  const planArchiveCatalog = () => {
    // Keep the emulator save region at C0000 intact. Put references in unused
    // flash behind assets, reserving them before allocating any save slots.
    const start = Math.max(SLOT_BASE, page(assetEnd(out))), end = start + csz;
    const t18low = kind === 2 && E.t18Low && u32(out, 0xA0140) === 0x38584D50 ? E.t18Low(out) : 0;
    const guestLow = kind === 2 ? (u32(out, 0xA0140) === PMXC ? Math.min(u32(out, 0xA0148), GUEST_OFF) : t18low || GUEST_OFF) : P.idPage - 0x1000;
    return end <= Math.min(banks ? 0xD01000 : P.idPage - 0x1000, guestLow, opts.appsLow || 0x1000000) &&
      isFF(out, start, csz) ? [start, end] : null;
  };
  if (!doom && cat.length && prog + fsz + csz + tsz > progEnd) {
    const archive = planArchiveCatalog();
    if (!archive) throw new Error('no room for the menu catalog');
    [catOff, catEnd] = archive;
    codeCat = 0;
  }

  const nslots = neonSaves ? NEON_SLOT_COUNT : fields ? P.ids.length : 0;
  let slotOff = 0, slotSize = 0, slotOff2 = 0, slotN1 = 0;
  let poolGaps = [];
  const configVersion = u32(payload, findWord(payload, FELD_MAGIC) + 4);
  const sixStandalone = fields && P.six && !kind && !launch && !opts.appsLow && !opts.apps?.length;
  const tail = sixStandalone && configVersion >= 11 ? sixPoolTail(out, banks ? 0xFB7000 : 0xFF0000) : null;
  if (doom) {
    if (prog + fsz + csz + tsz > doomEnd) throw new Error('no room for the menu next to DOOM and the language patch');
    if (fields) {
      slotOff = prog + fsz + csz;
      slotSize = Math.floor((doomEnd - slotOff) / nslots / 0x1000) * 0x1000;
      if (slotSize < 0x8000) throw new Error('no room for the saves next to DOOM');
    }
  } else {
    if (prog + fsz + codeCat + tsz > Math.min(stubOff === STUB_OFF ? FELD_END : CODE_END, codeEnd)) throw new Error('menu program too big for the reserved language-patch layout');
    if (!isFF(out, prog, fsz + codeCat + tsz)) throw new Error('the area for the menu is in use');
    if (neonSaves) {
      const [from, to] = neonSlotRange();
      if (Math.max(page(assetEnd(out)), catEnd) > from || !isFF(out, from, to - from))
        throw new Error('the reserved Neon save area is in use');
      slotOff = NEON_SLOT_OFF; slotSize = NEON_SLOT_SIZE;
    } else if (fields && P.six) {
      const assetStart = page(assetEnd(out)), assetLimit = banks ? 0xD01000 : P.idPage - 0x1000;
      const minSize = banks ? 0x2000 : 0x10000;
      const includeGaps = sixStandalone && P.idPage === 0xD29000 && configVersion >= 12;
      const plan = (catalogInCode, catalogEnd) => planSixSlots(out, nslots,
        [page(prog + fsz + catalogInCode), codeEnd],
        [Math.max(assetStart, catalogEnd), assetLimit], minSize, includeGaps, tail);
      let geometry = plan(codeCat, catEnd);
      const requirements = poolRequirements(saved, nslots);
      const need = requirements.at(-1)?.count || 0;
      if (codeCat && (!geometry || poolCount(geometry) < need)) {
        const archive = planArchiveCatalog();
        const alternative = archive && plan(0, archive[1]);
        if (alternative && (!geometry || poolCount(alternative) > poolCount(geometry))) {
          geometry = alternative;
          [catOff, catEnd] = archive;
          codeCat = 0;
        }
      }
      if (!geometry) throw new Error('no room for the saves');
      const available = poolCount(geometry), blocked = requirements.find(slot => slot.count > available);
      if (blocked) throw storedSlotError(P, false, blocked.index, undefined, { need: need * 4, available: available * 4 });
      ({ slotOff, slotSize, slotOff2, slotN1, gapDescriptors: poolGaps } = geometry);
    } else if (fields) {
      slotOff = Math.max(SLOT_BASE, page(assetEnd(out)), catEnd);
      // the emulator's firmware starts at 0x940000, a big one (P's, 4U+) already at 0x840000 (1.3.2)
      // T18Emu (1.5.1) puts its firmware from the top down: the saves get the room below its lowest block
      const T18 = 0x38584D50, t18low = u32(out, 0xA0140) === T18 && E && E.t18Low ? E.t18Low(out) : 0;
      const limit0 = kind === 2 ? (u32(out, 0xA0140) === PMXC ? Math.min(u32(out, 0xA0148), GUEST_OFF) : t18low ? Math.min(t18low, P.idPage - 0x1000) : GUEST_OFF) : P.idPage - 0x1000;
      const limit = opts.appsLow ? Math.min(limit0, opts.appsLow) : limit0;
      if (limit - slotOff < nslots * 0x10000) throw new Error('no room for the field saves next to this emulator firmware');
      // all the room up to the emulator or the device's save area (1.2.11; before at most 0x58000 each)
      slotSize = Math.floor((limit - slotOff) / nslots / 0x1000) * 0x1000;
      if (slotSize < 0x10000) throw new Error('no room for the saves');
    }
  }
  const tOff = page(prog + fsz + codeCat);
  const fs = { slotOff, slotSize, slotOff2, slotN1, poolExtraOff:0, poolExtraPages:0, ...tail };
  fs.poolGaps = poolGaps.filter(([start]) => start);
  if (fields) for (let i = 0; i < nslots; i++) if (!isFF(out, slotAddr(fs, i), slotSize)) throw new Error('the area for the saves is in use');
  // Program with settings
  const f = new Uint8Array(payload);
  const ci = findWord(f, FELD_MAGIC);
  if (ci < 0 || u32(f, ci + 4) < 3) throw new Error('settings block of the menu missing');
  const template = u32(f, ci + 620);
  if (neonSaves ? template !== 0x3256534E : appsOnly && template !== 0x4E535650 && template !== 0x3256534E)
    throw new Error('menu program too old for Neon Planets');
  w32(f, ci + 8, slotOff); w32(f, ci + 12, slotSize); w32(f, ci + 16, nslots);
  w32(f, ci + 20, P.idPage + 0x1000); w32(f, ci + 24, P.six || neonSaves ? 0xF00000 : 0x1000000);
  w32(f, ci + 28, P.idPage);   // ID page (1.2.2 to 1.2.11 lost this line: Tropical/Glacier wrote the ID to 0xD49000)
  w32(f, ci + 32, stubOff); w32(f, ci + 36, (fields ? F_FIELDS : 0) | (bag ? F_BAG : 0) | (tama ? F_TAMA : 0) | (saves ? F_SAVES : 0) | (launch ? F_LAUNCH : 0) | (gplay ? F_GPLAY : 0) | (appsOnly ? F_APPS : 0) | (neonEdit ? F_NEON_EDIT : 0) | (neonTama ? F_NEON_TAMA : 0) | (P.ring ? F_RING : 0) | (opts.paralabShortcut === false ? F_NO_SHORTCUT : 0) | (banks ? F_RESIDENT_BANKS : 0));
  if (appsOnly || u32(f, ci + 4) >= 11) w32(f, ci + 620, fsz);
  if (neonSaves) w32(f, ci + 36, u32(f, ci + 36) | F_NEON_SAVES | F_SAVES);
  w32(f, ci + 40, P.c); w16(f, ci + 44, P.h[0]); w16(f, ci + 46, P.h[1]);
  // 1.6.8: a field renamed in the Studio (text table) shows its new name in the menu too
  const shownName = (i) => {
    const x = (opts.fieldNames || [])[i];
    if (appsOnly) return (x && x.toUpperCase() !== NEON_FIELD_NAMES[i]?.toUpperCase() ? x.slice(0, 11) : NEON_MENU_NAMES[i]) || '';
    return (x && !FIELD_DEFAULT.has(x) ? x.slice(0, 11) : P.names[i]) || '';
  };
  w32(f, ci + 48, P.ids.length);
  for (let i = 0; i < 4; i++) {
    w32(f, ci + 52 + 4 * i, P.ids[i] || 0);
    const nm = shownName(i);
    for (let k = 0; k < 12; k++) f[ci + 68 + 12 * i + k] = k < nm.length ? nm.charCodeAt(k) : 0;
    w32(f, ci + 116 + 4 * i, P.cols[i] || 0xFFFF);
  }
  for (let k = 0; k < 16; k++) { const p = P.common[k]; w16(f, ci + 132 + 4 * k, p ? p[0] : 0); f[ci + 134 + 4 * k] = p ? p[1] : 0; f[ci + 135 + 4 * k] = 0; }
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) {
    const p = (P.field[i] || [])[k], o = ci + 196 + 16 * i + 4 * k;
    w16(f, o, p ? p[0] : 0); f[o + 2] = p ? p[1] : 0; f[o + 3] = 0;
  }
  w32(f, ci + 260, P.bag[0]); w32(f, ci + 264, P.bag[1]); w32(f, ci + 268, P.bag[2]);
  w32(f, ci + 272, catOff); w32(f, ci + 276, cat.length ? u32(cat, 4) : 0);
  w32(f, ci + 280, P.fieldByte); w32(f, ci + 284, bag && catList.pack > 0 ? catList.pack : 0);
  if (P.six) {
    if (u32(f, ci + 4) < 4) throw new Error('menu program too old for six fields');
    w32(f, ci + 288, P.six);
    for (let i = 4; i < 6; i++) {
      w32(f, ci + 292 + 4 * (i - 4), P.ids[i] || 0);
      const nm = shownName(i);
      for (let k = 0; k < 12; k++) f[ci + 300 + 12 * (i - 4) + k] = k < nm.length ? nm.charCodeAt(k) : 0;
      w32(f, ci + 324 + 4 * (i - 4), P.cols[i] || 0xFFFF);
      for (let k = 0; k < 4; k++) { const p = (P.field[i] || [])[k], o = ci + 332 + 16 * (i - 4) + 4 * k; w16(f, o, p ? p[0] : 0); f[o + 2] = p ? p[1] : 0; f[o + 3] = 0; }
    }
    w32(f, ci + 364, slotOff2); w32(f, ci + 368, slotOff2 ? slotN1 : 0);
    P.sixMap.forEach((v, k) => { f[ci + 372 + k] = v; });
  }
  // more programs (1.6.0, version 5): name of the stub's program and the list the menu can start
  if (u32(f, ci + 4) >= 5) {
    const nm = (opts.name0 || '').slice(0, 12);
    for (let k = 0; k < 12; k++) f[ci + 380 + k] = k < nm.length ? nm.charCodeAt(k) : 0;
    const max = u32(f, ci + 4) >= 8 ? 12 : 6, apps = (opts.apps || []).slice(0, max);   // 1.6.8 (version 8): 12
    if ((opts.apps || []).length > max) throw new Error('at most ' + max + ' more programs');
    w32(f, ci + 392, apps.length);
    for (let i = 0; i < max; i++) {
      const a = apps[i], o = i < 6 ? ci + 396 + 16 * i : ci + 504 + 16 * (i - 6);
      w32(f, o, a ? a.src : 0);
      for (let k = 0; k < 12; k++) f[o + 4 + k] = a && k < a.name.length ? a.name.charCodeAt(k) : 0;
    }
  } else if (opts.apps && opts.apps.length) throw new Error('menu program too old for more programs');
  if(u32(f,ci+4)>=11){w32(f,ci+612,fs.poolExtraOff);w32(f,ci+616,fs.poolExtraPages);}
  for (const [i, [start, end]] of poolGaps.entries()) {
    w32(f, ci + 624 + i * 8, start);
    w32(f, ci + 628 + i * 8, (end - start) / 0x1000);
  }
  // TAMA menu (1.6.8, version 6): where the pet and the planet level lie in the settings block
  if (u32(f, ci + 4) >= 6) { w32(f, ci + 492, tama || neonTama || book9 ? P.tama : 0); w32(f, ci + 496, tama || book9 ? P.level : 0); }
  // DOWNLOAD in the start device (1.6.8, version 7): the flash app placed by appsPlace
  if (u32(f, ci + 4) >= 7) w32(f, ci + 500, launch && opts.dl ? opts.dl : 0);
  else if (launch && opts.dl) throw new Error('menu program too old for the start device');
  // 1.6.9 test13 (version 9): the main program of the start device (one of the list, shown first) and its autostart
  if (u32(f, ci + 4) >= 9) { w32(f, ci + 600, launch && opts.mainSrc ? opts.mainSrc : 0); w32(f, ci + 604, launch && opts.auto ? 1 : 0); }
  out.set(f, prog);
  if (cat.length) out.set(cat, catOff);
  // carry over saved slots (the active field lives in the save itself)
  if (fields) { const used = new Set(), g = Object.assign({ nslots }, fs);
    for (const s of saved || []) {
      const i = s.index;
      if (i < 0 || i >= nslots) continue;
      try { slotPlace(out, g, i, s, used); }
      catch (cause) { throw storedSlotError(P, neonSaves, i, cause); }
    } }
  if (neonSaves) {
    const at = slotOff - 0x1000, active = saved?.neonActive ?? 0;
    w32(out, at, NEON_ACTIVE_MAGIC); w32(out, at + 4, ~NEON_ACTIVE_MAGIC);
    w32(out, at + 8, active); w32(out, at + 12, ~active);
  }
  // Stub
  const origs = prev || [0, 1, 2, 3].map((k) => u32(out, tab.PSID_HOME + 12 + 4 * k));
  const st = new Uint8Array(emb.stub);
  const put = (ph, v) => { let n = 0; for (let i = 0; i + 4 <= st.length; i += 2) if (u32(st, i) === ph) { w32(st, i, v); n++; } if (n !== 1) throw new Error('launcher template does not fit'); };
  put(PH_APP, kind ? xip(APP_OFF) : 0);
  put(PH_FELD, xip(prog));
  PH_ORIG.forEach((ph, k) => put(ph, origs[k]));
  { const ia = findWord(st, PH_AUTO); if (ia >= 0) w32(st, ia, 0); }   // autostart off, the Studio sets it at the end
  { const ir = findWord(st, PH_RING); if (ir >= 0) w32(st, ir, P.ring ? 0x60000000 + P.idPage + 0x1000 : 0); }   // 1.7.6 RING_CHECK: start device on Neon, any page of the ring is a save
  out.fill(0xFF, stubOff, stubOff + 0x1000);
  out.set(st, stubOff);
  if (neonSaves) neonGuard(out, stubOff, true);
  HOOK_OFF.forEach((h, k) => w32(out, tab.PSID_HOME + 12 + 4 * k, (xip(stubOff) + h) | 1));
  if (launch) launchRedirect(out, tab, stubOff, tOff);
  else {
    const regions = Six?.sixBookApply(out, stubOff);
    if (regions) {
      const bookFlags = (regions === 4 ? 0 : F_BOOK6) |
        (P.name === 'jade' && regions !== 6 ? F_BOOK_SKY : 0);
      w32(out, prog + ci + 36, u32(out, prog + ci + 36) | bookFlags);
    }
  }
  if (tama || neonTama) appearanceRebuild(out, true);
  if (care) careInstall(out, stubOff, P.name, care, careBookOverlap(out, { stubOff, flags: u32(out, prog + ci + 36) }));
  if (keepAwake) {
    if (!keepAwakePatch(out, stubOff, P.name)) throw new Error('Keep awake hook does not match this ROM');
    w32(out, prog + ci + 36, u32(out, prog + ci + 36) | F_KEEP_AWAKE);
    w32(out, prog + ci + 492, P.tama);
  }
  if (singleSlotToys) {
    if (!singleSlotToysPatch(out, stubOff, P.name)) throw new Error('Single-slot outdoor toys patch does not match this ROM');
    w32(out, prog + ci + 36, u32(out, prog + ci + 36) | F_SINGLE_SLOT_TOYS);
    w32(out, prog + ci + 492, P.tama);
  }
  if (neonTravel) {
    if (!neonEdit || !neonTravelPatch(out, stubOff)) throw new Error('Planet Travel patch does not match this ROM');
    w32(out, prog + ci + 36, u32(out, prog + ci + 36) | F_NEON_TRAVEL);
    w32(out, prog + ci + 492, P.tama);
  }
  if (eggHunt) {
    if ((P.ring && !neonEdit) || !(u32(payload, ci + 36) & F_EGG_HUNT) || !eggHuntPatch(out, stubOff, P.name))
      throw new Error('Egg Hunt patch does not match this ROM');
    w32(out, prog + ci + 36, u32(out, prog + ci + 36) | F_EGG_HUNT);
    w32(out, prog + ci + 492, P.tama);
  }
  if (pointsLock) {
    if (!(P.ring ? neonEdit : bag)) throw new Error('Points Lock requires the on-device Points menu');
    if (!(u32(payload, ci + 36) & F_POINTS_LOCK) || !pointsLockPatch(out, stubOff, P.name))
      throw new Error('Points Lock patch does not match this ROM');
    w32(out, prog + ci + 36, u32(out, prog + ci + 36) | F_POINTS_LOCK);
  }
  // The compiler can place this string at any byte offset after the version tag.
  const fontVersion = new TextDecoder().decode(f).match(/(?:PLFONT|PMXFONT)([123])\x00/)?.[1];
  if (fontVersion) {
    const font = MENU_FONT_B64.startsWith('__') && typeof require !== 'undefined'
      ? Uint8Array.from(require('node:fs').readFileSync(__dirname + '/../device/menu/src/feld/font.h', 'utf8').match(/0x[0-9a-f]{2}/gi), hex => Number(hex))
      : b64(MENU_FONT_B64);
    const at = stubOff + (fontVersion === '3' ? 0x9C8 : fontVersion === '2' ? 0x9D0 : 0x900);
    if (font.length !== 386 || !isFF(out, at, font.length))
      throw new Error('the Menu font does not fit the launcher');
    out.set(font, at);
    if (fontVersion !== '1') {
      const title = MENU_TITLE_B64.startsWith('__') && typeof require !== 'undefined'
        ? Uint8Array.from(require('node:fs').readFileSync(__dirname + '/../device/menu/src/feld/title_rows.h', 'utf8')
            .match(/0x[0-9a-f]{2}/gi), Number)
        : b64(MENU_TITLE_B64);
      if (title.length !== 182) throw new Error('Invalid Menu title font');
      const older = fontVersion === '2', dest = at + font.length;
      if (!isFF(out, dest, older ? 156 : title.length)) throw new Error('Menu title font does not fit');
      out.set(older ? title.subarray(0, 21) : title, dest);
      if (older) out.set(title.subarray(47), dest + 21);
    }
  }
  return shortcutPage === null ? out : H.apply(out, stubOff, shortcutPage);
}

/*
 * 1.7.2 CLEAN_ROM: a ROM without the Paradise. The boot ROM of the chip starts our menu straight away: an unencrypted
 * load table at 0 (a copy of the device's own with LOAD_CFG bit 0 off, as the rescue start at 0xFFE000, confirmed on
 * the device) loads the menu (0x0B1000, as in every Paramix ROM) into the PRAM; the menu sets up clock, pins and
 * display itself. Programs go back through the routine at flash 0x110568 (the firmware's restart, the programs call
 * it at 0x100FF568 with the window at 0x60011000): here it starts the menu through the stub. The menu keeps the clock
 * in its own sector (0x0C0000). Kept from the device: only the ID page (its edition and identity, so the Studio and
 * the flasher know the device). Everything else of the 16 MB is free for programs, besides the rescue start.
 */
const CLEAN_ID = 0xEFD000;   // 1.7.3 test13: the ID page of a clean ROM (below the kept Paradise settings pages)
const CLEAN_ROM = true, F_CLEAN = 32, CLOCK_SEC = 0xC0000, CLEAN_SHIM = 0x110568, CLEAN_LO = 0x10000, CLEAN_HI = 0xFF0000;
/** Areas a clean ROM keeps for itself (programs must not go there). */
function cleanReserved() {
  return [[0, CLEAN_LO], [STUB_OFF, CLOCK_SEC + 0x1000], [CLEAN_SHIM & ~0xFFF, (CLEAN_SHIM & ~0xFFF) + 0x1000], [CLEAN_ID, 0xF00000], [CLEAN_HI, 0x1000000]];
}
function crc32z(b, a, n) {
  let c = 0xFFFFFFFF;
  for (let i = a; i < a + n; i++) { c ^= b[i]; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); }
  return (c ^ 0xFFFFFFFF) >>> 0;
}
/** Is this a ROM without the Paradise (made by cleanApply)? */
function isClean(rom) { return !!cleanInfo(rom); }
/** Menu place and clock sector of a clean ROM: { feld, clock } or null. */
function cleanInfo(rom) {
  if (!rom || rom.length !== 0x1000000 || String.fromCharCode(...rom.subarray(0, 8)) !== 'SONIXDEV') return null;
  const a = u32(rom, 0x10) - 0x60000000;
  if (a !== FELD_OFF) return null;
  const ci = findWord(rom.subarray(a, a + 0x10000), FELD_MAGIC);
  if (ci < 0 || !(u32(rom, a + ci + 36) & F_CLEAN)) return null;
  return { feld: a, clock: u32(rom, a + ci + 4) >= 10 ? u32(rom, a + ci + 608) : CLOCK_SEC };
}
/** Empty 16 MB with the device's ID page (from its own ROM src); the rest comes from appsPlace and cleanApply. */
function cleanBase(src) {
  const ed = edition(src);
  if (!ed) throw new Error('edition not recognised');
  const out = new Uint8Array(0x1000000).fill(0xFF);
  out.set(src.subarray(ed.at, ed.at + 0x1000), CLEAN_ID);   // 1.7.3 test13: at the top (was its own place 0xD49000/0xD29000)
  out.set(src.subarray(0, 0x1000), 0);   // the load table, made ours in cleanApply
  return out;
}
/** Menu, stub, restart routine and load table into a clean ROM (programs already placed). opts: apps, dl, mainSrc, auto;
 * spot: { feld, clock } (the usual places when left out). */
function cleanApply(rom, opts, emb) {
  const out = new Uint8Array(rom);
  const sp = opts.spot || { feld: FELD_OFF, clock: CLOCK_SEC }, FO = sp.feld;
  if (String.fromCharCode(...out.subarray(0, 8)) !== 'SONIXDEV') throw new Error('load table missing');
  const ed = edition(out); if (!ed) throw new Error('edition not recognised');
  const f = new Uint8Array(menuPayload(emb.feld)), ci = findWord(f, FELD_MAGIC);
  if (ci < 0 || u32(f, ci + 4) < 10) throw new Error('menu program too old for a ROM without the Paradise');
  if (f.length > 0xE000) throw new Error('menu program too big');
  // settings: no fields, items or Tama; the programs, DOWNLOAD, the clock sector
  for (let k = 8; k < 36; k += 4) w32(f, ci + k, 0);
  w32(f, ci + 28, CLEAN_ID); w32(f, ci + 32, STUB_OFF); w32(f, ci + 36, F_LAUNCH | F_CLEAN);
  w32(f, ci + 48, 0); w32(f, ci + 272, 0); w32(f, ci + 276, 0); w32(f, ci + 288, 0); w32(f, ci + 284, 0);
  { const nm = (opts.app && opts.name0 || '').slice(0, 12); for (let k = 0; k < 12; k++) f[ci + 380 + k] = k < nm.length ? nm.charCodeAt(k) : 0; }
  const max = 12, apps = (opts.apps || []).slice(0, max);
  if ((opts.apps || []).length > max) throw new Error('at most ' + max + ' more programs');
  w32(f, ci + 392, apps.length);
  for (let i = 0; i < max; i++) {
    const a = apps[i], o = i < 6 ? ci + 396 + 16 * i : ci + 504 + 16 * (i - 6);
    w32(f, o, a ? a.src : 0);
    for (let k = 0; k < 12; k++) f[o + 4 + k] = a && k < a.name.length ? a.name.charCodeAt(k) : 0;
  }
  w32(f, ci + 492, 0); w32(f, ci + 496, 0);
  w32(f, ci + 500, opts.dl || 0);
  w32(f, ci + 600, opts.mainSrc || 0); w32(f, ci + 604, (opts.auto ? 1 : 0) | (opts.noClock ? 2 : 0));
  w32(f, ci + 608, sp.clock);
  const size = page(f.length);
  out.fill(0xFF, FO, FO + size); out.set(f, FO);
  // stub: only its start entry is used (no home screen hooks)
  const st = new Uint8Array(emb.stub);
  const put = (ph, v) => { let n = 0; for (let i = 0; i + 4 <= st.length; i += 2) if (u32(st, i) === ph) { w32(st, i, v); n++; } if (n !== 1) throw new Error('launcher template does not fit'); };
  put(PH_APP, opts.app || 0); put(PH_FELD, xip(FO)); PH_ORIG.forEach((ph) => put(ph, 0));
  { const ia = findWord(st, PH_AUTO); if (ia >= 0) w32(st, ia, 0); }
  { const ir = findWord(st, PH_RING); if (ir >= 0) w32(st, ir, 0); }
  if (u32(st, 0x0C) !== 0x4604B672) throw new Error('launcher template does not fit');   // cpsid i; mov r4, r0 (start_src)
  out.fill(0xFF, STUB_OFF, STUB_OFF + 0x1000); out.set(st, STUB_OFF);
  // the restart routine the programs call: ldr r0, [menu]; ldr r1, [start_src]; bx r1
  const r = CLEAN_SHIM;
  out.fill(0xFF, r & ~0xFFF, (r & ~0xFFF) + 0x1000);
  w16(out, r, 0x4801); w16(out, r + 2, 0x4902); w16(out, r + 4, 0x4708); w16(out, r + 6, 0xBF00);
  w32(out, r + 8, xip(FO)); w32(out, r + 12, (xip(STUB_OFF) + 0x0C) | 1);
  // the load table: the menu, not encrypted
  const t = out.subarray(0, 0x1000);
  w32(t, 0x08, u32(t, 0x08) & ~1);
  w32(t, 0x10, 0x60000000 + FO);
  w32(t, 0x14, size);
  w32(t, 0x24, crc32z(out, FO, size));
  t.fill(0, 0x80, 0x84);
  return out;
}

const FELD_B64 = '__FELD_B64__', FELD_STUB_B64 = '__FELD_STUB_B64__', FELDC_B64 = '__FELDC_B64__';
function embedded() {
  if (FELD_B64.startsWith('__')) return null;
  return { feld: b64(FELD_B64), stub: b64(FELD_STUB_B64), feldc: FELDC_B64.startsWith('__') ? null : b64(FELDC_B64) };   // feldc: CLEAN_ROM
}

function emuType(rom) { const m = u32(rom, APP_OFF + 0x140); return m === 0x37584D50 ? 't7' : m === 0x38584D50 ? 't18' : m === 0x31584D50 ? 'v1' : m === PMXC && appKind(rom) === 2 ? 'tama' : ''; }
root.ParaLabFeld = { appearancePatchPage, appearancePatchStatus, installAppearancePatch, F_KEEP_AWAKE, F_NEON_TRAVEL, F_SINGLE_SLOT_TOYS, F_EGG_HUNT, F_POINTS_LOCK, gameplayPatchSupport, keepAwakeSupport, singleSlotToysSupport, poolCount, slotRanges, sixPoolTail, F_RING, F_RESIDENT_BANKS, F_NO_SHORTCUT, F_APPS, F_NEON_EDIT, F_NEON_TAMA, F_NEON_SAVES, CARE_AUTOPILOT_PATCH, CARE_FUEL_PATCH, careOptions, careSupport, neonSlotRange, neonActive, neonSwitchPending, neonAppearance, neonBagLayout, languagePatchPages, F_GPLAY, GPLAY, CLEAN_ROM, F_CLEAN, CLOCK_SEC, cleanReserved, cleanInfo, cleanBase, cleanApply, isClean, saveSlots, fieldOfSettings, lzPack, lzUnpack, slotPages, slotExportPages, slotBuild, poolUsed, slotParse, FIELD_TEXT, characters, saveEditorRoster, F_TAMA, F_SAVES, F_LAUNCH, isLaunch, launchRestore, emuType, familyOf, isSix, slotAddr, slotReadAsync, slotPlace, poolAddr, textTabelle, zeichenkette, edition, feldId, canFields, fieldNames, fieldNow, feldFind, feldSlots, feldStrip, feldApply, feldApps, appKind, itemCatalog, embedded, NAMES, F_FIELDS, F_BAG };
if (typeof module !== 'undefined') module.exports = root.ParaLabFeld;
root.ParaLabFeld.menuPayload = menuPayload;
root.ParaLabFeld.menuVersion = menuVersion;
root.ParaLabFeld.careUsesLegacyStorage = careUsesLegacyStorage;
root.ParaLabFeld.careBookOverlap = careBookOverlap;
root.ParaLabFeld.fieldNameRows = fieldNameRows;
root.ParaLabFeld.preserveMenuVersion = preserveMenuVersion;
})(typeof window !== 'undefined' ? window : globalThis);

/*
 * Paramix Studio 1.6.9: simulated playdate partner for the Tamagotchi Paradise.
 *
 * Paradise uses the "TCP" protocol over its UART contacts (460800 8-N-1).
 * Pressing B starts the playdate on Paradise. The Studio responds as the peer.
 *
 * Flow as recipient (measured with two emulated consoles):
 *   < PKT 2        session ID (type bit 4), 2 random bytes
 *   < PKT 131092   ghost package + planet screenshot + playdate data (0x20014 bytes)
 *   > PKT 131092   our answer: their own package with the chosen edition (rom_type) and our own IDs
 *   < PKT 2        friendship level
 *     ECHO REQ / ECHO REP while the animation runs
 *   < PKT 4        play result (u16 result, bit 0 of the next u16: breeding possible)
 *     with breeding: answer the breeding prompt, then exchange SYNC
 *
 * The visitor uses the player's Tama by default. The caller can provide a full ghost and screenshot.
 * The chunks use the same link key as the flash app loader (src/flash.js). Transport free:
 * send(bytes) out, feed(bytes) in, so the same code runs in the test.
 */
(function (root) {
  'use strict';
  const ED = { land: 1, water: 2, sky: 3, jade: 4, tropics: 5, glacier: 6, neon: 7, 'my-lab': 254 };
  const GHOST_SIZE = 0x20000;
  const PACKET_SIZE = GHOST_SIZE + 0x14;
  const SPECIAL_FOOD_AREA = 0x4000;
  const SPECIAL_FOOD_REQUEST = 0x1b008;
  const SPECIAL_FOOD_PAYLOAD = 0x1f002;
  const enc = (s) => new TextEncoder().encode(s);

  function crc16(d) {
    let c = 0;
    for (let i = 0; i < d.length; i++) { c ^= d[i]; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xA001 : c >>> 1; }
    return c;
  }
  async function sha256(u) {
    const c = (root.crypto && root.crypto.subtle) ? root.crypto : (typeof require === 'function' ? require('crypto').webcrypto : null);
    return new Uint8Array(await c.subtle.digest('SHA-256', u));
  }
  async function keystream(nonce, key) {
    const m = new Uint8Array(4 + key.length); m.set(nonce, 0); m.set(key, 4);
    return sha256(m);
  }
  /* encrypt and decrypt are the same: XOR with the keystream, each key byte becomes 2k+1 after use */
  async function crypt(nonce, key, data) {
    const k = await keystream(nonce, key), out = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i++) { const j = i & 31; out[i] = data[i] ^ k[j]; k[j] = (k[j] * 2 + 1) & 255; }
    return out;
  }
  function rnd4() {
    const n = new Uint8Array(4);
    if (root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(n);
    else for (let i = 0; i < 4; i++) n[i] = Math.random() * 256 | 0;
    return n;
  }
  const u32 = (b, o) => (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) >>> 0;
  const u16 = (b, o) => b[o] | b[o + 1] << 8;
  const w16 = (b, o, v) => { b[o] = v & 255; b[o + 1] = v >> 8 & 255; };
  const w32 = (b, o, v) => { b[o] = v & 255; b[o + 1] = v >> 8 & 255; b[o + 2] = v >> 16 & 255; b[o + 3] = v >>> 24; };

  async function decodeChunk(chunk, key) {
    const plain = await crypt(chunk.subarray(0, 4), key, chunk.subarray(4));
    const index = plain[8], data = plain.subarray(12);
    const valid = plain[4] === 0x54 && plain[5] === 0x43 && plain[6] === 0x50 &&
      plain[9] === 255 - index && crc16(data) === u16(plain, 10);
    return { valid, firstMagicByte: plain[4], sid: u32(plain, 0), type: plain[7], index, data };
  }

  // A passive observer follows the commands in both directions. It considers a
  // chunk delivered only when the receiving device acknowledges it.
  function createInspector({ key, onPacket, onActivity, onHandshake, onProtocol, onProtocolAttempt, onProtocolMismatch, onError }) {
    const input = [];
    const lines = ['', ''];
    const frames = [new Uint8Array(0x1010), new Uint8Array(0x1010)];
    const packets = [null, null];
    let queuedBytes = 0, running = false, stopped = false;
    let opening, mismatch, sessionId = null, sessionType = 0;

    function compareProtocols(first, second) {
      if (!first || first.side === second.side || first.kind === second.kind) return;
      const kinds = first.side === 0 ? [first.kind, second.kind] : [second.kind, first.kind];
      if (mismatch?.kinds.every((kind, side) => kind === kinds[side])) return;
      mismatch = { kinds, ids: [first.sid, second.sid] };
      onProtocolMismatch?.(kinds);
    }

    function command(side, line) {
      const words = line?.trim().split(/\s+/);
      if (!words) return;
      if (words[0] === 'PKT' && words.length === 2 && /^\d{1,7}$/.test(words[1])) {
        const length = Number(words[1]);
        if (length > 0x100000) return;
        const previous = packets[side], other = packets[1 - side];
        const attempts = previous?.phase === 'begin' && previous.length === length ? previous.attempts + 1 : 1;
        const pair = length === 2 && other?.length === 2 ? (other.pair ??= []) : undefined;
        if (pair) pair[side] = undefined;
        packets[side] = { side, length, phase: 'begin', index: 0, used: 0, attempts, pair };
        if (length === 2 && !opening && !sessionType && !previous) onProtocolAttempt?.({ side });
        return;
      }
      const packet = (words[0] === 'CAN' && packets[side]) || packets[1 - side];
      if (words[0] === 'CAN') {
        opening = undefined;
        if (mismatch) mismatch.cancelled = true;
        onProtocolAttempt?.(null);
        if (packet?.side === side && packet.phase === 'begin' && packet.length === 2 && packet.attempts > 1)
          onHandshake?.(side, packet.attempts);
        if (packet) packets[packet.side] = null;
        return;
      }
      if (!packet) return;
      if (words[0] === 'ACK' && packet.phase === 'begin') {
        if (packet.length === 2) onHandshake?.(packet.side, 0);
        packet.phase = 'chunk';
        return;
      }
      if (packet.phase !== 'reply') return;
      if (words[0] === 'NAK' || words[0] === 'ENQ') {
        const index = words[0] === 'NAK' ? packet.index : Number(words[1]);
        if (!Number.isInteger(index) || index < 0 || index > packet.index) { packets[packet.side] = null; return; }
        packet.index = index;
        if (!index) { packet.kind = undefined; packet.payload = undefined; }
        packet.phase = 'chunk';
        return;
      }
      if (words[0] !== 'ACK') return;
      const chunk = packet.candidate;
      if (!chunk) { packets[packet.side] = null; return; }
      const startsSession = !!(chunk.type & 0x10);
      const kind = (chunk.type & 15) || (startsSession ? 0 : sessionType);
      if (!packet.index) {
        packet.kind = kind;
        if (kind || startsSession) onActivity?.(kind, startsSession);
        if (!startsSession && ((kind === 1 && packet.length === PACKET_SIZE) ||
            (kind === 2 && packet.length === 2) || (kind === 3 && packet.length === 0x4000) ||
            (kind === 5 && (packet.length === SPECIAL_FOOD_PAYLOAD || packet.length === 2)) ||
            (kind === 6 && packet.length === GHOST_PLANET))) {
          packet.payload = new Uint8Array(packet.length);
        }
      }
      packet.payload?.set(chunk.data, packet.index * 0x1000);
      if (++packet.index * 0x1000 < packet.length) {
        packet.phase = 'chunk';
        return;
      }
      if (startsSession) {
        sessionId = chunk.sid;
        sessionType = kind;
        opening = kind ? { side: packet.side, kind, sid: chunk.sid } : undefined;
      } else if (kind) {
        sessionType = kind;
        opening = undefined;
        onProtocolAttempt?.(null);
      }
      // The final 20-byte Playdate chunk contains rom_type at offset 2.
      const romType = !startsSession && packet.kind === 1 && packet.length === PACKET_SIZE ? u16(chunk.data, 2) : undefined;
      onPacket({ side: packet.side, kind: packet.kind, length: packet.length, payload: packet.payload, romType, startsSession });
      packets[packet.side] = null;
    }

    async function consume(side, bytes) {
      for (let offset = 0; offset < bytes.length;) {
        const packet = packets[side];
        if (packet?.phase === 'chunk') {
          const frame = frames[side];
          const size = 16 + Math.min(0x1000, packet.length - packet.index * 0x1000);
          // With two opening packets in flight, a side may send a control reply
          // for the opposite packet before sending its own binary chunk.
          if (packet.pair && packet.used < size - 1) {
            const byte = bytes[offset++];
            frame[packet.used++] = byte;
            if (byte === 10) {
              const line = String.fromCharCode(...frame.subarray(0, packet.used)).replaceAll('\0', '').trim();
              if (/^(?:(?:ACK|NAK)(?: \d+)?|CAN|ENQ \d+)$/.test(line)) {
                packet.used = 0;
                command(side, line);
              }
            }
            continue;
          }
          const length = Math.min(size - packet.used, bytes.length - offset);
          frame.set(bytes.subarray(offset, offset + length), packet.used);
          packet.used += length;
          offset += length;
          if (packet.used !== size) continue;
          const chunk = await decodeChunk(frame.subarray(0, size), key);
          if (stopped) return;
          const kind = chunk.type & 15;
          const startsSession = !!(chunk.type & 0x10);
          const validSession = sessionId === null || startsSession || chunk.sid === sessionId;
          if (chunk.valid && validSession && !chunk.index && !packet.index && kind) {
            const evidence = { side, kind, sid: chunk.sid };
            if (startsSession && mismatch && !packet.pair && (mismatch.cancelled || !mismatch.ids.includes(chunk.sid))) {
              mismatch = undefined;
              onProtocolMismatch?.(null);
            }
            if (startsSession || sessionType !== kind) onProtocolAttempt?.(evidence);
            // The answering side sends no opening packet. Report its protocol from the
            // first chunk instead of waiting for the whole packet.
            else onProtocol?.(evidence);
            if (packet.pair) {
              packet.pair[side] = evidence;
              compareProtocols(packet.pair[1 - side], evidence);
            }
            if (!startsSession && opening?.sid === chunk.sid) compareProtocols(opening, evidence);
          }
          packet.candidate = chunk.valid && chunk.index === packet.index && validSession &&
            (!packet.index || ((chunk.type & 15) || sessionType) === packet.kind) ? chunk : null;
          packet.used = 0;
          packet.phase = 'reply';
          continue;
        }
        const byte = bytes[offset++];
        if (byte === 10) {
          command(side, lines[side]);
          lines[side] = '';
        } else if (byte !== 13 && byte !== 0 && lines[side] !== null) {
          lines[side] = byte >= 32 && byte <= 126 && lines[side].length < 24 ?
            lines[side] + String.fromCharCode(byte) : null;
        }
      }
    }

    function abandon() {
      stopped = true;
      input.length = 0;
      packets.fill(null);
      onError?.();
    }

    async function drain() {
      try {
        while (input.length && !stopped) {
          const { side, bytes } = input.shift();
          queuedBytes -= bytes.length;
          await consume(side, bytes);
        }
      } catch { abandon(); }
      finally { running = false; }
    }

    function feed(side, bytes) {
      if (stopped) return;
      if (queuedBytes + bytes.length > 128 * 1024 || input.length >= 4096) return abandon();
      input.push({ side, bytes });
      queuedBytes += bytes.length;
      if (!running) {
        running = true;
        setTimeout(drain, 0);
      }
    }
    return { feed };
  }

  /* the link key: 32 characters, as text or as the bytes of the key file */
  function parseKey(x) {
    let s = typeof x === 'string' ? x : new TextDecoder('latin1').decode(x);
    s = s.trim();
    if (!/^[\x21-\x7e]{16,64}$/.test(s)) return null;
    return enc(s);
  }

  /*
   * opts: { edition: string | number, ghost?: Uint8Array, key: Uint8Array,
   *         send: async (Uint8Array) => {}, log: (event, info) => {} }
   * Returns { feed(Uint8Array), stop(), state }.
   * log events: 'start', 'packet' {kind}, 'sent', 'result' {result, breed}, 'done', 'error' {text}
   */
  function createVisitor(opts) { return createSession(opts); }

  function createLabRelease(opts) {
    return createSession(opts, buildLabRelease(opts.ghost, opts.core));
  }

  function checkSpecialFood(bytes, core) {
    if (bytes.length !== SPECIAL_FOOD_PAYLOAD || u32(bytes, 0) !== 0x32435241) {
      throw new Error('Expected a decoded My Lab Special Food payload with food data');
    }
    const length = u32(bytes, 8), end = 16 + length;
    if (u32(bytes, 12) !== 3 || end > SPECIAL_FOOD_AREA || end < 64 ||
        core.arcChecksum(bytes, 0, length) !== u32(bytes, 4) ||
        core.arcParse(bytes, 0).ents.some(e => e.offset < 64 || e.offset + e.clen > end)) {
      throw new Error('Invalid Special Food archive');
    }
    return bytes.subarray(0, end);
  }

  function readSpecialFood(bytes, core) {
    const archive = checkSpecialFood(bytes, core);
    const [, art] = core.arcFiles(archive, 0);
    const names = Array.from({ length: 9 }, (_, language) => {
      const entry = core.nativeTextEntry(archive, 0, language, 0);
      const words = [];
      if (entry) {
        for (let at = entry.start; at < entry.end - 2; at += 2) words.push(u16(archive, at));
      }
      return words;
    });
    return { names, sprite: core.packSplit(art)[0], ghost: bytes.subarray(SPECIAL_FOOD_AREA, -2) };
  }

  function buildSpecialFood(archive, ghost, core) {
    if (archive.length > SPECIAL_FOOD_AREA || archive.length !== 16 + u32(archive, 8)) throw new Error('Invalid food archive size');
    const payload = new Uint8Array(SPECIAL_FOOD_PAYLOAD);
    payload.set(archive);
    payload.set(buildLabRelease(ghost, core), SPECIAL_FOOD_AREA);
    checkSpecialFood(payload, core);
    return payload;
  }

  function createSpecialFood(opts) {
    checkSpecialFood(opts.payload, opts.core);
    return createSession(opts, null, opts.payload.slice());
  }

  function createGift(opts) {
    if (!Number.isInteger(opts.id) || opts.id < 1 || opts.id > 0xffff) throw new Error('Invalid gift ID');
    const gift = new Uint8Array(2);
    w16(gift, 0, opts.id);
    return createSession(opts, null, null, { gift });
  }

  function createLabItem(opts) {
    const item = opts.payload.slice();
    if (item.length !== 0x4000) throw new Error('Invalid Lab Item length');
    return createSession(opts, null, null, { item });
  }

  function createSession(opts, release, specialFood, transfer) {
    const ed = typeof opts.edition === 'number' ? opts.edition : ED[String(opts.edition).toLowerCase()];
    if (!release && !specialFood && !transfer && !ed) throw new Error('unknown edition');
    if (!release && opts.ghost && opts.ghost.length !== GHOST_SIZE) throw new Error('invalid ghost size');
    if (opts.breed && (!opts.ghost || u16(opts.ghost, 0xfc) !== 5 || !verifyGhost(opts.ghost)))
      throw new Error('Breeding needs a valid adult visitor.');
    const key = opts.key, log = opts.log || (() => {});
    const st = { phase: 'wait', sid: 0, got: 0, stopped: false, result: null };
    let buf = new Uint8Array(0);
    let need = 0;                     // > 0: a chunk of this size is expected
    let rx = null;                    // packet coming in
    let tx = null;                    // packet going out
    let echo = null, heartbeat = null, cooldown = null, foodTimeout = null, transferTimeout = null, queue = Promise.resolve();
    let ownBreedSync = false, peerBreedSync = false;
    const out = (s) => opts.send(typeof s === 'string' ? enc(s) : s);
    const line = (s) => out(s + '\r\n');

    function idle(on) {
      clearInterval(echo); echo = null;
      // the other device pings every 3 to 4 s while nothing is sent; we do the same so it sees us
      if (on && !st.stopped) echo = setInterval(() => { if (!tx && !rx && !need) line('ECHO REQ').catch(() => {}); }, 3000);
    }
    async function sendPacket(data, type) {
      if (st.stopped || tx) throw new Error('session is unavailable');
      const current = tx = { data, type, idx: 0, n: Math.ceil(data.length / 0x1000), tries: 0, rewinds: 0 };
      return new Promise((resolve, reject) => {
        current.done = resolve;
        current.fail = reject;
        current.timer = setTimeout(retryPkt, 2000);
        Promise.resolve().then(() => {
          if (tx === current && !st.stopped) return line('PKT ' + data.length);
        }).catch(error => { if (tx === current) cancelPacket(error); });
      });
    }
    function cancelPacket(error) {
      if (!tx) return;
      const current = tx;
      tx = null;
      clearTimeout(current.timer);
      current.fail(error);
    }
    function retryPkt() {
      if (!tx || st.stopped) return;
      if (++tx.tries >= 3) { const f = tx.fail; tx = null; line('CAN').catch(() => {}); f(new Error('The device did not respond. Check the connection and open the receiving screen before trying again.')); return; }
      line('PKT ' + tx.data.length).catch(() => {}); tx.timer = setTimeout(retryPkt, 2000);
    }
    async function sendChunk() {
      const current = tx;
      const i = current.idx, d = current.data.subarray(i * 0x1000, Math.min(current.data.length, (i + 1) * 0x1000));
      const p = new Uint8Array(12 + d.length);
      w32(p, 0, st.sid); p[4] = 0x54; p[5] = 0x43; p[6] = 0x50; p[7] = tx.type; p[8] = i; p[9] = 255 - i; w16(p, 10, crc16(d)); p.set(d, 12);
      const n = rnd4(), c = await crypt(n, key, p), all = new Uint8Array(4 + c.length);
      all.set(n, 0); all.set(c, 4);
      if (tx !== current || current.idx !== i || st.stopped) return;
      clearTimeout(tx.timer); tx.timer = setTimeout(() => { if (tx && ++tx.tries < 3) sendChunk().catch(() => {}); else if (tx) { const f = tx.fail; tx = null; f(new Error('The device stopped responding during the transfer. Check the connection and the device screen.')); } }, 5000);
      if (current.data === transfer?.gift || (transfer?.item && i === current.n - 1)) st.mayHaveReceived = true;
      await out(all);
    }
    function retryChunk() {
      if (++tx.tries >= 3) cancelPacket(new Error('The device could not receive part of the transfer. Check the connection and try again.'));
      else sendChunk().catch(fail);
    }
    function onAck() {
      if (!tx) return;
      tx.tries = 0;
      if (tx.started) tx.idx++;
      tx.started = true;
      if (transfer?.item) log('progress', { done: tx.idx, total: tx.n });
      if (tx.idx >= tx.n) { clearTimeout(tx.timer); const d = tx.done; tx = null; d(); return; }
      sendChunk().catch((e) => fail(e));
    }

    function answer(their) {
      const a = their.slice();
      if (opts.ghost) a.set(opts.ghost);
      w16(a, GHOST_SIZE, 0);                          // force_send_away
      w16(a, GHOST_SIZE + 2, ed);
      w32(a, GHOST_SIZE + 4, 0x504D5800 | ed);
      const characterId = opts.ghost ? u32(opts.ghost, 0) : u32(their, GHOST_SIZE + 8);
      w32(a, GHOST_SIZE + 8, (characterId ^ 0x5A5A0000 ^ ed) >>> 0);
      return writePlaydateFields(a, opts.playdateFields);
    }
    async function packet(d, type) {
      st.got++;
      if (release) return;
      if (transfer) {
        if (transfer.gift) await giftPacket(d, type);
        return;
      }
      if (specialFood) {
        if (st.phase === 'wait' && type === 0x35 && d.length === 2) {
          st.phase = 'food-request';
          foodTimeout = setTimeout(() => fail(new Error('Paradise did not send a Special Food request')), 20000);
          return;
        }
        if (st.phase === 'food-request' && type === 0x25 && d.length === SPECIAL_FOOD_REQUEST) {
          clearTimeout(foodTimeout);
          st.phase = 'send';
          await releaseDelay(150);
          await sendPacket(specialFood, 0x25);
          st.phase = 'food-confirm';
          log('sent', {});
          idle(true);
          foodTimeout = setTimeout(() => fail(new Error('Paradise did not confirm the Special Food transfer')), 45000);
          return;
        }
        if (st.phase === 'food-confirm' && type === 0x25 && d.length === 2) {
          st.result = u16(d, 0);
          finish();
          return;
        }
        if (st.phase !== 'done' && st.phase !== 'error') throw new Error('Unexpected packet. Open Special Food → Get Food on Paradise.');
        return;
      }
      if (type & 0x10) { log('packet', { kind: 'session' }); return; }
      if (d.length === PACKET_SIZE) {
        log('packet', { kind: 'data', ed: u32(d, GHOST_SIZE) >>> 16, playdate: d });
        st.phase = 'send';
        const a = answer(d);
        await new Promise((r) => setTimeout(r, 150));   // the other device also waits a moment before it answers
        await sendPacket(a, type & 15);
        st.phase = 'play'; log('sent', {}); idle(true);
        return;
      }
      if (d.length === 2) { log('packet', { kind: 'friendship', level: d[0] | d[1] << 8 }); return; }
      if (d.length === 4 && st.phase === 'play') {
        const result = d[0] | d[1] << 8, breed = !!(d[2] & 1);
        st.result = result; log('result', { result, breed });
        if (breed) {
          st.phase = 'breed-sync';
          transferTimeout = setTimeout(() => fail(new Error('The device did not finish the breeding prompt.')), 90000);
          await line(opts.breed ? 'BREED 1' : 'BREED 0');
          if (st.stopped) return;
          await line('SYNC 1');
          ownBreedSync = true;
          if (peerBreedSync) finish();
          return;
        }
        finish();
        return;
      }
      log('packet', { kind: 'other', n: d.length });
    }
    function finish() {
      if (st.phase === 'done' || st.stopped) return;
      st.phase = 'done';
      clearTimeout(foodTimeout);
      clearTimeout(transferTimeout);
      idle(false);
      const result = { result: st.result };
      if (peerBreedSync) result.breedingOffered = true;
      log('done', result);
    }
    function fail(e) {
      if (st.stopped || st.phase === 'error' || st.phase === 'done') return;
      clearTimeout(foodTimeout);
      clearTimeout(transferTimeout);
      idle(false);
      st.phase = 'error';
      cancelPacket(e);
      if (heartbeat) heartbeat(e);
      if (cooldown) cooldown(e);
      log('error', { text: e && e.message || String(e) });
    }

    function echoRound() {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => heartbeat(new Error(transfer ? 'The device stopped responding' : 'My Lab stopped responding')), 5000);
        heartbeat = error => {
          clearTimeout(timer);
          heartbeat = null;
          if (error) reject(error);
          else resolve();
        };
        Promise.resolve().then(() => {
          if (!st.stopped && heartbeat) return line('ECHO REQ');
        }).catch(error => heartbeat?.(error));
      });
    }

    function releaseDelay(ms) {
      if (st.stopped || st.phase === 'error') return Promise.reject(new Error('Session stopped'));
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { cooldown = null; resolve(); }, ms);
        cooldown = error => { clearTimeout(timer); cooldown = null; reject(error); };
      });
    }

    async function startTransfer() {
      if (st.phase !== 'wait' || st.stopped) return;
      if (transfer.gift) {
        st.phase = 'gift-session';
        transferTimeout = setTimeout(() => fail(new Error('Gift exchange timed out')), 90000);
        return;
      }
      st.phase = 'send';
      log('start', {});
      try {
        await sendPacket(transfer.item, 3);
        finish();
      } catch (e) { fail(e); }
    }

    async function giftPacket(data, type) {
      if (st.phase === 'gift-session' && (type & 0x10) && data.length === 2) {
        st.phase = 'gift-hello';
        log('start', {});
        return;
      }
      if (type & 0x10) return;
      if (st.phase === 'gift-select' && data.length === 2) {
        st.result = u16(data, 0);
        st.phase = 'gift-confirm';
        return;
      }
      if (st.phase !== 'gift-hello' || (data.length !== 4 && data.length !== 0)) return;
      st.phase = 'send';
      await releaseDelay(100);
      await sendPacket(Uint8Array.of(1, 0, 0, 0), 2);
      st.phase = 'gift-select';
      log('select', {});
    }

    async function sendReturnGift() {
      await releaseDelay(100);
      await sendPacket(transfer.gift, 2);
      log('sent', {});
      finish();
    }

    async function startRelease() {
      if (!release || st.phase !== 'wait' || st.stopped) return;
      st.phase = 'send';
      st.sid = u32(rnd4(), 0) || 1;
      const challenge = rnd4()[0];
      log('start', {});
      try {
        // Timing follows the native Neon trace at a 96 MHz emulated clock.
        await sendPacket(Uint8Array.of(challenge, challenge), 0x36);
        await releaseDelay(850);
        await sendPacket(release, 0x26);
        log('sent', {});
        await releaseDelay(2100);
        for (let i = 0; i < 6; i++) {
          await echoRound();
          await releaseDelay(i === 5 ? 1500 : 2100);
        }
        await sendPacket(new Uint8Array(2), 0x26);
        finish();
      } catch (e) { fail(e); }
    }

    async function chunk(c) {
      const decoded = await decodeChunk(c, key);
      if (!decoded.valid || (st.sid && !(decoded.type & 0x10) && decoded.sid !== st.sid)) {
        need = c.length;
        await line('NAK');
        if (!st.badKey && decoded.firstMagicByte !== 0x54) { st.badKey = true; log('error', { text: 'key' }); }
        return;
      }
      const { sid, type, index: idx, data: d } = decoded;
      if (idx !== rx.idx) { need = c.length; await line('ENQ ' + rx.idx); return; }
      if (!release && (type & 0x10)) st.sid = sid;
      rx.data.set(d, rx.off); rx.off += d.length; rx.idx++;
      const left = rx.n - rx.off;
      need = left > 0 ? 16 + Math.min(0x1000, left) : 0;
      await line('ACK');
      if (!left) { const r = rx; rx = null; packet(r.data, type).catch(fail); }
    }
    async function command(s) {
      // A physical My Lab can prefix its first ACK with a NUL byte.
      const w = s.replace(/^[\x00\s]+|[\x00\s]+$/g, '').split(/\s+/);
      if (!w[0]) return;
      if (w[0] === 'PKT') {
        const n = +w[1];
        if (transfer && (!transfer.gift || n > 4096 || !/^\d+$/.test(w[1]))) { await line('CAN'); return; }
        if (!(n >= (transfer?.gift ? 0 : 1) && n <= 0x100000)) return;
        if (st.phase === 'wait' && !st.started) { st.started = true; log('start', {}); }
        rx = { n, off: 0, idx: 0, data: new Uint8Array(n) };
        need = 16 + Math.min(0x1000, n);
        await line('ACK');
        return;
      }
      if (w[0] === 'ACK') { onAck(); return; }
      if (w[0] === 'NAK') {
        if (tx?.started) {
          if (transfer) retryChunk();
          else sendChunk().catch(fail);
        }
        return;
      }
      if (w[0] === 'ENQ') {
        const index = Number(w[1]);
        if (tx && Number.isInteger(index) && index >= 0 && index < tx.n) {
          if (transfer && ++tx.rewinds > tx.n * 3) {
            cancelPacket(new Error('Too many chunk retransmission requests'));
            return;
          }
          tx.idx = index; tx.started = true; sendChunk().catch(fail);
        }
        return;
      }
      if (w[0] === 'CAN') { fail(new Error('cancelled by the connected device')); return; }
      if (w[0] === 'ECHO') {
        if (w[1] === 'REQ') {
          await line('ECHO REP');
          if (transfer?.gift && st.phase === 'gift-confirm') {
            st.phase = 'send';
            void sendReturnGift().catch(fail);
          }
        }
        if (w[1] === 'REP') heartbeat?.();
        return;
      }
      if (w[0] === 'SYNC' && w[1] === '1' && st.phase === 'breed-sync') {
        peerBreedSync = true;
        if (ownBreedSync) finish();
      }
    }
    async function pump() {
      for (;;) {
        if (need) {
          if (buf.length < need) return;
          const c = buf.slice(0, need); buf = buf.slice(need); need = 0;
          await chunk(c);
          continue;
        }
        let j = -1;
        for (let i = 0; i + 1 < buf.length; i++) if (buf[i] === 13 && buf[i + 1] === 10) { j = i; break; }
        if (j < 0) { if (buf.length > 256) buf = buf.slice(buf.length - 64); return; }
        const s = new TextDecoder('latin1').decode(buf.subarray(0, j)); buf = buf.slice(j + 2);
        await command(s);
      }
    }
    return {
      state: st,
      ...(release ? { start: startRelease } : {}),
      ...(transfer ? { start: startTransfer } : {}),
      feed(bytes) {
        if (st.stopped) return queue;
        const b = new Uint8Array(buf.length + bytes.length); b.set(buf, 0); b.set(bytes, buf.length); buf = b;
        queue = queue.then(pump).catch(fail);
        return queue;
      },
      async stop() {
        const notify = (release || specialFood || (transfer && (rx || st.phase !== 'gift-session'))) &&
          st.phase !== 'wait' && st.phase !== 'done' && st.phase !== 'error';
        st.stopped = true;
        clearTimeout(foodTimeout);
        clearTimeout(transferTimeout);
        idle(false);
        const error = new Error('session stopped');
        cancelPacket(error);
        if (heartbeat) heartbeat(error);
        if (cooldown) cooldown(error);
        rx = null;
        if (notify) await line('CAN');
      },
    };
  }

  const GHOST_COMPOSITES = 0x600;
  const GHOST_SPRITES = 0x1d34;
  const GHOST_PLANET = 0x1b000;
  const PLANET_SPRITE = GHOST_PLANET + 0x200;
  const PLAYDATE_FIELDS = [
    ['visDeviceUid', 4, 4], ['visCharacterUid', 8, 4],
    ['visFriendship', 12, 2], ['visPreviousResult', 14, 2],
    ['visHunger', 16, 1], ['visHappiness', 17, 1], ['visLove', 18, 0],
  ];
  function playdateFields(packet, ghost, edition) {
    if (packet?.length !== PACKET_SIZE) return {
      visDeviceUid: (0x504D5800 | edition) >>> 0,
      visCharacterUid: (u32(ghost, 0) ^ 0x5A5A0000 ^ edition) >>> 0,
      visFriendship: 0, visPreviousResult: 0, visHunger: 3, visHappiness: 3, visLove: 0,
    };
    return Object.fromEntries(PLAYDATE_FIELDS.map(([key, offset, width]) => {
      const at = GHOST_SIZE + offset;
      return [key, width === 4 ? u32(packet, at) : width === 2 ? u16(packet, at) :
        width === 1 ? packet[at] : packet[at] & 1];
    }));
  }

  function writePlaydateFields(packet, fields) {
    if (!fields) return packet;
    for (const [key, offset, width] of PLAYDATE_FIELDS) {
      const value = fields[key];
      const max = width ? 2 ** (8 * width) - 1 : 1;
      if (!Number.isInteger(value) || value < 0 || value > max) throw new Error('invalid Playdate field: ' + key);
      const at = GHOST_SIZE + offset;
      if (width === 4) w32(packet, at, value);
      else if (width === 2) w16(packet, at, value);
      else packet[at] = width === 1 ? value : (packet[at] & ~1) | value;
    }
    return packet;
  }
  const GHOST_POSES = [20, 24];
  const alignWord = (n) => (n + 3) & ~3;
  function collectRomVisitors(ctx, core, { nativeAnimationFallback = false } = {}) {
    if (!ctx?.files?.[0]) return [];
    const pack = ctx.files[0], poses = core.paraLayers(pack), text = core.textTablesOf(ctx.rom);
    if (!poses || !text) return [];
    const groups = new Map();
    const namesFor = character => text.tabs.slice(0, 9).map(table =>
      core.txtWords(table, character.name).slice(0, 12));
    const visitors = core.characterSprites(ctx).map((character) => {
      const { group } = character;
      if (!groups.has(group)) {
        const frames = GHOST_POSES.map(count => Array(count).fill(null));
        groups.set(group, frames[0]); groups.set(group + 3, frames[1]);
      }
      const frames = [groups.get(group), groups.get(group + 3)];
      const sprites = Array.from({ length: 6 }, (_, i) => group + i);
      return { character, sprites, frames, names: namesFor(character), pack, entries: ctx.entries };
    });
    for (const frame of poses.frames) {
      const body = frame.find(layer => layer.type === 0 && groups.has(layer.img));
      const frames = groups.get(body?.img);
      if (frames && body.sub < frames.length && !frames[body.sub]) frames[body.sub] = frame;
    }
    const complete = visitors.filter(visitor => visitor.frames.every(frames => frames.every(Boolean)));
    if (nativeAnimationFallback || ctx.editionId !== 8) {
      // Expanded ROMs can reuse sprites or reorder groups. The native animation
      // identifies each layer even when a contiguous sprite group is unavailable.
      const resolved = new Set(complete.map(visitor => visitor.character.id));
      for (const character of core.charTable(pack)) {
        const { id, stage, field } = character;
        if (nativeAnimationFallback ? id < 1001 || id > 4999 || stage < 2 || stage > 5 || resolved.has(id) :
          id >= 9000 || field < 7 || field > 9 || stage < 3 || stage > 5) continue;
        const frames = GHOST_POSES.map((count, zoom) =>
          Array.from({ length: count }, (_, i) => poses.frameAt(54 * character.animation + (zoom ? 30 : 1) + i)));
        if (!frames.every(group => group.every(Boolean))) continue;
        const sprites = frames.flatMap(group => [0, 1, 15].map(type =>
          group[0].find(layer => layer.type === type)?.img));
        if (!sprites.every(sprite => ctx.entries[sprite])) continue;
        complete.push({ character, sprites, frames, names: namesFor(character), pack, entries: ctx.entries });
        resolved.add(id);
      }
    }
    return complete;
  }

  function ghostName(out, offset, text) {
    text.slice(0, 12).forEach((code, i) => w16(out, offset + 2 * i, code));
  }

  function packedLayerWord(pack, layer, bit, fallback) {
    if (!(layer.m & (1 << bit))) return fallback;
    let at = layer.offset + 2;
    for (let k = 0; k < bit; k++) if (layer.m & (1 << k)) at += 2;
    return pack[at] | pack[at + 1] << 8;
  }
  function writeRomPose(out, frame, pose, visitor, firstPart) {
    const start = GHOST_COMPOSITES + 110 * pose;
    for (const layer of frame) {
      const part = visitor.sprites.indexOf(layer.img, firstPart);
      const own = part >= firstPart && part < firstPart + 3;
      const slot = own ? part - firstPart : layer.type === 17 ? 4 : 3;
      const at = start + 22 * slot;
      if (out[at + 7]) continue;
      w16(out, at, own ? part : layer.img);
      w16(out, at + 2, layer.x);
      w16(out, at + 4, layer.y);
      w16(out, at + 6, 0x1000);
      w16(out, at + 10, packedLayerWord(visitor.pack, layer, 6, 64));
      w16(out, at + 12, layer.sub);
      w16(out, at + 20, layer.type);
    }
  }

  function wordSum(bytes, start, end) {
    let sum = 0;
    for (let at = start; at + 4 <= end; at += 4) sum = (sum + u32(bytes, at)) >>> 0;
    return sum;
  }

  function buildRomGhost(visitor, core) {
    const { character, sprites, frames, entries, names } = visitor;
    const out = new Uint8Array(GHOST_SIZE);
    const { id, stage, field, rank, flags } = character;
    // Live Paradise packets use the generic adult definition while retaining the actual species ID.
    w16(out, 0x0c, stage === 5 ? 4017 : id);
    w16(out, 0x0e, id);
    out[0x10] = 0xff;
    names.forEach((codes, slot) => ghostName(out, 0x12 + 26 * slot, codes));
    w16(out, 0xfc, stage); w16(out, 0xfe, rank);
    w16(out, 0x100, field); w16(out, 0x102, flags);
    w16(out, 0x10a, id);
    frames[0].forEach((frame, i) => writeRomPose(out, frame, i + 1, visitor, 0));
    frames[1].forEach((frame, i) => writeRomPose(out, frame, i + 30, visitor, 3));

    let end = GHOST_SPRITES;
    for (let part = 0; part < 6; part++) {
      const sprite = entries[sprites[part]];
      const length = alignWord(sprite.length);
      if (sprite.length < 24 || end + length > GHOST_PLANET) throw new Error('character sprites do not fit the Playdate packet');
      const at = 0x110 + 8 * part;
      w32(out, at, end); w32(out, at + 4, length);
      out.set(sprite, end);
      end += length;
      if (part === 0 || part === 2) {
        const h = core.spriteHeader(sprite);
        if (h.bpp !== 2 || h.palOffset + 32 > sprite.length) throw new Error('unsupported character palette');
        out.set(sprite.subarray(h.palOffset, h.palOffset + 32), part === 0 ? 0x140 : 0x160);
      }
    }
    w32(out, 0x10c, end);
    writeGhostChecksum(out, ghostParts(out));
    return out;
  }

  const EYE_PARTS = [1, 4];
  function ghostParts(ghost) {
    if ((ghost.length !== GHOST_SIZE && ghost.length !== GHOST_PLANET) || (u32(ghost, 8) & 3)) return null;
    const parts = [];
    for (let part = 0; part < 6; part++) {
      const entry = 0x110 + 8 * part;
      const start = u32(ghost, entry), length = u32(ghost, entry + 4);
      if (!start && !length) { parts.push(null); continue; }
      if (start < GHOST_SPRITES || length < 24 || start + length > GHOST_PLANET) return null;
      parts.push({ start, length, bytes: ghost.subarray(start, start + length) });
    }
    return parts;
  }

  function ghostSpriteGeometry(bytes, core) {
    if (!bytes || bytes.length < 24) return null;
    const h = core.spriteHeader(bytes);
    if (h.bpp !== 2 || !h.iw || !h.ih || h.palOffset + 32 > bytes.length) return null;
    return { width: h.sw * h.iw, height: h.sh * h.ih, frames: Math.floor(h.numSprites / (h.iw * h.ih)) };
  }

  function ghostAppearanceOptions(ghost, core) {
    const parts = ghostParts(ghost);
    if (!parts) return { tint: false, eyes: null };
    const body = parts[0] || parts[3];
    const tint = !!(body && ghostSpriteGeometry(body.bytes, core));
    const eyes = EYE_PARTS.map(part => ghostSpriteGeometry(parts[part]?.bytes, core));
    if (!eyes.every(Boolean)) return { tint, eyes: null };
    const required = [0, 0];
    for (let pose = 0; pose < 54; pose++) {
      const zoom = pose >= 30 ? 1 : 0, at = GHOST_COMPOSITES + 110 * pose + 22;
      if (u16(ghost, at) === EYE_PARTS[zoom]) required[zoom] = Math.max(required[zoom], u16(ghost, at + 12) + 1);
    }
    if (!required.every((frames, zoom) => frames > 0 && frames <= eyes[zoom].frames)) return { tint, eyes: null };
    return {
      tint, eyes: { stage: u16(ghost, 0xfc), sheets: eyes.map((eye, zoom) => ({ ...eye, frames: required[zoom] })) },
    };
  }

  function romEyes(visitor, target, core) {
    if (!target || visitor.character.stage !== target.stage) return null;
    const sprites = EYE_PARTS.map(part => visitor.entries[visitor.sprites[part]]);
    const compatible = sprites.every((sprite, zoom) => {
      const h = ghostSpriteGeometry(sprite, core), want = target.sheets[zoom];
      return h && h.width === want.width && h.height === want.height && h.frames >= want.frames;
    });
    return compatible ? { id: visitor.character.id, sprites } : null;
  }

  function ghostChecksum(ghost, parts) {
    let sum = (wordSum(ghost, 8, 0x180) + wordSum(ghost, GHOST_COMPOSITES, GHOST_SPRITES)) >>> 0;
    for (const part of parts) if (part) sum = (sum + wordSum(ghost, part.start, part.start + part.length)) >>> 0;
    return sum;
  }

  function verifyGhost(ghost) {
    const parts = ghostParts(ghost);
    const end = parts && u32(ghost, 0x10c);
    if (!parts || !parts[0] || !parts[3] || end < GHOST_SPRITES || end > GHOST_PLANET) return false;
    const sorted = parts.filter(Boolean).sort((a, b) => a.start - b.start);
    if (sorted.some(({ start, length }, i) => ((start | length) & 3) || start + length > end ||
        (i && start < sorted[i - 1].start + sorted[i - 1].length))) return false;
    const sum = ghostChecksum(ghost, parts);
    return sum === u32(ghost, 0) && ((sum + u32(ghost, 4)) >>> 0) === 0;
  }

  function writeGhostChecksum(ghost, parts) {
    const sum = ghostChecksum(ghost, parts);
    w32(ghost, 0, sum); w32(ghost, 4, -sum);
  }

  function prepareUnlockGhost(ghost, edition) {
    const field = ED[edition];
    if (!field || field > 6 || !ghost || !verifyGhost(ghost) || u16(ghost, 0xfc) !== 3 || u16(ghost, 0x100) !== field)
      throw new Error('Choose the matching Kid visitor for this edition.');
    const copy = ghost.slice(), id = u16(ghost, 0x0e);
    // Later kids use the shared visitor definition on older recipients.
    w16(copy, 0x0c, field <= 3 ? id : 4017);
    w16(copy, 0x10a, field <= 3 ? 0 : id);
    writeGhostChecksum(copy, ghostParts(copy));
    return copy;
  }

  function releaseSprite(sprite, core) {
    const h = core.spriteHeader(sprite);
    const count = h.numSprites;
    const pixels = h.sw * h.sh;
    const compression = h.flags & 0x68;
    const xor = h.flags & 0x80 ? 0x53 : 0;
    const cellBytes = Math.ceil(pixels / 8) * 4;
    const limit = Math.min(h.dataLength, sprite.length);
    const tableEnd = h.pixOffset + (compression ? 8 * count : Math.ceil(pixels / 2) * count);
    if (h.bpp !== 2 || !count || !pixels || pixels * count > 0x1000000 ||
        h.palOffset < 24 || h.palOffset + 32 * Math.max(1, h.numPal) > h.pixOffset || tableEnd > limit ||
        ![0, 0x08, 0x20, 0x40].includes(compression)) throw new Error('invalid Lab Invite sprite');
    let transcode = compression === 8;
    if (compression) {
      for (let i = 0; i < count; i++) {
        const at = h.pixOffset + 8 * i, address = u32(sprite, at);
        const start = h.pixOffset + (address & 0x7fffffff), length = u32(sprite, at + 4);
        if (start < tableEnd || start + (address >>> 31 ? cellBytes : length) > limit)
          throw new Error('invalid Lab Invite sprite cell');
        if (compression === 0x20 && xor && !(address >>> 31) && length >= core.LEGACY_LZ4_TAG.length &&
            core.LEGACY_LZ4_TAG.every((value, index) => (sprite[start + index] ^ xor) === value)) transcode = true;
      }
    }
    if (!transcode) {
      if (h.dataLength === limit) return sprite;
      const out = Uint8Array.from(sprite);
      w32(out, 0, limit);
      return out;
    }
    const cells = core.spriteDecode(sprite, 0, true).cells.map(indices => {
      const raw = new Uint8Array(cellBytes);
      for (let i = 0; i < indices.length; i++) raw[i >> 1] |= indices[i] << ((i & 1) * 4);
      const encoded = core.rleEncode(raw);
      return (encoded.length < raw.length ? encoded : raw).map(byte => byte ^ xor);
    });
    const out = new Uint8Array(cells.reduce((size, cell) => size + cell.length, tableEnd));
    out.set(sprite.subarray(0, h.pixOffset));
    out[4] = (h.flags & ~0x68) | 0x20;
    w32(out, 0, out.length);
    let offset = tableEnd;
    for (const [i, cell] of cells.entries()) {
      w32(out, h.pixOffset + 8 * i, (offset - h.pixOffset) | (cell.length === cellBytes ? 0x80000000 : 0));
      w32(out, h.pixOffset + 8 * i + 4, cell.length);
      out.set(cell, offset);
      offset += cell.length;
    }
    return out;
  }

  function buildLabRelease(input, core) {
    if (![GHOST_SIZE, PACKET_SIZE].includes(input?.length)) throw new Error('choose a ghost or Playdate character');
    const ghost = input.subarray(0, GHOST_SIZE);
    if (u16(ghost, 0xfc) !== 5 || !u16(ghost, 0x10a)) throw new Error('Lab Invite needs an adult Tama');
    const parts = ghostParts(ghost);
    const end = u32(ghost, 0x10c);
    if (!parts || !parts[0] || !parts[3] || end > GHOST_PLANET ||
        parts.some(part => part && ((part.start | part.length) & 3 || part.start + part.length > end)) ||
        ((u32(ghost, 0) + u32(ghost, 4)) >>> 0) !== 0) throw new Error('invalid Lab Invite ghost');
    const sorted = parts.filter(Boolean).sort((a, b) => a.start - b.start);
    if (sorted.some((part, i) => i && part.start < sorted[i - 1].start + sorted[i - 1].length))
      throw new Error('overlapping Lab Invite sprite ranges');
    const out = new Uint8Array(GHOST_SIZE);
    out.set(ghost.subarray(0, GHOST_SPRITES));
    // Shared effects live in the receiver's archive. Translate the sender's
    // indices to the same effects in Neon, leaving the six bundled layers alone.
    for (let at = GHOST_COMPOSITES; at < GHOST_SPRITES; at += 22) {
      if (u16(out, at) < 6 || !u16(out, at + 6)) continue;
      const type = u16(out, at + 20);
      if (type === 16) w16(out, at, 222);
      if (type === 17) w16(out, at, at < GHOST_COMPOSITES + 30 * 110 ? 224 : 223);
    }
    let offset = GHOST_SPRITES;
    for (const [index, part] of parts.entries()) {
      if (!part) continue;
      const sprite = releaseSprite(part.bytes, core);
      const length = alignWord(sprite.length);
      if (offset + length > GHOST_PLANET) throw new Error('character sprites do not fit the Lab Invite packet');
      out.set(sprite, offset);
      w32(out, 0x110 + index * 8, offset);
      w32(out, 0x114 + index * 8, length);
      offset += length;
    }
    w32(out, 0x10c, offset);
    writeGhostChecksum(out, ghostParts(out));
    return out.subarray(0, GHOST_PLANET);
  }

  function editGhostAppearance(original, { color, palette, eyes }) {
    if (color === undefined && !eyes) return original;
    const parts = ghostParts(original);
    if (!parts) throw new Error('invalid Playdate sprite table');
    const out = Uint8Array.from(original);

    if (eyes) {
      const sprites = parts.map((part, index) => index === 1 ? eyes.sprites[0] : index === 4 ? eyes.sprites[1] : part?.bytes);
      const end = sprites.reduce((at, bytes) => at + (bytes ? alignWord(bytes.length) : 0), GHOST_SPRITES);
      if (end > GHOST_PLANET) throw new Error('eye sprites do not fit the Playdate packet');
      const oldEnd = Math.max(GHOST_SPRITES, ...parts.filter(Boolean).map(part => part.start + part.length));
      out.fill(0, GHOST_SPRITES, Math.max(end, oldEnd));
      let offset = GHOST_SPRITES;
      sprites.forEach((sprite, part) => {
        const at = 0x110 + part * 8, length = sprite ? alignWord(sprite.length) : 0;
        w32(out, at, sprite ? offset : 0); w32(out, at + 4, length);
        if (sprite) out.set(sprite, offset);
        offset += length;
      });
      w16(out, 0x0e, eyes.id);
      w32(out, 0x10c, end);
    }

    if (color !== undefined) {
      if (!Number.isInteger(color) || color < 0 || color > 15 || palette?.length !== 512) throw new Error('invalid ROM palette');
      out[0x10] = color;
      // Eyes carry their own palette. Body and mouth recolor the six designated entries only.
      for (const base of [0x140, 0x160]) for (let entry = 2; entry <= 7; entry++) {
        const at = base + entry * 2;
        if (u16(out, at)) w16(out, at, u16(palette, color * 32 + entry * 2));
      }
    }
    writeGhostChecksum(out, ghostParts(out));
    return out;
  }

  function setPlanetNameAndChecksum(out, core) {
    const size = u32(out, GHOST_PLANET + 12);
    if (u32(out, GHOST_PLANET + 8) !== 0x54485353 || size < 0x216 || size > 0x5000 ||
        size % 4 || GHOST_PLANET + size > out.length) return false;
    const checksum = wordSum(out, PLANET_SPRITE, GHOST_PLANET + size);
    w32(out, GHOST_PLANET, checksum); w32(out, GHOST_PLANET + 4, ~checksum);
    const label = Array.from('PARALAB', c => core.TXT_ENC[c]);
    for (let slot = 0; slot < 9; slot++) {
      const at = GHOST_PLANET + 16 + 26 * slot;
      out.fill(0, at, at + 26);
      ghostName(out, at, label);
    }
    return true;
  }

  function writeRomGhostPlanet(out, portrait, core) {
    const palette = new Map(), indices = new Uint8Array(128 * 128);
    const scale = Math.max(1, Math.min(2, Math.floor(128 / Math.max(portrait.w, portrait.h))));
    const width = Math.min(128, portrait.w * scale), height = Math.min(128, portrait.h * scale);
    const x0 = (128 - width) >> 1, y0 = (128 - height) >> 1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const pixel = (Math.floor(y / scale) * portrait.w + Math.floor(x / scale)) * 4;
      if (!portrait.data[pixel + 3]) continue;
      const color = ((portrait.data[pixel] >> 3) << 11) | ((portrait.data[pixel + 1] >> 2) << 5) | (portrait.data[pixel + 2] >> 3);
      if (!palette.has(color)) {
        if (palette.size === 255) throw new Error('portrait exceeds the Playdate image palette');
        palette.set(color, palette.size + 1);
      }
      indices[(y + y0) * 128 + x + x0] = palette.get(color);
    }
    const encoded = core.rleEncode(indices);
    const dataOffset = 24 + 512;
    const size = Math.ceil((0x200 + dataOffset + 8 + encoded.length) / 0x1000) * 0x1000;
    if (GHOST_PLANET + size > GHOST_SIZE) throw new Error('Playdate image is too large');
    out.fill(0xff, GHOST_PLANET, GHOST_SIZE);
    out.fill(0, GHOST_PLANET, GHOST_PLANET + size);
    const sprite = out.subarray(PLANET_SPRITE, GHOST_PLANET + size);
    sprite.set([0x27, 3, 1, 0, 128, 128, 0, 0, 1, 1, 0x11, 1], 4);
    w16(sprite, 18, 24); w16(sprite, 20, dataOffset);
    for (const [color, index] of palette) w16(sprite, 24 + index * 2, color);
    w32(sprite, dataOffset, 8); w32(sprite, dataOffset + 4, encoded.length);
    sprite.set(encoded, dataOffset + 8);
    w32(out, GHOST_PLANET + 8, 0x54485353); w32(out, GHOST_PLANET + 12, size);
    setPlanetNameAndChecksum(out, core);
  }

  const api = {
    ED, GHOST_SIZE, PACKET_SIZE, SPECIAL_FOOD_PAYLOAD, createVisitor, createLabRelease, buildLabRelease,
    checkSpecialFood, readSpecialFood, buildSpecialFood, createSpecialFood, createGift, createLabItem, createInspector, parseKey, crypt, crc16,
    collectRomVisitors, buildRomGhost, writeRomGhostPlanet, setPlanetNameAndChecksum, verifyGhost, prepareUnlockGhost,
    PLAYDATE_FIELDS, playdateFields, writePlaydateFields,
    ghostAppearanceOptions, romEyes, editGhostAppearance,
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ParaLabVisit = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* My Lab U2 archives, Garden records and rotating APPDATA pages. */
(function (root) {
'use strict';
const SIZE = 0x1000000, BOOT_ASSETS = 0x51000, MAIN_ASSETS = 0x211000;
const GARDEN = 0xD19000, RECORD_SIZE = 0x1B000, SLOTS = 6;
const SAVE = 0xDFB000, PAGE = 0x1000, PAGES = 5, ROSTER_COUNT = 157;
const DEVICE_SAVE_FIRST = 0xCA1000, DEVICE_SAVE_END = SAVE + PAGES * PAGE;
const POINTS = 0x80, LEVEL = 0x8A, ENCOUNTERS = 0x280;
const BACKUP_MAGIC = 'PLMLSAVE', BACKUP_SIZE = 12 + PAGE;
const SLOT_GARDEN_FIRST = 0xD19000, SLOT_GARDEN_SIZE = 6 * 0x1B000;
const DEVICE_HEADER = 16, DEVICE_BACKUP_SIZE = DEVICE_HEADER + DEVICE_SAVE_END - DEVICE_SAVE_FIRST + 4;
const UPDATE_NAME = 'MLTUPD.BIN', UPDATE_HEADER = 0x100, UPDATE_MAX = UPDATE_HEADER + 0xD00000;
const u16 = (b, o) => b[o] | b[o + 1] << 8;
const view = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const u32 = (b, o) => (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) >>> 0;
const tag = (b, o, n) => String.fromCharCode(...b.subarray(o, o + n));
// My Lab tags start with PLML. ParaLab 0.2.178 and earlier wrote PXML; reads accept both.
const labTag = (bytes, offset) => { const text = tag(bytes, offset, 8); return text.startsWith('PXML') ? 'PLML' + text.slice(4) : text; };

// Check the container fields independently of the device's keyed authentication.
function inspectUpdate(bytes) {
  if (tag(bytes, 0, 8) !== 'BTPUPPKG') throw new Error('Expected a My Lab SD update package (BTPUPPKG)');
  if (bytes.length < UPDATE_HEADER + 0x2000 || bytes.length > UPDATE_MAX ||
      u32(bytes, 8) !== 0x00010100 || u32(bytes, 0x0C) !== 1) {
    throw new Error('Unsupported My Lab update header');
  }
  const size = u32(bytes, 0x1C);
  if (u32(bytes, 0x18) !== UPDATE_HEADER || size % 0x1000 || size !== bytes.length - UPDATE_HEADER ||
      u32(bytes, 0x20) !== 0x60100000 || u32(bytes, 0x24) !== 0x60101000 ||
      u32(bytes, 0x28) !== size - 0x1000) throw new Error('Invalid My Lab update layout');
  let sum = 0;
  for (let offset = 0; offset < UPDATE_HEADER; offset++) {
    if ((offset >= 0x10 && offset < 0x18) || (offset >= 0x4C && offset < 0x6C)) continue;
    sum += bytes[offset];
  }
  if (u32(bytes, 0x10) !== sum || u32(bytes, 0x14) !== (-sum >>> 0)) {
    throw new Error('My Lab update header checksum mismatch');
  }
  if (bytes.subarray(0x4C, 0x6C).every(byte => byte === 0) ||
      bytes.subarray(0x4C, 0x6C).every(byte => byte === 0xFF)) {
    throw new Error('My Lab update authentication tag missing');
  }
  return { size };
}

function hasMyLabLayout(rom) {
  return rom.length === SIZE && tag(rom, 0, 8) === 'SONIXDEV' &&
    u32(rom, 0x1F8) === 0x5A5A0033 && tag(rom, 0x186A40, 8) === 'SONIXDEV' &&
    tag(rom, 0x18B7B3, 21) === 'PSID_YD03_MYLAB_CHARA';
}

function isMyLab(rom) {
  return hasMyLabLayout(rom) && u32(rom, 0x10) === 0x60001000 && u32(rom, 0x14) === 0x10000;
}

function isFlashImage(rom, core) {
  if (!hasMyLabLayout(rom)) return false;
  const menu = 0x37000, rescue = 0xFF0000, table = 0xFFE000;
  const nativeVersion = labTag(rom, 0x19D100);
  const settingsEntry = nativeVersion === 'PLMLAB01' && u32(rom, 0x148CDA) === 0xF9C1F054;
  const computerEntry = nativeVersion === 'PLMLAB02' && u32(rom, 0x147548) === 0xFD8AF055;
  const native = (settingsEntry || computerEntry) && isMyLab(rom) && u32(rom, 8) === 0x13 &&
    u32(rom, 0x17CA8C) === 0x1008C001 && u32(rom, 0x19D1A4) === 0x7FFE;
  const bootMenu = u32(rom, 8) === 0x12 && u32(rom, 0x10) === 0x60000000 + menu;
  const length = u32(rom, native ? 0x19D108 : 0x14);
  const crc = u32(rom, native ? 0x19D10C : 0x24);
  return (native || bootMenu) && length > 0 && length <= 0xE000 && length % 0x1000 === 0 &&
    u32(rom, menu + 0x140) === 0x444C4546 && u32(rom, menu + 0x160) === 0x36000 &&
    crc === core.crc32(rom.subarray(menu, menu + length)) &&
    tag(rom, table, 8) === 'SONIXDEV' && u32(rom, table + 8) === 0x12 &&
    u32(rom, table + 0x10) === 0x60000000 + rescue && u32(rom, table + 0x14) === table - rescue &&
    u32(rom, table + 0x24) === core.crc32(rom.subarray(rescue, table));
}

const PARADISE_PORT_MARKER_OFFSET = 0x19D100;
function hasParadisePortMarker(rom) {
  return labTag(rom, PARADISE_PORT_MARKER_OFFSET) === 'PLMLABP1';
}

function hasParadisePortBoot(header, marker) {
  return header.length >= 0x18 && tag(header, 0, 8) === 'SONIXDEV' &&
    u32(header, 8) === 0x12 && u32(header, 0x10) === 0x60037000 &&
    labTag(marker, 0) === 'PLMLABP1';
}

function isParadiseFlashImage(rom, core) {
  return hasParadisePortMarker(rom) &&
    u32(rom, 0x10) === 0x60037000 && isFlashImage(rom, core);
}

const PARADISE_BACKUP_OFFSET = 0xFFF000;
const PARADISE_BACKUP_LENGTH = 52;
const LCD_COLOR_OFFSET = 0x47000;
function hasLcdColorRecord(bytes) {
  return bytes.length >= 12 && tag(bytes, 0, 4) === 'COL1' &&
    u32(bytes, 8) === (~u32(bytes, 4) >>> 0);
}
function paradiseBackupRecord(bytes) {
  return bytes.length >= PARADISE_BACKUP_LENGTH && labTag(bytes, 0) === 'PLMLPB01' ?
    { bootCrc: u32(bytes, 8), sha256: bytes.subarray(12, 44), editionOffset: u32(bytes, 44), editionCrc: u32(bytes, 48) } : null;
}

function readArchive(rom, base, count, core) {
  const length = u32(rom, base + 8), end = base + 16 + length;
  if (tag(rom, base, 4) !== 'ARC2' || u32(rom, base + 12) !== count ||
      length < 16 * count || end > rom.length) throw new Error('Invalid My Lab asset archive');
  const archive = core.arcParse(rom, base);
  if (archive.chk !== core.arcChecksum(rom, base, length)) throw new Error('My Lab asset checksum mismatch');
  let previousEnd = 16 + 16 * count;
  for (const entry of archive.ents) {
    if (entry.flags || entry.offset < previousEnd || entry.ulen > entry.clen ||
        entry.offset + entry.clen > 16 + length) throw new Error('Invalid My Lab archive entry');
    previousEnd = entry.offset + entry.clen;
  }
  const pack = archive.ents[1];
  const bytes = rom.subarray(base + pack.offset, base + pack.offset + pack.ulen);
  const first = u32(bytes, 0);
  if (!first || first % 4 || first > bytes.length) throw new Error('Invalid My Lab sprite index');
  let previous = first - 1;
  for (let i = 0; i < first; i += 4) {
    const offset = u32(bytes, i);
    if (offset < previous + (i ? 24 : 1) || offset + 24 > bytes.length) throw new Error('Invalid My Lab sprite entry');
    previous = offset;
  }
  return { entries: core.packSplit(bytes), data: rom.subarray(base + archive.ents[0].offset, base + archive.ents[0].offset + archive.ents[0].ulen) };
}

// Keep the stock sprite offsets. The ROM may reference other archive members directly.
function sheetChanges(visitor, sheet, core) {
  const changes = new Map();
  core.groupFromSheet(sheet).forEach((frames, part) => {
    const index = visitor.sprites[part], original = visitor.entries[index];
    const current = core.spriteDecode(original).subs;
    if (frames.length === current.length && frames.every((f, i) => core.sameImage(f, current[i]))) return;
    changes.set(index, encodeSpriteSlot(original, frames, core, core.partOptions(part)));
  });
  return changes;
}

function encodeSpriteSlot(original, frames, core, options) {
  const encoded = core.spriteEncode(original, frames, options);
  if (encoded.length > original.length) throw new Error('Sprite needs ' + encoded.length + ' bytes. Its ROM slot holds ' + original.length + '.');
  const slot = new Uint8Array(original.length);
  slot.set(encoded);
  return slot;
}

function applySpriteChanges(image, changes, core, bootChanges = new Map()) {
  if (!changes.size && !bootChanges.size) return image;
  const out = new Uint8Array(image);
  for (const [base, edits] of [[BOOT_ASSETS, bootChanges], [MAIN_ASSETS, changes]]) {
    if (!edits.size) continue;
    const archive = core.arcParse(image, base);
    const pack = archive.ents[1], start = base + pack.offset;
    const count = u32(image, start) / 4;
    for (const [index, entry] of edits) {
      if (!Number.isInteger(index) || index < 0 || index >= count) throw new Error('Invalid My Lab sprite index');
      const offset = u32(image, start + index * 4);
      const end = index + 1 === count ? pack.ulen : u32(image, start + (index + 1) * 4);
      const target = image.subarray(start + offset, start + end);
      if (entry.length !== target.length ||
          !entry.subarray(6, 14).every((value, i) => value === target[i + 6])) {
        throw new Error('My Lab sprite ' + index + ' no longer matches its ROM slot');
      }
      out.set(entry, start + offset);
    }
    view(out).setUint32(base + 4, core.arcChecksum(out, base, archive.length), true);
  }
  return out;
}

function collectCharacters(pack, entries, text, core, records = core.charTable(pack)) {
  const poses = core.paraLayers(pack);
  const characters = new Map();
  if (!poses || !text) return characters;
  for (const character of records) {
    if (character.stage !== 5 || character.field < 1 || character.field > 9 ||
        character.id < 4000 || character.id >= 5000) continue;
    const frames = [20, 24].map((count, zoom) =>
      Array.from({ length: count }, (_, i) => poses.frameAt(54 * character.animation + (zoom ? 30 : 1) + i)));
    if (!frames.every(group => group.every(Boolean))) continue;
    const sprites = frames.flatMap(group => [0, 1, 15].map(type => group[0].find(layer => layer.type === type)?.img));
    if (!sprites.every(index => entries[index])) continue;
    const names = text.map(table => core.txtWords(table, character.name));
    characters.set(character.id, { character, sprites, frames, names, pack, entries });
  }
  return characters;
}

function openRom(rom, core, visit) {
  const flashImage = isFlashImage(rom, core);
  if (!flashImage && !isMyLab(rom)) return null;
  const boot = readArchive(rom, BOOT_ASSETS, 3, core);
  const main = readArchive(rom, MAIN_ASSETS, 24, core);
  const pack = main.data;
  const records = core.charTable(pack);
  const textOffset = MAIN_ASSETS + core.arcParse(rom, MAIN_ASSETS).ents[2].offset;
  const textCount = u32(rom, textOffset + 12);
  const text = textCount === 9 ? core.textTablesOf(rom, MAIN_ASSETS)?.tabs : null;
  const characters = collectCharacters(pack, main.entries, text, core, records);
  const menu = readMenu(rom, core, flashImage);
  return { rom, archives: [boot.entries, main.entries], ...readSaveRegion(rom.subarray(DEVICE_SAVE_FIRST, DEVICE_SAVE_END), visit), menu, text, characters,
    flashImage: flashImage ? rom : null };
}

function readMenu(rom, core, flashImage) {
  const marker = labTag(rom, 0x19D100), address = 0x37000;
  const knownNative = isMyLab(rom) && (
    (marker === 'PLMLAB02' && u32(rom, 0x147548) === 0xFD8AF055) ||
    (marker === 'PLMLAB01' && u32(rom, 0x148CDA) === 0xF9C1F054));
  const bootMenu = flashImage && !isMyLab(rom);
  const size = knownNative ? u32(rom, 0x19D108) : bootMenu ? u32(rom, 0x14) : 0;
  const crc = u32(rom, knownNative ? 0x19D10C : 0x24);
  const valid = size > 0 && size <= 0xE000 && size % PAGE === 0 &&
    u32(rom, address + 0x140) === 0x444C4546 && core.crc32(rom.subarray(address, address + size)) === crc;
  const mode = knownNative ? (marker === 'PLMLAB02' ? 'computer' : 'settings')
    : bootMenu ? (marker === 'PLMLABP1' ? 'paradise' : 'boot') : 'stock';
  const rowBase = mode === 'computer' && valid ? 0x19D180 : 0x1897B4;
  const rows = Array.from({ length: rowBase === 0x19D180 ? 5 : 4 }, (_, i) => u32(rom, rowBase + 8 * i));
  return { mode, size, valid, rows };
}

const blank = bytes => bytes.every(byte => byte === 0xFF) || bytes.every(byte => byte === 0);

function readSlot(record, slot, visit) {
  if (blank(record)) return { slot, status: 'empty' };
  const bytes = new Uint8Array(visit.GHOST_SIZE).fill(0xFF);
  bytes.set(record);
  const id = u16(bytes, 0x10A);
  if (u32(bytes, 0x10C) > RECORD_SIZE || !id || u16(bytes, 0xFC) !== 5 || !visit.verifyGhost(bytes))
    return { slot, status: 'unreadable' };
  return { slot, status: 'ready', id, bytes };
}

function validPage(page, visit) {
  return page.length === PAGE && (u16(page, 0) ^ u16(page, 2)) === 0xFFFF &&
    u16(page, 0) === visit.crc16(page.subarray(4));
}
function appPages(region, visit) {
  return Array.from({ length: PAGES }, (_, index) => {
    const bytes = region.subarray(index * PAGE, (index + 1) * PAGE);
    const valid = validPage(bytes, visit);
    return { index, bytes, status: valid ? 'ready' : blank(bytes) ? 'empty' : 'unreadable', sequence: valid ? u32(bytes, 4) : null };
  });
}
function latestPage(pages) {
  return pages.reduce((best, page) =>
    page.sequence !== null && (!best || page.sequence > best.sequence) ? page : best, null);
}

function readSaveRegion(data, visit) {
  const start = GARDEN - DEVICE_SAVE_FIRST;
  const slots = Array.from({ length: SLOTS }, (_, slot) =>
    readSlot(data.subarray(start + slot * RECORD_SIZE, start + (slot + 1) * RECORD_SIZE), slot, visit));
  const pages = appPages(data.subarray(SAVE - DEVICE_SAVE_FIRST), visit);
  return { data, slots, pages, latest: latestPage(pages) };
}

function saveRecoveryPending(slots, garden, visit) {
  if (labTag(slots, 0) === 'PLMLSV01' &&
      u32(slots, 0x1000) === 0x4A534C4D && u32(slots, 0x1004) === (~0x4A534C4D >>> 0)) return true;
  return u32(garden, 4) === 0x4A474C4D && validPage(garden, visit);
}

function gardenEyeLayers(bytes) {
  return [1, 4].map(part => {
    const at = 0x110 + part * 8, start = u32(bytes, at);
    return bytes.subarray(start, start + u32(bytes, at + 4));
  });
}
function gardenAppearance(source, body, eyes, color, palette, core, visit, defaultPalettes) {
  const base = body ? visit.buildRomGhost(body, core) : source;
  if (body && !eyes) {
    const sprites = gardenEyeLayers(source), native = gardenEyeLayers(base);
    if (u16(source, 0x0e) !== u16(base, 0x0e) ||
        sprites.some((sprite, i) => sprite.length !== native[i].length || !sprite.every((byte, j) => byte === native[i][j]))) {
      const resident = { character: { stage: u16(source, 0xfc), id: u16(source, 0x0e) },
        entries: sprites, sprites: [0, 0, 0, 0, 1] };
      eyes = visit.romEyes(resident, visit.ghostAppearanceOptions(base, core).eyes, core);
      if (!eyes) throw new Error('These eyes do not fit this body. Choose compatible eyes or use the body default.');
    }
  }
  const tint = color;
  const edited = visit.editGhostAppearance(base, {
    eyes, palette, color: tint !== null && tint < 16 ? tint : undefined,
  });
  const end = u32(edited, 0x10c);
  const bytes = Uint8Array.from(source);
  bytes.set(edited.subarray(0, end));
  if (body) {
    // Preserve the resident's origin and opaque slot fields, as the device editor does.
    for (const [start, end] of [[8, 12], [0x104, 0x10a], [0x180, 0x600]])
      bytes.set(source.subarray(start, end), start);
  }
  if (body && color === null) bytes.set(source.subarray(0x140, 0x180), 0x140);
  if (color === 255 && defaultPalettes) bytes.set(defaultPalettes, 0x140);
  else if (color === 255) {
    for (const [part, dest] of [[0, 0x140], [2, 0x160]]) {
      const start = u32(bytes, 0x110 + part * 8);
      const offset = start + u16(bytes, start + 18);
      bytes.set(bytes.subarray(offset, offset + 32), dest);
    }
  }
  bytes[0x10] = color ?? source[0x10];
  let sum = 0;
  for (let i = 8; i < end; i += 4) sum = (sum + u32(bytes, i)) >>> 0;
  view(bytes).setUint32(0, sum, true);
  view(bytes).setUint32(4, -sum, true);
  if (!visit.verifyGhost(bytes)) throw new Error('Garden preview checksum mismatch');
  return bytes;
}
function editGardenSlot(rom, data, slot, bytes, visit) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= SLOTS || bytes.length !== visit.GHOST_SIZE ||
      u16(bytes, 0xfc) !== 5 || !visit.verifyGhost(bytes)) throw new Error('Invalid Garden visitor');
  if (saveRecoveryPending(rom.subarray(0xC64000, 0xC66000), rom.subarray(0xFEB000, 0xFEC000), visit))
    throw new Error('Pending My Lab save recovery');
  const draft = Uint8Array.from(data);
  draft.set(bytes.subarray(0, u32(bytes, 0x10c)), GARDEN - DEVICE_SAVE_FIRST + slot * RECORD_SIZE);
  const result = readSaveRegion(draft, visit);
  if (!result.slots[slot].bytes) throw new Error('Could not verify the edited Garden slot');
  return result;
}

function editRomSave(rom, data, backup, visit) {
  if (saveRecoveryPending(rom.subarray(0xC64000, 0xC66000), rom.subarray(0xFEB000, 0xFEC000), visit)) {
    throw new Error('Pending My Lab save recovery');
  }
  const draft = backup ? new Uint8Array(data) : new Uint8Array(data.length).fill(0xFF);
  if (backup) {
    if (backup.data) draft.set(backup.data, backup.dataStart - DEVICE_SAVE_FIRST);
    // All five APPDATA pages belong to the same active game.
    draft.fill(0xFF, SAVE - DEVICE_SAVE_FIRST);
    draft.set(stamp(backup.page, 1, visit), SAVE - DEVICE_SAVE_FIRST);
  }
  return readSaveRegion(draft, visit);
}

function saveInfo(page) {
  let count = 0;
  for (let i = 0; i < ROSTER_COUNT; i++) count += (page[ENCOUNTERS + (i >> 3)] >>> (i & 7)) & 1;
  return { points: u32(page, POINTS), level: page[LEVEL], count };
}

function stamp(page, sequence, visit) {
  const out = Uint8Array.from(page), bytes = view(out);
  bytes.setUint32(4, sequence, true);
  const crc = visit.crc16(out.subarray(4));
  bytes.setUint16(0, crc, true);
  bytes.setUint16(2, ~crc, true);
  return out;
}

function saveBackup(page, visit) {
  const out = new Uint8Array(BACKUP_SIZE);
  out.set(new TextEncoder().encode(BACKUP_MAGIC));
  view(out).setUint32(8, 1, true);
  out.set(stamp(page, u32(page, 4), visit), 12);
  return out;
}

function readBackup(bytes, visit) {
  const page = bytes.subarray(12);
  if (bytes.length !== BACKUP_SIZE || labTag(bytes, 0) !== BACKUP_MAGIC ||
      u32(bytes, 8) !== 1 || !validPage(page, visit)) throw new Error('Invalid My Lab save backup');
  return page;
}
function deviceSaveBackup(region, clock, core, visit) {
  if (region.length !== DEVICE_SAVE_END - DEVICE_SAVE_FIRST ||
      !latestPage(appPages(region.subarray(SAVE - DEVICE_SAVE_FIRST), visit))) {
    throw new Error('No valid My Lab save on the device');
  }
  const out = new Uint8Array(DEVICE_BACKUP_SIZE), header = view(out);
  out.set(new TextEncoder().encode(BACKUP_MAGIC));
  header.setUint32(8, 2, true);
  header.setUint32(12, clock ?? 0xFFFFFFFF, true);
  out.set(region, DEVICE_HEADER);
  header.setUint32(out.length - 4, core.crc32(out.subarray(0, -4)), true);
  return out;
}
function readDeviceSaveBackup(bytes, core, visit) {
  if (bytes.length === BACKUP_SIZE) return { page: readBackup(bytes, visit), data: null, clock: null };
  const version = u32(bytes, 8);
  const gardenOnly = version === 3;
  const dataStart = gardenOnly ? SLOT_GARDEN_FIRST : DEVICE_SAVE_FIRST;
  const appStart = DEVICE_HEADER + (gardenOnly ? SLOT_GARDEN_SIZE : SAVE - DEVICE_SAVE_FIRST);
  if ((version !== 2 && !gardenOnly) || bytes.length !== appStart + PAGES * PAGE + 4 ||
      labTag(bytes, 0) !== BACKUP_MAGIC ||
      u32(bytes, bytes.length - 4) !== core.crc32(bytes.subarray(0, -4))) {
    throw new Error('Invalid My Lab save backup');
  }
  const latest = latestPage(appPages(bytes.subarray(appStart, -4), visit));
  if (!latest) throw new Error('No valid My Lab save in this backup');
  const clock = u32(bytes, 12);
  return { page: latest.bytes, data: bytes.subarray(DEVICE_HEADER, appStart), dataStart,
    clock: clock === 0xFFFFFFFF ? null : clock, ring: bytes.subarray(appStart, -4) };
}
function activeDeviceSave(current, visit) {
  return latestPage(appPages(current, visit));
}

function planDeviceSavePage(page, current, visit) {
  const latest = activeDeviceSave(current, visit);
  if (latest && page.subarray(8).every((byte, i) => byte === latest.bytes[i + 8])) return null;
  if (latest?.sequence === 0xFFFFFFFF) throw new Error('The My Lab save sequence is full');
  // Commit the restored settings to the next ring page. The last valid page
  // remains available if writing the new one is interrupted.
  const index = latest ? (latest.index + 1) % PAGES : 0;
  const sequence = latest ? latest.sequence + 1 : 1;
  return { off: SAVE + index * PAGE, bytes: stamp(page, sequence, visit) };
}

const MENU_SLOT_FIRST = 0xA6C000, MENU_SLOT_CONTROL = 0xC64000;
const MENU_BANK_SIZE = PAGE + SLOT_GARDEN_SIZE + PAGES * PAGE;
function menuSaveSlots(control, headers, visit) {
  if (labTag(control, 0) !== 'PLMLSV01') return null;
  const slots = [null, null];
  let generation = 0;
  for (const [index, header] of headers.entries()) {
    const slot = u32(header, 4), sequence = u32(header, 8), flags = u32(header, 16);
    const crc = u32(header, 28);
    if (u32(header, 0) !== 0x42534C4D || slot > 1 || !sequence || flags > 1 ||
        (crc ^ u32(header, 32)) !== -1 || crc !== visit.crc16(header.subarray(0, 28))) continue;
    if (!slots[slot] || slots[slot].sequence < sequence)
      slots[slot] = { index, sequence, cleared: !!flags, crc: u32(header, 12) };
    generation = Math.max(generation, sequence);
  }
  return { slots, generation };
}
function menuSaveBank(index) { return MENU_SLOT_FIRST + index * MENU_BANK_SIZE; }
function readMenuSave(bank, data, core, visit) {
  if (!bank || bank.cleared) return null;
  if (data.length !== MENU_BANK_SIZE - PAGE || core.crc32(data) !== bank.crc)
    throw new Error('Stored save checksum mismatch');
  const ring = data.subarray(SLOT_GARDEN_SIZE);
  const latest = latestPage(appPages(ring, visit));
  if (!latest) throw new Error('No valid My Lab save in this backup');
  return { page: latest.bytes, data: data.subarray(0, SLOT_GARDEN_SIZE), dataStart: SLOT_GARDEN_FIRST,
    clock: null, ring };
}
function planMenuSave(slots, slot, save, core, visit) {
  if (!slots || ![0, 1].includes(slot) || slots.generation === 0xFFFFFFFF ||
      !save.data || save.dataStart > SLOT_GARDEN_FIRST || save.dataStart + save.data.length < GARDEN_END_ADDRESS)
    throw new Error('This save cannot be written to the selected slot');
  const index = [0, 1, 2].find(i => !slots.slots.some(bank => bank?.index === i));
  const data = new Uint8Array(MENU_BANK_SIZE - PAGE).fill(255);
  const garden = SLOT_GARDEN_FIRST - save.dataStart;
  data.set(save.data.subarray(garden, garden + SLOT_GARDEN_SIZE));
  if (save.ring) data.set(save.ring, SLOT_GARDEN_SIZE);
  const latest = save.ring && latestPage(appPages(save.ring, visit));
  data.set(stamp(save.page, latest?.sequence ?? 1, visit), SLOT_GARDEN_SIZE + (latest?.index ?? 0) * PAGE);
  const head = new Uint8Array(PAGE).fill(255), header = view(head), info = saveInfo(save.page);
  [0x42534C4D, slot, slots.generation + 1, core.crc32(data), 0, info.points, info.level].forEach(
    (value, i) => header.setUint32(i * 4, value, true));
  const crc = visit.crc16(head.subarray(0, 28));
  header.setUint32(28, crc, true);
  header.setUint32(32, ~crc, true);
  return { address: menuSaveBank(index), data, head };
}
const GARDEN_END_ADDRESS = GARDEN + SLOTS * RECORD_SIZE;
function editorBackup(save, core, visit) {
  if (!save.data) return saveBackup(save.page, visit);
  const gardenOnly = save.dataStart === SLOT_GARDEN_FIRST;
  const out = new Uint8Array(DEVICE_HEADER + save.data.length + PAGES * PAGE + 4).fill(255);
  const header = view(out), start = DEVICE_HEADER + save.data.length;
  out.set(new TextEncoder().encode(BACKUP_MAGIC));
  header.setUint32(8, gardenOnly ? 3 : 2, true);
  header.setUint32(12, save.clock ?? 0xFFFFFFFF, true);
  out.set(save.data, DEVICE_HEADER);
  if (save.ring) out.set(save.ring, start);
  const latest = save.ring && latestPage(appPages(save.ring, visit));
  out.set(save.page, start + (latest?.index ?? 0) * PAGE);
  header.setUint32(out.length - 4, core.crc32(out.subarray(0, -4)), true);
  return out;
}
function editorGarden(save, visit) {
  if (!save.data) return [];
  const start = GARDEN - save.dataStart;
  return Array.from({ length: SLOTS }, (_, slot) =>
    readSlot(save.data.subarray(start + slot * RECORD_SIZE, start + (slot + 1) * RECORD_SIZE), slot, visit));
}
function editActiveRomSave(data, save, visit) {
  const result = Uint8Array.from(data), offset = SAVE - DEVICE_SAVE_FIRST;
  if (save.data) result.set(save.data, save.dataStart - DEVICE_SAVE_FIRST);
  const changed = planDeviceSavePage(save.page, result.subarray(offset), visit);
  if (changed) result.set(changed.bytes, changed.off - DEVICE_SAVE_FIRST);
  return readSaveRegion(result, visit);
}
function editorCatalog(rom, core) {
  const entries = core.arcParse(rom, MAIN_ASSETS).ents;
  const file = entries[0], config = rom.subarray(MAIN_ASSETS + file.offset, MAIN_ASSETS + file.offset + file.ulen);
  const start = 2 * u32(config, 0x28), end = 2 * u32(config, 0x2C);
  if (start < 0x34 || end - start !== 139 * 0x2E || end > config.length) return [];
  const english = core.textTablesOf(rom, MAIN_ASSETS)?.tabs?.[1];
  const latin = ' 0123456789+-ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const result = [];
  for (let at = start; at < end; at += 0x2E) {
    const id = u16(config, at), type = u16(config, at + 0x16), pic = u16(config, at + 0x18);
    if (type !== 13 && (![1, 9, 10, 11, 12, 14].includes(type) || pic === 65535)) continue;
    const name = english ? core.txtWords(english, u16(config, at + 2))
      .map(code => latin[code - 305] || ({375:'&', 376:"'", 381:'.', 382:'/'})[code] || ' ').join('').trim() : '';
    result.push({ id, name, text: u16(config, at + 2), pic: pic === 65535 ? 0 : pic + 1, decoration: type === 13, max: 10 });
  }
  return result;
}
const CRAFT_SLOT_SIZE = 0x4000, CRAFT_SLOTS = 30;
function decorationPackage(data, core) {
  if (tag(data, 0, 4) !== 'ARC2' || data.length < 32 || u32(data, 12) < 1) return null;
  const end = 16 + u32(data, 8), offset = u32(data, 20), length = u32(data, 28);
  if (end > data.length || u32(data, 16) || offset < 32 || offset % 4 || length < 0x50 ||
      offset + length > end || core.arcChecksum(data, 0, end - 16) !== u32(data, 4)) return null;
  const idOffset = u32(data, offset + 0x4C) * 2;
  if (idOffset < 0x50 || idOffset + 2 > length) return null;
  return { id: u16(data, offset + idOffset), bytes: data.subarray(0, end) };
}
function editorPlanetDecorations(save, rom, core) {
  if (save.dataStart !== DEVICE_SAVE_FIRST || !save.data) throw new Error('This save does not contain crafted items.');
  const data = Uint8Array.from(save.data), owned = new Set(), free = [];
  for (let i = 0; i < CRAFT_SLOTS; i++) {
    const start = i * CRAFT_SLOT_SIZE, record = data.subarray(start, start + CRAFT_SLOT_SIZE);
    if (record.every(byte => byte === 255)) free.push(start);
    else {
      const entry = decorationPackage(record, core);
      if (entry) owned.add(entry.id);
    }
  }
  const entries = core.arcParse(rom, MAIN_ASSETS).ents;
  const additions = [];
  for (let i = 0; i < 10; i++) {
    if (owned.has(i + 230)) continue;
    const archive = entries[13 + i], at = MAIN_ASSETS + archive.offset;
    const raw = rom.subarray(at, at + archive.ulen), entry = core.arcParse(raw, 0).ents[0];
    const packageData = decorationPackage(raw.subarray(entry.offset, entry.offset + entry.ulen), core);
    if (!packageData || packageData.id !== 230 + i || packageData.bytes.length > PAGE) throw new Error('Planet decorations unavailable');
    additions.push(packageData.bytes);
  }
  if (additions.length > free.length) throw new Error('Craft storage is full');
  additions.forEach((entry, i) => data.set(entry, free[i]));
  return additions.length ? { ...save, data } : save;
}
function editorInfo(save) {
  const page = save.page, items = [];
  for (let i = 0; i < 200; i++) {
    const count = (page[0x21C + (i >> 1)] >> ((i & 1) * 4)) & 15;
    if (count) items.push({ id: u16(page, 0x8C + i * 2), count, slot: i });
  }
  return { ...saveInfo(page), items, decoration: u16(page, 0x37E) || 0x5208,
    treasures: u32(page, 0x388), roster: Array.from({ length: ROSTER_COUNT }, (_, i) =>
      !!(page[ENCOUNTERS + (i >> 3)] & (1 << (i & 7)))) };
}
function editorSet(save, changes, visit, catalog = []) {
  const page = Uint8Array.from(save.page), bytes = view(page);
  const number = (value, max, min = 0) => {
    if (!Number.isInteger(value) || value < min || value > max) throw new Error('Save value out of range');
    return value;
  };
  if (changes.points !== undefined) bytes.setUint32(POINTS, number(changes.points, 99999), true);
  if (changes.level !== undefined) page[LEVEL] = number(changes.level, 5, 1);
  if (changes.decoration !== undefined) {
    if (!catalog.some(item => item.decoration && item.id === changes.decoration)) throw new Error('Choose a valid option.');
    bytes.setUint16(0x37E, number(changes.decoration, 65534, 1), true);
  }
  for (const group of ['treasures', 'roster'])
    if (changes[group]?.some(([, value]) => typeof value !== 'boolean')) throw new Error('Choose a valid option.');
  const ownedSlots = new Set(editorInfo(save).items.map(item => item.slot));
  for (const [slot, count] of changes.items || []) {
    if (!ownedSlots.has(slot)) throw new Error('Choose a valid option.');
    const offset = 0x21C + (number(slot, 199) >> 1), shift = (slot & 1) * 4;
    page[offset] = (page[offset] & ~(15 << shift)) | (number(count, 10) << shift);
  }
  for (const [id, count] of changes.addItems || []) {
    if (!catalog.some(item => !item.decoration && item.id === id)) throw new Error('Choose a valid option.');
    number(count, 10, 1);
    const owned = editorInfo({ page }).items.find(item => item.id === id);
    if (owned) continue;
    let slot = 0;
    while (slot < 200 && ((page[0x21C + (slot >> 1)] >> ((slot & 1) * 4)) & 15)) slot++;
    if (slot === 200) throw new Error('Bag is full');
    bytes.setUint16(0x8C + 2 * slot, number(id, 65534, 1), true);
    const offset = 0x21C + (slot >> 1), shift = (slot & 1) * 4;
    page[offset] = (page[offset] & ~(15 << shift)) | (number(count, 10, 1) << shift);
  }
  for (const [index, value] of changes.treasures || []) {
    const mask = 1 << number(index, 29);
    bytes.setUint32(0x388, value ? u32(page, 0x388) | mask : u32(page, 0x388) & ~mask, true);
  }
  for (const [index, value] of changes.roster || []) {
    const offset = number(index, ROSTER_COUNT - 1) >> 3, mask = 1 << (index & 7);
    page[ENCOUNTERS + offset] = value ? page[ENCOUNTERS + offset] | mask : page[ENCOUNTERS + offset] & ~mask;
    if (!value) page[0x2B2 + offset] &= ~mask;
  }
  return page.every((byte, i) => byte === save.page[i]) ? save : { ...save, page: stamp(page, u32(page, 4), visit) };
}
function editorSetGarden(save, slot, bytes, visit) {
  if (!Number.isInteger(slot) || !editorGarden(save, visit)[slot]?.bytes || !visit.verifyGhost(bytes) || u16(bytes, 0xfc) !== 5)
    throw new Error('Invalid Garden visitor');
  const data = Uint8Array.from(save.data);
  data.set(bytes.subarray(0, u32(bytes, 0x10C)), GARDEN - save.dataStart + slot * RECORD_SIZE);
  return { ...save, data };
}

root.ParaLabMyLab = { sheetChanges, encodeSpriteSlot, applySpriteChanges, isMyLab, isFlashImage, isParadiseFlashImage, hasParadisePortMarker,
  hasParadisePortBoot, PARADISE_PORT_MARKER_OFFSET,
  paradiseBackupRecord, PARADISE_BACKUP_OFFSET, PARADISE_BACKUP_LENGTH, LCD_COLOR_OFFSET, hasLcdColorRecord, openRom, inspectUpdate, UPDATE_NAME, UPDATE_MAX,
  saveInfo, saveBackup, readBackup, collectCharacters, gardenAppearance, editGardenSlot, editRomSave, saveRecoveryPending,
  DEVICE_SAVE_FIRST, DEVICE_SAVE_END, APPDATA_FIRST: SAVE, GARDEN_FIRST: GARDEN,
  GARDEN_END: GARDEN + SLOTS * RECORD_SIZE, deviceSaveBackup, readDeviceSaveBackup, activeDeviceSave, planDeviceSavePage,
  menuSaveSlots, menuSaveBank, planMenuSave, readMenuSave, MENU_SLOT_CONTROL, MENU_BANK_SIZE,
  editorBackup, editActiveRomSave, editorCatalog, editorPlanetDecorations, editorInfo, editorSet, editorGarden, editorSetGarden };
if (typeof module !== 'undefined') module.exports = root.ParaLabMyLab;
})(typeof window !== 'undefined' ? window : globalThis);

/* Native Paradise pagination for the My Lab research, garden and item collections. */
(function (root) {
'use strict';
const C = root.ParaLabCore || (typeof require === 'function' ? require('../core') : null);
const XIP = 0x111000, ASSETS = 0x211000;
const SECTOR = 0x1a4000, TABLE = SECTOR + 0x800, BACKUP = 0x1cc000;
const view = a => new DataView(a.buffer, a.byteOffset, a.byteLength);
const u16 = (a, i) => view(a).getUint16(i, true);
const u32 = (a, i) => view(a).getUint32(i, true);
const set16 = (a, i, n) => view(a).setUint16(i, n, true);
const set32 = (a, i, n) => view(a).setUint32(i, n, true);
const hex = s => Uint8Array.from(s.match(/../g) || [], h => parseInt(h, 16));
const tag = (a, i) => String.fromCharCode(...a.subarray(i, i + 8));
const match = (a, i, expected) => expected.every((byte, j) => byte === a[i + j]);

// Generated from device/menu/src/mylab_paradise/grid_fit.S. Offsets are relative to
// the game's XIP base. NOP padding preserves the address of each continuation.
const patches = [
  // Scene-specific layout record.
  [0x159e4, '00eb4100',
    '7df010fb'],
  // Scene-specific layout record.
  [0x16332, '00eb4100',
    '7cf069fe'],
  // Scene-specific layout record.
  [0x16372, '00eb4100',
    '7cf049fe'],
  // Move garden page and cursor together.
  [0x1f2c8, '0798816801f114020392',
    '73f004bf00bf00bf00bf'],
  // Restore garden page.
  [0x1f49e, '22f017fc',
    '73f02fff'],
  // Restore selected page.
  [0x1f8b0, '4af6ab21c2f6aa21019180fb011000ebd070',
    '73f0f3fb00bf00bf00bf00bf00bf00bf00bf'],
  // Restore selected cell.
  [0x1f8e6, '80fb012101ebd17101eb4101a0eb4100',
    '73f0defb00bf00bf00bf00bf00bf00bf'],
  // Keep the garden wallpaper fixed when the card group scrolls.
  [0x3ac54, '496a',
    '0021'],
  // Keep the garden wallpaper fixed when the card group scrolls.
  [0x3afa6, '496a',
    '0021'],
  // Build all thirty items.
  [0x3b60c, '0e2854dcffe7',
    '1d2800f3ba80'],
  // Cell template for absolute item.
  [0x3b626, '02f2a122',
    '57f07ffd'],
  // Icon template for absolute item.
  [0x3b65a, '02f52c72',
    '57f06dfd'],
  // Place item on its page.
  [0x3b6ac, 'ffe7bdf856000130',
    '57f04dfdbdf85600'],
  // Advance original item ID.
  [0x3b6b4, 'adf85600a6e70020adf8',
    '0130adf85600fff7a5bf'],
  // Three-page wrap.
  [0x3b838, '01ebd17323f00103c91a',
    '032928bf002100bf00bf'],
  // Up indicator on last page.
  [0x3b8d4, '98b9ffe7',
    '022812d0'],
  // Page count.
  [0x63464, '05304af6ab21c2f6aa2180fb011000ebd070',
    '2ff011fe00bf00bf00bf00bf00bf00bf00bf'],
  // Number of real cells on this page.
  [0x63522, '01eb4101a0eb410005280bdcffe70998b0f90200bdf92e1001eb4101a0eb4100029002e006200290ffe7',
    '2ff0c8fd029000bf00bf00bf00bf00bf00bf00bf00bf00bf00bf00bf00bf00bf00bf00bf00bf00bf00bf'],
  // First item on page.
  [0x6356c, '02eb420201eb4201',
    '2ff0acfd00bf00bf'],
  // Preserve wheel direction and detect a 4- or 6-cell page boundary.
  [0x63702, '29f08bfc',
    '2ff07dfe'],
  // Render new page.
  [0x637cc, '4af6ab21c2f6aa2180fb011000ebd070',
    '2ff065fc00bf00bf00bf00bf00bf00bf'],
  // Animate cursor to selected cell.
  [0x63892, '4af6ab21c2f6aa2180fb012101ebd17101eb4101a0eb4100',
    '2ff008fc00bf00bf00bf00bf00bf00bf00bf00bf00bf00bf'],
  // Grid Thumb routines.
  [0x93000, '',
    '504752443030303100eb4100b2f5307f2ed2872a2cd33eb553490c68a0eb0405b5f5803f23d251490988492909d04a2909d04f2907d0242907d0342917d1082304e0032302e0022300e00423484d35f8024b64b12988914206d169880b4203d0a9884348401802e00635013cf1e73ebd70473e4b1b88492b05d04a2b03d04f2b01d0062370470423704708b5fff7f1ffc0180138b0fbf3f008bd08b5fff7e9ffb0fbf3f008bd1ab5fff7e3ffb0fbf3f101fb13001abd08b5fff7dbff01fb13009842c8bf184608bd08b5fff7d2ff02fb031108bd25480088242808d10998d0f81c11b1f902108cf7a9f98cf72cb90798816801f1140203928cf7ebb81b480088242818bf70471fb50b9cd4f81c11b1f9021004294ff0000128bfcff6807104f13800aef7d5fd1fbd0c23b2fbf3fc0cfb132202f2a12270470c23b2fbf3fc0cfb132202f2b022002370471fb5bdf86e200c23b2fbf3f21a98816d01ebc2513830aef7b6fd1fbd000040d900180817001800380910'],
  // Grid Thumb routines.
  [0x93300, '',
    '04b5aef7e5fcbde80440fff7f7be'],
  // Grid Thumb routines.
  [0x93400, '',
    '70b50446a588f9f709fefff732feb5fbf3f5a088b0fbf3f0401b18bf012070bd'],
].map(([offset, old, code]) => ({ at: XIP + offset, old: hex(old), code: hex(code) }));

function layoutOverrides(image) {
  const pack = ASSETS + u32(image, ASSETS + 20);
  const index = pack + 2 * u32(image, pack + 16);
  const records = pack + 2 * u32(image, pack + 20);
  const ptr = id => records + 2 * u16(image, index + 2 * id);
  const rows = [];
  function place(scope, id, x, y) {
    const entry = image.slice(ptr(id), ptr(id + 1));
    if (entry.length < 8 || entry.length > 32) throw Error('Unexpected My Lab layout ' + id.toString(16));
    set16(entry, 2, x);
    if (y !== undefined) set16(entry, 4, y);
    rows.push({ scope, id, entry });
  }
  // Scene masks in the lookup shim keep the simulation result list at its native size.
  const research = 1, selectors = 2, garden = 4, collection = 8;
  for (let i = 0; i < 4; i++) place(research, 0x87 + i, 39);
  for (let i = 0; i < 3; i++) place(research, 0x97 + i, 39);
  place(research, 0x193, 27); // Top-left category ball.
  for (let i = 0; i < 4; i++) {
    const x = 50 + 53 * (i % 2), y = 38 + 54 * Math.floor(i / 2);
    place(selectors, 0x1c8 + i, x, y);
    place(selectors, 0x1d0 + i, x, y + 16);
    place(selectors, 0x1d9 + i, x - 4, y - 22);
  }
  place(selectors, 0x1ce, 50, 38);
  for (const id of [0x1d6, 0x1d7, 0x1d8]) place(selectors, id, 138);
  for (let i = 0; i < 6; i++) {
    const x = 54 + 52 * (i % 2);
    const y = 37 + 54 * Math.floor((i % 4) / 2) + 128 * Math.floor(i / 4);
    place(garden, 0x106 + i, x, y);
    place(garden, 0x10d + i, x, y + 16);
  }
  place(garden, 0x10c, 54, 37);
  for (let i = 0; i < 12; i++) {
    const x = 35 + 30 * (i % 4), y = 30 + 34 * Math.floor(i / 4);
    place(collection, 0x2a1 + i, x, y);
    place(collection, 0x2b0 + i, x, y);
  }
  let offset = 2 + rows.length * 6;
  const table = new Uint8Array(offset + rows.reduce((n, row) => n + row.entry.length, 0));
  if (table.length > 0x800) throw Error('My Lab grid layout exceeds its sector');
  set16(table, 0, rows.length);
  rows.forEach(({scope, id, entry}, i) => {
    const at = 2 + 6 * i;
    set16(table, at, id); set16(table, at + 2, scope); set16(table, at + 4, offset);
    table.set(entry, offset);
    offset += entry.length;
  });
  return table;
}

function detailSprite(image) {
  const sprites = ASSETS + u32(image, ASSETS + 36);
  return image.subarray(sprites + u32(image, sprites + 148 * 4), sprites + u32(image, sprites + 149 * 4));
}

// The title and character frame are painted into one image. Move each side
// inward eight pixels; preserve all rows, the stripe period and palette indices.
function redrawDetail(original) {
  const h = C.spriteHeader(original);
  if (h.sw !== 32 || h.sh !== 64 || h.iw !== 5 || h.ih !== 2 || h.numSprites !== 10 ||
      h.flags !== 0xa7 || h.bpp !== 2 || h.numPal !== 1)
    throw Error('Unexpected My Lab research detail sprite');
  const { cells } = C.spriteDecode(original, 0, true);
  // Short cells let the repeating stripe and border tiles share compressed data.
  const sw = 8, sh = 16, cols = 160 / sw, count = cols * (128 / sh);
  const out = new Uint8Array(original.length);
  out.set(original.subarray(0, h.pixOffset));
  set16(out, 6, count);
  out[8] = sw; out[9] = sh; out[12] = cols; out[13] = 128 / sh;
  let pos = h.pixOffset + 8 * count;
  const seen = new Map();
  for (let tile = 0; tile < count; tile++) {
    const raw = new Uint8Array(sw * sh / 2);
    for (let k = 0; k < sw * sh; k++) {
      const x = (tile % cols) * sw + k % sw, y = Math.floor(tile / cols) * sh + Math.floor(k / sw);
      const sx = x < 8 || (x >= 80 && x < 152) ? x + 8 : x - 8;
      const pixel = cells[Math.floor(y / 64) * 5 + Math.floor(sx / 32)][(y % 64) * 32 + sx % 32];
      raw[k >> 1] |= pixel << (4 * (k % 2));
    }
    const key = raw.join(',');
    let payload = seen.get(key);
    if (!payload) {
      const encoded = C.rleEncode(raw).map(b => b ^ 0x53);
      if (pos + encoded.length > out.length) throw Error('Research detail sprite does not fit its original slot');
      payload = { offset: pos - h.pixOffset, length: encoded.length };
      out.set(encoded, pos);
      pos = (pos + encoded.length + 3) & ~3;
      seen.set(key, payload);
    }
    const at = h.pixOffset + tile * 8;
    set32(out, at, payload.offset); set32(out, at + 4, payload.length);
  }
  set32(out, 0, pos);
  return out;
}

function has(image) { return tag(image, SECTOR) === 'PGRD0001'; }
function apply(image, enabled) {
  if (has(image) === enabled) return image;
  // Validate all preconditions before writing this module into the caller's image.
  const sector = image.subarray(SECTOR, SECTOR + 0x1000);
  const backup = image.subarray(BACKUP, BACKUP + 0x2000);
  if (sector.length !== 0x1000 || backup.length !== 0x2000 ||
      (enabled && (!sector.every(b => b === 255) || !backup.every(b => b === 255))))
    throw Error('My Lab grid-fit work area is occupied');
  for (const { at, old, code } of patches) {
    if (!match(image, at, enabled ? old : code))
      throw Error('Unexpected My Lab grid firmware at 0x' + at.toString(16));
  }
  const sprite = detailSprite(image);
  const table = enabled ? layoutOverrides(image) : null;
  let replacement;
  if (enabled) {
    if (sprite.length + 32 > backup.length) throw Error('My Lab detail backup is too large');
    replacement = redrawDetail(sprite);
  } else {
    const length = u32(backup, 8);
    if (tag(backup, 0) !== 'PGRDIMG1' || length !== sprite.length || length > backup.length - 32 ||
        u32(backup, 16) !== C.crc32(sprite)) throw Error('Unexpected fitted My Lab detail sprite');
    replacement = backup.slice(32, 32 + length);
    if (u32(backup, 12) !== C.crc32(replacement)) throw Error('Damaged My Lab detail backup');
  }
  if (enabled) {
    backup.set(new TextEncoder().encode('PGRDIMG1'));
    set32(backup, 8, sprite.length); set32(backup, 12, C.crc32(sprite));
    set32(backup, 16, C.crc32(replacement)); backup.set(sprite, 32);
    image.set(table, TABLE);
  } else {
    sector.fill(255); backup.fill(255);
  }
  for (const { at, old, code } of patches) image.set(enabled ? code : old, at);
  sprite.set(replacement);
  return image;
}
const api = { has, apply };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.ParaLabMyLabGridFit = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* My Lab food selection, field results and character attribute panels. */
(function (root) {
'use strict';

const C = root.ParaLabCore || (typeof require === 'function' ? require('../core') : null);
const ASSETS = 0x211000, XIP = 0x111000, STUB = 0x1A5000;
const bytes = hex => Uint8Array.from(hex.match(/../g), pair => parseInt(pair, 16));
const legacyThumb = bytes(
  // Preserve the record ID and output pointer, then call the native layout decoder.
  '70b504460d4681f7d3fc' +
  // Record 1EC is the large portrait frame. Records 264–267 are the four food
  // cards, 274 is the selection frame, and 268–26B hold the actual food images.
  '40f2ec118c4210d0a4f26421032909d9b4f51d7f06d0a4f26821032908d8' +
  // Store the native Q12 scale at decoded record +10. Food is 7/8 size,
  // cards are 25/32, and the portrait frame is 3/4. Other IDs return unchanged.
  '40f6006104e040f6804101e040f60041698170bd' +
  // At the portrait constructor, keep the new character in its original stack
  // slot and set its scale controller (+0x7C) to the same 3/4 size in Q8.
  '0a9010b504467c30c021adf76bfd204610bd'
);
const parseHook = XIP + 0x57784, portraitHook = XIP + 0x2239C;
const parseCall = bytes('3cf03cfc'), portraitCall = bytes('71f04efe');
const originalParse = bytes('bef714f9'), originalPortrait = bytes('0a900a98');
// The item layout hook still handles the four food choices. The two detail
// pages select their native small character pose in the layout record itself.
const thumb = bytes(
  '70b504460d4681f7d3fca4f26421032909d9b4f51d7f06d0a4f26821032905d8' +
  '40f6006101e040f68041698170bd' + '00'.repeat(18) +
  // Sprite lookup at +0x40: only for the main archive's sprite 156 and
  // scenes 0x4B/0x4F return the compact frame at 0x601A5100. All other
  // callers, including the two other scenes using 156, use the retail lookup.
  '9c297ff44f8e074a536ad21890427ff4498e054a12884b2a02d04f2a7ff4428e' +
  '02487047001021600817001800511a60'
);
const lookupHook = XIP + 0x22E62, originalLookup = bytes('30f03fff'), lookupCall = bytes('71f0edf8');
const frameAt = STUB + 0x100, frameInfo = STUB + 0xF8;
const erased = (image, start, end) => image.subarray(start, end).every(b => b === 255);

function compactFrame(image, sprites) {
  const view = new DataView(image.buffer, image.byteOffset, image.byteLength);
  const offset = id => sprites + view.getUint32(sprites + 4 * id, true);
  const source = image.subarray(offset(156), offset(157));
  const {header: h, cells} = C.spriteDecode(source, 0, true);
  if (h.flags !== 0xA7 || h.bpp !== 2 || h.iw !== 3 || h.ih !== 3 ||
      h.sw !== 32 || h.sh !== 32 || h.numSprites !== 9)
    throw new Error('Unexpected My Lab portrait monitor');
  const frame = new Uint8Array(0x1000 - (frameAt - STUB));
  const out = new DataView(frame.buffer);
  frame.set(source.subarray(0, h.pixOffset));
  let pos = h.pixOffset + 8 * 9;
  for (let tile = 0; tile < 9; tile++) {
    const raw = new Uint8Array(512);
    for (let dy = 0; dy < 32; dy++) {
      const y = Math.floor(tile / 3) * 32 + dy;
      const sy = y < 48 ? y - 12 : y + 12;
      for (let dx = 0; dx < 32; dx++) {
        const x = tile % 3 * 32 + dx;
        // Delete 18 uniform columns and 24 rows of repeated scanlines. The
        // corners and status lights are copied at their native resolution.
        const sx = x < 47 ? x - 9 : x + 9;
        const index = sx < 0 || sx >= 96 || sy < 0 || sy >= 96 ? h.transp :
          cells[(sy >> 5) * 3 + (sx >> 5)][(sy % 32) * 32 + sx % 32];
        raw[dy * 16 + (dx >> 1)] |= index << ((dx % 2) * 4);
      }
    }
    const data = C.rleEncode(raw).map(b => b ^ 0x53);
    if (pos + data.length > frame.length) throw new Error('Compact My Lab portrait monitor is too large');
    out.setUint32(h.pixOffset + 8 * tile, pos - h.pixOffset, true);
    out.setUint32(h.pixOffset + 8 * tile + 4, data.length, true);
    frame.set(data, pos);
    pos += (data.length + 3) & ~3;
  }
  out.setUint32(0, pos, true);
  return frame.subarray(0, pos);
}
const matches = (image, offset, expected) =>
  expected.every((value, i) => image[offset + i] === value);

function has(image) {
  return matches(image, parseHook, parseCall) && matches(image, lookupHook, lookupCall);
}
function installed(image) {
  return matches(image, parseHook, parseCall);
}

function apply(image, enabled) {
  const current = installed(image), latest = has(image), legacy = current && !latest;
  const v = new DataView(image.buffer, image.byteOffset, image.byteLength);
  const word = offset => v.getUint16(offset, true);
  const long = offset => v.getUint32(offset, true);
  const pack = ASSETS + long(ASSETS + 20);
  const table = index => pack + 2 * long(pack + 4 * index);
  const layouts = table(4), data = table(5);
  const edits = [];

  function check(good, offset) {
    if (!good) throw new Error('Unexpected My Lab item layout at 0x' + offset.toString(16));
  }
  function edit(offset, original, fitted, previous = fitted) {
    check(word(offset) === (legacy ? previous : current ? fitted : original), offset);
    edits.push([offset, enabled ? fitted : original]);
  }
  const record = id => data + 2 * word(layouts + 2 * id);
  function anchor(id, original, fitted, previous = fitted) {
    edit(record(id) + 2, original, fitted, previous);
  }

  check(matches(image, parseHook, current ? parseCall : originalParse), parseHook);
  check(matches(image, portraitHook, legacy ? portraitCall : originalPortrait), portraitHook);
  check(matches(image, lookupHook, latest ? lookupCall : originalLookup), lookupHook);
  const activeStub = legacy ? legacyThumb : thumb;
  check(current ? matches(image, STUB, activeStub) : erased(image, STUB, STUB + thumb.length), STUB);

  // All four choices stay on one row. Quantities are centered over their plates.
  for (let col = 0; col < 4; col++) {
    const oldCenter = 20 + 40 * col, center = 32 + 32 * col;
    anchor(0x264 + col, oldCenter, center);
    anchor(0x268 + col, oldCenter, center);
    anchor(0x26C + col, oldCenter - 10, center - 7);
    anchor(0x270 + col, oldCenter - 10, center - 7);
  }
  anchor(0x274, 20, 32);

  // Food results have three slots above two staggered slots. Keep the food,
  // its background and its reveal animation at the same coordinates.
  const foodX = [32, 80, 128, 56, 104], resultX = [40, 80, 120, 60, 100];
  for (const first of [0x289, 0x28E, 0x293]) {
    for (let i = 0; i < foodX.length; i++) anchor(first + i, foodX[i], resultX[i]);
  }

  // Field results play a different movie in each area, with the same two
  // side stands. Move the stands and the two objects on them as a unit.
  const index = table(13), movies = table(14);
  for (let id = 258; id <= 272; id += 2) {
    const movie = movies + 4 * word(index + 2 * id);
    for (const [start, sprite, oldX, newX] of [
      [6, 329, -36, -30], [12, 329, 36, 30],
      [23, 331, -36, -30], [29, 332, 36, 30]
    ]) {
      const at = movie + 2 * start;
      check(word(at) === 0xEC10 && word(at + 2) === sprite, at);
      edit(at + 6, oldX & 0xFFFF, newX & 0xFFFF);
    }
  }

  // Pose 30 is the game's small body/eyes/mouth assembly, also used by the
  // three attribute rows. The character constructor still receives the mixed
  // body's own genetics and palette, and uses its normal unit scale.
  anchor(0x1EB, 46, 48, 47);
  edit(record(0x1EB) + 4, 98, 81, 90);
  edit(record(0x1EB) + 8, 1, 30, 1);
  anchor(0x1EC, 46, 48, 47);
  for (let row = 0; row < 3; row++) {
    anchor(0x1ED + row, 118, 105, 101); // attribute portrait
    anchor(0x1F0 + row, 128, 115, 111); // plate
    anchor(0x1F3 + row, 149, 133, 132); // attribute symbol
    anchor(0x1F6 + row, 90, 81, 76);    // pointer
  }

  if ((enabled && latest) || (!enabled && !current)) return image;
  let frame = null;
  if (enabled) {
    frame = compactFrame(image, ASSETS + long(ASSETS + 36));
    if (legacy) check(erased(image, STUB + legacyThumb.length, STUB + thumb.length), STUB);
    check(erased(image, frameInfo, frameAt + frame.length), frameInfo);
  } else if (latest) {
    const size = long(frameInfo);
    check(size > 24 && size <= 0x1000 - (frameAt - STUB) && size === long(frameAt), frameInfo);
    frame = image.subarray(frameAt, frameAt + size);
    check(C.crc32(frame) === long(frameInfo + 4), frameInfo);
  }
  for (const [offset, value] of edits) v.setUint16(offset, value, true);
  if (enabled) {
    image.set(thumb, STUB);
    v.setUint32(frameInfo, frame.length, true);
    v.setUint32(frameInfo + 4, C.crc32(frame), true);
    image.set(frame, frameAt);
  } else {
    image.fill(255, STUB, STUB + activeStub.length);
    if (latest) image.fill(255, frameInfo, frameAt + frame.length);
  }
  image.set(enabled ? parseCall : originalParse, parseHook);
  image.set(enabled ? lookupCall : originalLookup, lookupHook);
  if (legacy) image.set(originalPortrait, portraitHook);
  return image;
}

root.ParaLabMyLabItemFit = { apply, has, enabled: installed };
if (typeof module !== 'undefined') module.exports = root.ParaLabMyLabItemFit;
})(typeof window !== 'undefined' ? window : globalThis);

/* Optional My Lab game layouts for the 128-column Paradise panel. */
(function (root) {
'use strict';
const C = root.ParaLabCore || (typeof require === 'function' ? require('../core') : null);
const cave = 0x1A6000, present = 0x1647A4, assets = 0x211000;
const stockPresent = [0x39, 0xF0, 0x2C, 0xBC], fittedPresent = [0x41, 0xF0, 0x2C, 0xBC];
// Compiled from device/menu/src/mylab_paradise/games_fit.c (build_games_fit.sh).
const nativeCode = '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';
const program = Uint8Array.from(atob(nativeCode), c => c.charCodeAt(0));
const maps = [
  [[0,16],[127,143]],                                      // Standard centre crop.
  [[0,0],[23,23],[104,136],[127,159]],                     // Keep both gauge faces round.
  [[0,0],[127,159]],                                        // Five puzzle columns share one grid.
  [[0,32],[127,159]],                                       // Live balloon round, native right edge.
];
function buildSector() {
  const sector = new Uint8Array(4096).fill(255);
  sector.set(program);
  sector.set([0x47, 0x46, 0x54, 3], 0xBF8);
  maps.forEach((points, index) => {
    for (let i = 1; i < points.length; i++) {
      const [x0, s0] = points[i - 1], [x1, s1] = points[i];
      for (let x = x0; x <= x1; x++) {
        // RGB565 source columns are stored right to left.
        sector[0xC00 + index * 128 + x] = 159 - Math.round(s0 + (s1 - s0) * (x - x0) / (x1 - x0));
      }
    }
  });
  return sector;
}
const sector = buildSector();
const backup = 0x1D1000;
const prefix = [0x47, 0x46, 0x54];
function matches(bytes, at, expected) {
  return expected.every((v, i) => v === bytes[at + i]);
}
function version(image) {
  return matches(image, cave + 0xBF8, prefix) ? image[cave + 0xBFB] : 0;
}
function knownV2(image) {
  return version(image) === 2 &&
    [0xBC0F3DD3,0xE1E0AA2E].includes(C.crc32(image.subarray(cave,cave+4096)));
}
function oldPresenter(image) {
  return version(image) === 3 && [0xCA419827, 0x005E1F28, 0xB03A44FA, 0x386CD815, 0xBA285E84].includes(C.crc32(image.subarray(cave,cave+4096)));
}
function upgradePresenter(image) {
  if (oldPresenter(image)) {
    image.set(sector,cave);
    return 'code';
  }
  if (version(image) !== 2) return null;
  apply(image,true);
  return 'assets';
}
function has(image) { return version(image) === 3 && !oldPresenter(image); }
function enabled(image) { return version(image) > 0; }
function fail(reason) { throw new Error('Unexpected My Lab game ' + reason); }
function view(bytes) { return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); }

// Values for the original corner option, the original game fit, and the revised game fit.
const positions = [
  [0x2EF,0x1427,31,15,15,47], [0x2F0,0x2D1F,31,15,15,47],
  [0x332,0x1427,28,12,28], [0x334,0x2D1F,28,12,28],
  [0x333,0x1427,135,151,135], [0x335,0x2C97,135,151,135],
  [0x33D,0x1427,134,150,134], [0x33E,0x2C97,134,150,134],
  [0x397,0x1407,25,9,25], [0x398,0x1407,25,9,25],
  [0x399,0x1407,25,9,25], [0x39A,0x1487,25,9,25],
  [0x43E,0x1427,134,150,150], [0x43F,0x2C97,134,150,150],
  [0x457,0x5207,32,48,48], [0x458,0x4207,32,48,48],
  [0x342,0x1407,144,144,128],
];
for (let id = 0x343; id < 0x346; id++) positions.push([id,0x5207,14,14,30]);
for (let id = 0x346; id < 0x36E; id++) {
  const column = (id - 0x346) % 5, original = 37 + column * 19;
  positions.push([id,0x1407,original,original,50 + column * 13]);
}
// Tutorial heart X, bank/actor/bubble X, teaching arrows, and crossing distance.
const animations = [
  [605,4,-71,-55],[605,10,-71,-55],[605,16,-71,-55],
  [570,6,64,48],[570,12,-68,-52],[570,18,-43,-30],[570,35,-24,-17],
  // Intro: bring the two left eggs inside the centred crop. Tutorial:
  // move only its animated character so all three balloons fit at native size.
  [461,20,-52,-44,3],[461,26,-60,-48,3],[468,6,54,38,3],
  [575,3,-40,-27],[576,3,-40,-27],[578,8,128,96],[580,8,128,96],
];

// Only the stretch of terrain between the two banks loses columns. The animated
// bubbles are independent native sprites, positioned by their own lane records.
function fitTerrain(original) {
  const {header: h, cells} = C.spriteDecode(original, 0, true);
  if (h.flags !== 0xA3 || h.bpp !== 2 || h.iw !== 5 || h.ih !== 2 ||
      h.sw !== 32 || h.sh !== 64 || h.numSprites !== 10) fail('bubble backdrop');
  const out = new Uint8Array(original.length), d = view(out);
  out.set(original.subarray(0, h.pixOffset));
  d.setUint16(6, 8, true);
  out[12] = 4;
  let pos = h.pixOffset + 64;
  for (let tile = 0; tile < 8; tile++) {
    const raw = new Uint8Array(1024);
    for (let k = 0; k < 2048; k++) {
      const x = (tile % 4) * 32 + k % 32;
      const sx = x <= 28 ? x : x >= 99 ? x + 32 : 28 + Math.round((x - 28) * 103 / 71);
      const source = cells[(tile >> 2) * 5 + (sx >> 5)];
      raw[k >> 1] |= source[(k & ~31) + (sx & 31)] << (4 * (k & 1));
    }
    const encoded = C.rleEncode(raw).map(x => x ^ 0x53);
    if (pos + encoded.length > out.length) fail('bubble backdrop capacity');
    d.setUint32(h.pixOffset + 8 * tile, pos - h.pixOffset, true);
    d.setUint32(h.pixOffset + 8 * tile + 4, encoded.length, true);
    out.set(encoded, pos);
    pos = (pos + encoded.length + 3) & ~3;
  }
  d.setUint32(0, pos, true);
  return out;
}

function apply(image, on) {
  const previous = version(image), next = on ? 3 : 0;
  if (previous === next) {
    if (on && oldPresenter(image)) image.set(sector,cave);
    return image;
  }
  const d = view(image), u16 = at => d.getUint16(at, true), u32 = at => d.getUint32(at, true);
  const slot = image.subarray(cave, cave + 4096);
  const validLegacy = previous === 1 &&
    C.crc32(slot.subarray(0, 0x900)) === 0x29F5D633 &&
    slot.subarray(0xB40, 0xBF4).every(b => b === 255) &&
    u32(cave + 0xBF4) === C.crc32(slot.subarray(0x900, 0xB40)) &&
    C.crc32(slot.subarray(0xBF8)) === 0xE114C2AA;
  if (!(previous === 0 && slot.length === 4096 && slot.every(b => b === 255) ||
        validLegacy || knownV2(image) || previous === 3 && (matches(slot,0,sector) || oldPresenter(image))) ||
      // Upgrading an active presenter leaves its caller alone; later options
      // can already have wrapped that call (including the puzzle overlay).
      !(previous === 2 && next === 3) && !matches(image, present, previous ? fittedPresent : stockPresent)) fail('display adapter');
  const pack = assets + u32(assets + 20), table = id => pack + 2 * u32(pack + 4 * id);
  const words = [];
  for (const [id,type,...xs] of positions) {
    const at = table(5) + 2 * u16(table(4) + 2 * id);
    const x = v => xs[Math.min(v,xs.length-1)];
    if (u16(at) !== type || u16(at + 2) !== x(previous)) fail('object 0x' + id.toString(16));
    words.push([at + 2, x(next)]);
  }
  for (const [id,word,before,after,minimumVersion = 2] of animations) {
    const at = table(14) + 4 * u16(table(13) + 2 * id) + 2 * word;
    if (d.getInt16(at,true) !== (previous >= minimumVersion ? after : before)) fail('animation ' + id + '/' + word);
    words.push([at,next >= minimumVersion ? after : before]);
  }
  const sprites = assets + u32(assets + 36), edits = [];
  let size = 32;
  for (let id = 1631; id <= 1633; id++) {
    const at = sprites + u32(sprites + 4 * id);
    const end = sprites + u32(sprites + 4 * (id + 1));
    if (end <= at || end > image.length || end - at > 0x5000) fail('terrain range');
    const current = image.subarray(at,end);
    const original = previous >= 2 ? image.subarray(backup + size, backup + size + current.length) : current;
    edits.push({at, original, current, size});
    size += current.length;
  }
  if (size > 0xF000 || backup + size > image.length) fail('terrain backup range');
  const saved = image.subarray(backup, backup + size);
  if (previous >= 2) {
    if (!matches(saved,0,[71,66,71,2]) || u32(backup+4) !== size ||
        C.crc32(saved.subarray(32)) !== u32(backup+8)) fail('terrain backup');
    edits.forEach(({current}, i) => {
      if (C.crc32(current) !== u32(backup+12+4*i)) fail('modified terrain');
    });
  } else if (next && !saved.every(b => b === 255)) fail('occupied terrain backup');
  if (previous === 2 && next === 3) {
    for (const [at,x] of words) d.setInt16(at,x,true);
    image.set(sector,cave);
    return image;
  }
  let save;
  if (next) {
    save = new Uint8Array(size);
    const sd = view(save);
    save.set([71,66,71,2]);
    sd.setUint32(4,size,true);
    edits.forEach((e,i) => {
      e.fitted = fitTerrain(e.original);
      save.set(e.original,e.size);
      sd.setUint32(12+4*i,C.crc32(e.fitted),true);
    });
    sd.setUint32(8,C.crc32(save.subarray(32)),true);
  }
  // All guards and encodes finish before the first write.
  for (const [at,x] of words) d.setInt16(at,x,true);
  if (next) {
    image.set(save,backup);
    for (const e of edits) image.set(e.fitted,e.at);
    image.set(sector,cave);
  } else {
    if (previous >= 2) {
      for (const e of edits) image.set(e.original,e.at);
      saved.fill(255);
    }
    slot.fill(255);
  }
  image.set(next ? fittedPresent : stockPresent,present);
  return image;
}
root.ParaLabMyLabGamesFit = { apply, has, enabled, upgradePresenter };
if (typeof module !== 'undefined') module.exports = root.ParaLabMyLabGamesFit;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* The bubble game uses a single transparent 32×32 cell for all its lanes. */
(function(root) {
'use strict';
const C = root.ParaLabCore || (typeof require === 'function' ? require('../core') : null);
const arc = 0x211000, backup = 0x1D4000, capacity = 4096, header = 16;
const signature = [0x42,0x55,0x42,1];
// The five original shades: b outline, c blue, d pink, e lilac, f highlight.
// Centre this native 16×16 drawing on the original 20×20 drawing's anchor.
const drawing = [
  '.....bbbbbb.....',
  '...bbcccceebb...',
  '..bccceeeeecdb..',
  '.bccfffceeecedb.',
  '.bcffffeccccedb.',
  'bccefffecccceceb',
  'bcceffeecccecedb',
  'bceeeeecececeddb',
  'bceefeceeeeceddb',
  'beefefeeeeededdb',
  'befffefeeededddb',
  '.beffefeededddb.',
  '.bfffefededdddb.',
  '..bfffeedddddb..',
  '...bbddddddbb...',
  '.....bbbbbb.....',
];
function has(image) { return signature.every((v,i) => image[backup + i] === v); }
function fail(reason) { throw new Error('Unexpected My Lab bubble ' + reason); }
function apply(image, on) {
  if (has(image) === on) return image;
  const d = new DataView(image.buffer,image.byteOffset,image.byteLength);
  const u32 = at => d.getUint32(at,true);
  const pack = arc + u32(arc + 36);
  const at = pack + u32(pack + 4 * 1637), end = pack + u32(pack + 4 * 1638);
  if (end <= at || end > image.length || end - at + header > capacity) fail('sprite range');
  const entry = image.subarray(at,end), slot = image.subarray(backup,backup + header + entry.length);
  if (slot.length !== header + entry.length) fail('backup range');
  if (!on) {
    const original = slot.subarray(header);
    if (u32(backup+4) !== entry.length || u32(backup+8) !== C.crc32(original) ||
        u32(backup+12) !== C.crc32(entry)) fail('backup or modified artwork');
    image.set(original,at);
    slot.fill(255);
    return image;
  }
  if (!slot.every(v => v === 255)) fail('occupied backup');
  const {header: h, cells} = C.spriteDecode(entry,0,true);
  if (h.flags !== 0xA7 || h.bpp !== 2 || h.numSprites !== 1 || h.iw !== 1 || h.ih !== 1 ||
      h.sw !== 32 || h.sh !== 32 || h.transp !== 0 || C.crc32(cells[0]) !== 0xBFD5B819)
    fail('source artwork');
  const raw = new Uint8Array(512);
  drawing.forEach((row,y) => Array.from(row).forEach((value,x) => {
    if (value === '.') return;
    const index = (8 + y) * 32 + x + 8;
    raw[index >> 1] |= parseInt(value,16) << ((index & 1) * 4);
  }));
  const pixels = C.rleEncode(raw).map(v => v ^ 0x53);
  const start = h.pixOffset + 8, length = (start + pixels.length + 3) & ~3;
  if (length > entry.length) fail('sprite capacity');
  const fitted = new Uint8Array(entry.length);
  const fd = new DataView(fitted.buffer);
  fitted.set(entry.subarray(0,h.pixOffset));
  fd.setUint32(0,length,true);
  fd.setUint32(h.pixOffset,8,true);
  fd.setUint32(h.pixOffset+4,pixels.length,true);
  fitted.set(pixels,start);
  const originalCRC = C.crc32(entry), fittedCRC = C.crc32(fitted);
  slot.set(signature);
  d.setUint32(backup+4,entry.length,true);
  d.setUint32(backup+8,originalCRC,true);
  d.setUint32(backup+12,fittedCRC,true);
  slot.set(entry,header);
  entry.set(fitted);
  return image;
}
root.ParaLabMyLabBubbleFit = {has,apply};
if (typeof module !== 'undefined') module.exports = root.ParaLabMyLabBubbleFit;
})(typeof globalThis !== 'undefined' ? globalThis : this);

// Draw the adjacent-pair cursor for My Lab's sorting puzzle at Paradise pixel size.
(function (root) {
'use strict';
const C = root.ParaLabCore || (typeof require === 'function' ? require('../core') : null);
const assets = 0x211000, sector = 0x1AA000, hook = 0x111000 + 0x48FC4;
const magic = 0x315A5550; // PUZ1
const codeAt = 32, backupAt = 64;
// The native callback passes its visual tween target as (pair index << 21).
// Convert only this target to camera-aligned positions, then tail-call the
// native tween. The index and both puzzle-piece positions keep stock values.
// lsrs r3,#21; adr r12,offsets; ldrb r3,[r12,r3]; lsls r3,#16; b.w tween
const program = [0x5B,0x0D,0x0F,0xF2,0x0C,0x0C,0x1C,0xF8,0x03,0x30,0x1B,0x04,0xA8,0xF7,0x8C,0xBE,0,30,65,95];
const before = [0xF8,0xF7,0xC0,0xFE], after = [0x50,0xF0,0x2C,0xF8];
const view = b => new DataView(b.buffer,b.byteOffset,b.byteLength);
const matches = (b,at,expected) => expected.every((v,i)=>b[at+i]===v);

function has(image) {
  return image.length >= sector + 4096 && view(image).getUint32(sector,true) === magic;
}

function cursorPixels() {
  const width = 48, height = 96, fill = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = Math.min(x, width - 1 - x), dy = Math.min(y, height - 1 - y);
      const corner = dx >= 2 && dy >= 2 && (dx <= 4 && dy <= 12 || dy <= 4 && dx <= 12);
      const head = dx >= 10 && dx <= 16 && Math.abs(y - 13) <= dx - 10;
      const shaft = dx >= 16 && Math.abs(y - 13) <= 1;
      if (corner || head || shaft) fill[y * width + x] = 3;
    }
  }
  // Give every visible stroke one native blue pixel and one outer white
  // pixel. Eight-neighbour dilation keeps the diagonals closed.
  function outline(input, index) {
    const out = Uint8Array.from(input);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (input[y * width + x]) continue;
      for (let yy=Math.max(0,y-1); yy<Math.min(height,y+2); yy++)
        for (let xx=Math.max(0,x-1); xx<Math.min(width,x+2); xx++)
          if (input[yy*width+xx]) out[y*width+x]=index;
    }
    return out;
  }
  return outline(outline(fill,1),2);
}

function fittedEntry(entry) {
  const {header, subs, palettes} = C.spriteDecode(entry,0,true);
  if (header.flags !== 0xA7 || header.iw!==3 || header.ih!==3 || header.sw!==32 ||
      header.sh!==32 || header.bpp!==1 || header.numPal!==1 || header.transp!==0 ||
      subs.length!==1 || subs[0].w!==96 || subs[0].h!==96)
    throw new Error('Unexpected My Lab puzzle cursor');
  const colors = palettes[0].map(v => [Math.round((v >> 11)*255/31), Math.round(((v >> 5)&63)*255/63), Math.round((v&31)*255/31)]);
  const target = cursorPixels(), image = subs[0].data;
  image.fill(0);
  for (let y=0; y<96; y++) for (let x=0; x<96; x++) {
    // First pair is centred at source x=32 (sprite starts at -16).
    // Expanding the designed pixels before the 160-to-128 presenter makes
    // the glyph match the panel grid at all four settled pair positions.
    const tx = Math.round((x-16)*127/159)-26+24;
    const index = tx>=0 && tx<48 ? target[y*48+tx] : 0;
    if (index) image.set([...colors[index],255],4*(y*96+x));
  }
  return C.spriteEncode(entry,subs,{keepPalette:true,preservePaletteIndices:true});
}

function apply(image,enabled) {
  const fitted = has(image);
  if (fitted===enabled) return image;
  const d=view(image), read=at=>d.getUint32(at,true), start=assets+read(assets+36);
  const index=1725, at=start+read(start+4*index), end=start+read(start+4*(index+1));
  if (end<=at || end>image.length || !matches(image,hook,fitted?after:before))
    throw new Error('Unexpected My Lab puzzle cursor or motion callback');
  const entry=image.subarray(at,end), slot=image.subarray(sector,sector+4096);
  if (enabled) {
    const changed=fittedEntry(entry);
    if (changed.length>entry.length || backupAt+entry.length>slot.length ||
        !slot.every(b=>b===0xFF)) throw new Error('No space to preserve the My Lab puzzle cursor');
    d.setUint32(sector,magic,true);
    d.setUint32(sector+4,entry.length,true);
    d.setUint32(sector+8,C.crc32(entry),true);
    slot.set(program,codeAt);
    slot.set(entry,backupAt);
    entry.set(changed);
    d.setUint32(sector+12,C.crc32(entry),true);
  } else {
    const saved=slot.subarray(backupAt,backupAt+entry.length);
    if (read(sector+4)!==entry.length || read(sector+8)!==C.crc32(saved) ||
        read(sector+12)!==C.crc32(entry) || !matches(slot,codeAt,program))
      throw new Error('Invalid My Lab puzzle cursor backup');
    entry.set(saved);slot.fill(0xFF,0,backupAt+entry.length);
  }
  image.set(enabled?after:before,hook);
  return image;
}

root.ParaLabMyLabPuzzleFit={has,apply};
if (typeof module!=='undefined') module.exports=root.ParaLabMyLabPuzzleFit;
})(typeof window!=='undefined'?window:globalThis);

/* Keep Egg Calling's two outer button balloons inside Paradise's centre crop. */
(function (root) {
'use strict';
const ASSETS = 0x211000, SPRITE = 1628;
// Scene 0x37 uses the same four native objects for the demonstration and the
// timed game. The two middle balloons (x=56,104) already fit. The string and
// glyph are in the balloon sprite, including its second animation frame.
const outer = [
  {id: 0x32E, type: 0x1007, stock: 24, fitted: 40},
  {id: 0x331, type: 0x10C7, stock: 136, fitted: 120},
];
function records(image) {
  if (image.length < ASSETS + 24) return [];
  const d = new DataView(image.buffer, image.byteOffset, image.byteLength);
  const pack = ASSETS + d.getUint32(ASSETS + 20, true);
  if (pack + 24 > image.length) return [];
  const index = pack + 2 * d.getUint32(pack + 16, true);
  const data = pack + 2 * d.getUint32(pack + 20, true);
  if (index + 2 * (outer[1].id + 1) > image.length) return [];
  return outer.map(({id}) => data + 2 * d.getUint16(index + 2 * id, true));
}
function matches(image, positions, on) {
  const d = new DataView(image.buffer, image.byteOffset, image.byteLength);
  return positions.length === outer.length && positions.every((at, i) => at + 8 <= image.length &&
    d.getUint16(at, true) === outer[i].type && d.getUint16(at + 6, true) === SPRITE &&
    d.getUint16(at + 4, true) === 72 && d.getUint16(at + 2, true) === (on ? outer[i].fitted : outer[i].stock));
}
function has(image) {
  return matches(image, records(image), true);
}
function apply(image, on) {
  const positions = records(image);
  if (matches(image, positions, on)) return image;
  if (!matches(image, positions, !on)) throw new Error('Unexpected My Lab Egg Calling balloons');
  const d = new DataView(image.buffer, image.byteOffset, image.byteLength);
  positions.forEach((at, i) => d.setUint16(at + 2, on ? outer[i].fitted : outer[i].stock, true));
  return image;
}
root.ParaLabMyLabEggFit = {apply, has};
if (typeof module !== 'undefined') module.exports = root.ParaLabMyLabEggFit;
})(typeof window !== 'undefined' ? window : globalThis);

/* Fit My Lab letters and the invitation, skill-test and Tama-sitting text. */
(function (root) {
'use strict';
const C = root.ParaLabCore || (typeof require === 'function' ? require('../core') : null);
const ASSETS = 0x211000, SECTOR = 0x1A8000, CODE = SECTOR + 0xE00, HOOK = 0x126D28;
const MAGIC = 0x3146544D; // MTF1
const HEADER = 16;
const STOCK = [0x00, 0x88, 0x04, 0x99], FITTED = [0x82, 0xF0, 0x6A, 0xB8];
// Built from device/menu/src/mylab_paradise/text_fit.S for the v1.0.00 layout decoder.
const code = Uint8Array.from((
  '00880499bdf81620174b1b88502b02d19b2a23d025e0242b01d0482b0cd19d2a' +
  '1fd118224a80114b1a88c2f34322012a17d0082a15d211e05b2b12d140f24d23' +
  '9a420ed1094b1a88c2f34322082a02d01b224a8002e01b224a8002e002225242' +
  '0a817df763bf000008170018ea060018').match(/../g), byte => parseInt(byte, 16));
const view = image => new DataView(image.buffer, image.byteOffset, image.byteLength);
const matches = (image, at, bytes) => bytes.every((value, i) => image[at + i] === value);

// The first release placed the leftmost ink on x=2 in Japanese and Korean.
const legacyCode = code.slice();
legacyCode[80] = 24;
function installed(image) {
  return image.length >= SECTOR + HEADER && view(image).getUint32(SECTOR, true) === MAGIC;
}

function has(image) { return installed(image) && matches(image, CODE, code); }

function fitPaper(entry) {
  const h = C.spriteHeader(entry);
  if (h.sw !== 32 || h.sh !== 64 || h.iw !== 5 || h.ih !== 2 ||
      h.numSprites !== 10 || h.flags !== 0xA3 || h.bpp !== 2 || h.numPal !== 1 ||
      h.dataLength > entry.length) throw new Error('Unexpected My Lab letter artwork');
  const source = C.spriteDecode(entry, 0, true).subs[0].data;
  const row = 128 * 4, result = new Uint8ClampedArray(row * 128);
  // Keep both paper edges and the seal at their native scale. Remove four
  // pixels of background per side and 24 blank columns from the ruled paper.
  for (let y = 0; y < 128; y++) {
    const start = y * 160 * 4;
    result.set(source.subarray(start + 4 * 4, start + 68 * 4), y * row);
    result.set(source.subarray(start + 92 * 4, start + 156 * 4), y * row + 64 * 4);
  }
  const template = new Uint8Array(entry);
  template[6] = 8;
  template[12] = 4;
  return C.spriteEncode(template, [{w: 128, h: 128, data: result}], {keepPalette: true});
}

function apply(image, enabled) {
  const fitted = installed(image);
  if (fitted && !matches(image, CODE, code) && !matches(image, CODE, legacyCode))
    throw new Error('Unexpected My Lab letter or text renderer');
  if (enabled === fitted) {
    if (fitted && !has(image)) image.set(code, CODE);
    return image;
  }
  const dv = view(image), pack = ASSETS + dv.getUint32(ASSETS + 36, true);
  const start = pack + dv.getUint32(pack + 179 * 4, true);
  const end = pack + dv.getUint32(pack + 180 * 4, true);
  if (end <= start || end > image.length || !matches(image, HOOK, fitted ? FITTED : STOCK))
    throw new Error('Unexpected My Lab letter or text renderer');
  const entry = image.subarray(start, end);
  if (enabled) {
    const next = fitPaper(entry);
    if (next.length > entry.length || SECTOR + HEADER + next.length > CODE ||
        !image.subarray(SECTOR, SECTOR + HEADER + next.length).every(b => b === 255) ||
        !image.subarray(CODE, CODE + code.length).every(b => b === 255))
      throw new Error('No space to preserve the original My Lab letter');
    // Back up only the changed prefix. The original padding and trailing
    // payload stay exactly where they were in the sprite pack.
    const original = entry.subarray(0, next.length);
    dv.setUint32(SECTOR, MAGIC, true);
    dv.setUint32(SECTOR + 4, next.length, true);
    dv.setUint32(SECTOR + 8, C.crc32(original), true);
    dv.setUint32(SECTOR + 12, C.crc32(next), true);
    image.set(original, SECTOR + HEADER);
    entry.set(next);
    image.set(code, CODE);
    image.set(FITTED, HOOK);
  } else {
    const size = dv.getUint32(SECTOR + 4, true);
    const original = image.subarray(SECTOR + HEADER, SECTOR + HEADER + size);
    if (!size || size > entry.length || SECTOR + HEADER + size > CODE ||
        C.crc32(original) !== dv.getUint32(SECTOR + 8, true) ||
        C.crc32(entry.subarray(0, size)) !== dv.getUint32(SECTOR + 12, true))
      throw new Error('Invalid My Lab text layout or letter backup');
    entry.set(original);
    image.fill(255, SECTOR, SECTOR + HEADER + size);
    image.fill(255, CODE, CODE + code.length);
    image.set(STOCK, HOOK);
  }
  return image;
}

root.ParaLabMyLabTextFit = {apply, has, enabled: installed};
if (typeof module !== 'undefined') module.exports = root.ParaLabMyLabTextFit;
})(typeof window !== 'undefined' ? window : globalThis);

/* Fit the five My Lab researcher cards to Paradise's 128-pixel display. */
(function (root) {
'use strict';
const C = root.ParaLabCore || (typeof require === 'function' ? require('../core') : null);
const ASSETS = 0x211000, BACKUP = 0x1C0000, CAPACITY = 0xB000, HEADER = 20;
const LEGACY = 0x3144434D, MAGIC = 0x3244434D; // MCD1, MCD2
const view = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const read16 = (b, at) => view(b).getUint16(at, true);
const read32 = (b, at) => view(b).getUint32(at, true);
const put16 = (b, at, n) => view(b).setUint16(at, n, true);
const put32 = (b, at, n) => view(b).setUint32(at, n, true);

function has(image) {
  return image.length >= BACKUP + HEADER && read32(image, BACKUP) === MAGIC;
}

function enabled(image) {
  return image.length >= BACKUP + HEADER && [LEGACY, MAGIC].includes(read32(image, BACKUP));
}

// Each row drops exactly 32 columns. Coordinates are in the original 160px
// artwork. Keep every pixel of the emblem, lettering, five stars and barcode.
const bands = [
  [45, [[33, 57], [141, 149]]],                                   // emblem and TAMA LAB masthead
  [61, [[8, 24], [135, 151]]],                                    // name and underline
  [88, [[7, 15], [40, 46], [64, 76], [99, 103], [149, 151]]],     // Lv., rank digit, birthday flag
  [128, [[7, 10], [23, 25], [38, 40], [53, 55], [68, 70], [84, 102], [149, 152]]],
];
const columns = bands.map(([, cuts]) =>
  Array.from({length: 160}, (_, x) => x).filter(x => cuts.every(([a, b]) => x < a || x >= b)));
const fields = [
  [0x24F, 0x2D9F, 0x1055, 86, 80],   // centered name
  [0x250, 0x2D1F, 0x1056, 117, 103],  // month, slash, day on the same banner
  [0x251, 0x2D1F, 0x1057, 126, 112],
  [0x252, 0x2D1F, 0x1058, 135, 121],
];

// All five numerals use palette index 162. Erase just their ink, recovering
// the diagonal background from the same pattern phase in an adjacent gap.
// Sample the original ink mask at pixel centres, keeping each native baseline.
function compactRank(cells, frame) {
  const x = 48, y = [63, 63, 62, 61, 61][frame], w = frame === 0 ? 12 : 16, h = 24;
  const width = frame === 0 ? 10 : 13, height = 20, ink = 162;
  const cell = (sx, sy) => cells[frame * 10 + (sy >> 6) * 5 + (sx >> 5)];
  const index = (sx, sy) => (sy % 64) * 32 + sx % 32;
  const pixel = (sx, sy) => cell(sx, sy)[index(sx, sy)];
  const mask = new Uint8Array(w * h);
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const sx = x + dx, sy = y + dy;
      if (pixel(sx, sy) !== ink) continue;
      mask[dy * w + dx] = 1;
      // The clear band x=40..76, y=56..87 contains no other lettering.
      // Moving (+4,-4) preserves the diagonal and its four-pixel dither.
      for (let bx = 40 + sx % 4; bx <= 76; bx += 4) {
        const by = sy + sx - bx;
        if (by < 56 || by > 87 || (bx >= x && bx < x + w && by >= y && by < y + h)) continue;
        cell(sx, sy)[index(sx, sy)] = pixel(bx, by);
        break;
      }
    }
  }
  const left = x + Math.floor((w - width) / 2), top = y + h - height;
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      const sx = Math.floor((2 * dx + 1) * w / (2 * width));
      const sy = Math.floor((2 * dy + 1) * h / (2 * height));
      if (mask[sy * w + sx]) cell(left + dx, top + dy)[index(left + dx, top + dy)] = ink;
    }
  }
}

function fitCard(entry) {
  const h = C.spriteHeader(entry);
  if (h.sw !== 32 || h.sh !== 64 || h.iw !== 5 || h.ih !== 2 || h.numSprites !== 50 ||
      h.bpp !== 3 || h.flags !== 0xA7 || h.dataLength > entry.length)
    throw new Error('Unexpected My Lab researcher card artwork');
  const {cells} = C.spriteDecode(entry, 0, true);
  for (let frame = 0; frame < 5; frame++) compactRank(cells, frame);
  const out = new Uint8Array(entry.length);
  out.set(entry.subarray(0, h.pixOffset));
  const tiles = 40;
  put16(out, 6, tiles);
  out[12] = 4;
  let pos = h.pixOffset + tiles * 8;
  for (let tile = 0; tile < tiles; tile++) {
    const frame = Math.floor(tile / 8), row = Math.floor(tile % 8 / 4), column = tile % 4;
    const raw = new Uint8Array(32 * 64);
    for (let dy = 0; dy < 64; dy++) {
      const y = row * 64 + dy;
      const map = columns[bands.findIndex(([end]) => y < end)];
      for (let dx = 0; dx < 32; dx++) {
        const x = map[column * 32 + dx];
        raw[dy * 32 + dx] = cells[frame * 10 + row * 5 + (x >> 5)][dy * 32 + x % 32];
      }
    }
    const data = C.rleEncode(raw);
    if (pos + data.length > entry.length) throw new Error('Researcher card artwork exceeds its original slot');
    put32(out, h.pixOffset + tile * 8, pos - h.pixOffset);
    put32(out, h.pixOffset + tile * 8 + 4, data.length);
    out.set(data.map(byte => byte ^ 0x53), pos);
    pos += (data.length + 3) & ~3;
  }
  put32(out, 0, pos);
  return out.subarray(0, pos);
}

function apply(image, enable) {
  const fitted = enabled(image);
  if (enable ? has(image) : !fitted) return image;
  const pack = ASSETS + read32(image, ASSETS + 36);
  const start = pack + read32(image, pack + 180 * 4);
  const end = pack + read32(image, pack + 181 * 4);
  if (end <= start || end > image.length) throw new Error('Invalid My Lab researcher card slot');
  const entry = image.subarray(start, end);
  const layout = ASSETS + read32(image, ASSETS + 20);
  const index = layout + read32(image, layout + 16) * 2;
  const objects = layout + read32(image, layout + 20) * 2;
  const positions = fields.map(([id, type, text, oldX, newX]) => {
    const at = objects + read16(image, index + id * 2) * 2;
    if (read16(image, at) !== type || read16(image, at + (type === 0x2D9F ? 18 : 16)) !== text ||
        read16(image, at + 2) !== (fitted ? newX : oldX))
      throw new Error('Unexpected My Lab researcher card text ' + id.toString(16));
    return at + 2;
  });
  const slot = image.subarray(BACKUP, BACKUP + CAPACITY);
  let original = entry, oldUsed = 0;
  if (fitted) {
    const len = read32(slot, 4), size = read32(slot, 8);
    if (!len || len > slot.length - HEADER || !size || size > entry.length ||
        C.crc32(entry.subarray(0, size)) !== read32(slot, 16))
      throw new Error('Invalid fitted My Lab researcher card');
    const prefix = C.lzDecodeSprite(slot.subarray(HEADER, HEADER + len), size);
    if (C.crc32(prefix) !== read32(slot, 12)) throw new Error('Invalid My Lab researcher card backup');
    original = Uint8Array.from(entry);
    original.set(prefix);
    oldUsed = HEADER + len;
  }
  if (enable) {
    const next = fitCard(original);
    // Bytes past the new payload stay in place. Back up only the overwritten
    // prefix, including its original palette, compression and tile padding.
    const prefix = original.subarray(0, next.length);
    const compressed = C.lzEnc(prefix, true);
    const used = HEADER + compressed.length;
    if (used > slot.length || !slot.subarray(oldUsed, used).every(byte => byte === 255))
      throw new Error('No space for My Lab researcher card backup');
    put32(slot, 0, MAGIC);
    put32(slot, 4, compressed.length);
    put32(slot, 8, prefix.length);
    put32(slot, 12, C.crc32(prefix));
    put32(slot, 16, C.crc32(next));
    slot.set(compressed, HEADER);
    if (oldUsed > used) slot.fill(255, used, oldUsed);
    if (fitted) entry.set(original);
    entry.set(next);
  } else {
    entry.set(original);
    slot.fill(255, 0, oldUsed);
  }
  positions.forEach((pos, i) => put16(image, pos, fields[i][enable ? 4 : 3]));
  return image;
}

root.ParaLabMyLabCardFit = {apply, has, enabled};
if (typeof module !== 'undefined') module.exports = root.ParaLabMyLabCardFit;
})(typeof window !== 'undefined' ? window : globalThis);

/* Narrow the shared My Lab dialogue background without resizing its colored edges. */
(function (root) {
'use strict';
const C = root.ParaLabCore || (typeof require === 'function' ? require('../core') : null);
const ASSETS = 0x211000, SPRITE = 134;
const read32 = (b, i) => (b[i] | b[i + 1] << 8 | b[i + 2] << 16 | b[i + 3] << 24) >>> 0;

// Old tile IDs in fitted order. The original middle column is retained in
// two unused descriptors at the end, so the operation is exactly reversible.
const order = [0, 1, 3, 4, 5, 6, 8, 9, 2, 7];
// Offsets and compressed lengths in this sprite fit in 16 bits. The high
// halves of the last two descriptors are unused by the fitted renderer.
const markAt = [66, 67, 70, 71, 74, 75, 78, 79];
const marker = [80, 78, 76, 70, 73, 84, 48, 49]; // PNLFIT01

function sprite(image) {
  const pack = ASSETS + read32(image, ASSETS + 36);
  return image.subarray(pack + read32(image, pack + SPRITE * 4),
                        pack + read32(image, pack + (SPRITE + 1) * 4));
}

function has(image) {
  const e = sprite(image);
  if (e.length < 24 || e[12] !== 4 || e[6] !== 8 || e[7] !== 0) return false;
  const h = C.spriteHeader(e);
  return h.sw === 32 && h.sh === 64 && h.ih === 2 && h.bpp === 1 && h.flags === 0xA3 &&
    h.numPal === 7 && markAt.every((offset, i) => e[h.pixOffset + offset] === marker[i]);
}

function apply(image, enabled) {
  const fitted = has(image);
  if (enabled === fitted) return image;
  const entry = sprite(image);
  const h = C.spriteHeader(entry);
  if (h.sw !== 32 || h.sh !== 64 || h.ih !== 2 || h.iw !== (fitted ? 4 : 5) ||
      h.numSprites !== (fitted ? 8 : 10) || h.bpp !== 1 || h.numPal !== 7 ||
      h.flags !== 0xA3 || h.dataLength > entry.length ||
      h.pixOffset + 80 > h.dataLength || read32(entry, h.pixOffset) < 80)
    throw new Error('Unexpected My Lab dialogue background');

  // Materialize and check the stock-order table before changing the ROM.
  const before = Uint8Array.from(entry.subarray(h.pixOffset, h.pixOffset + 80));
  if (fitted) markAt.forEach(offset => { before[offset] = 0; });
  const next = new Uint8Array(80);
  order.forEach((stock, i) => {
    const from = fitted ? i : stock, to = fitted ? stock : i;
    next.set(before.subarray(8 * from, 8 * (from + 1)), 8 * to);
  });
  const original = Uint8Array.from(entry);
  if (fitted) {
    original.set(next, h.pixOffset);
    original[6] = 10;
    original[12] = 5;
  }
  const {cells} = C.spriteDecode(original, 0, true);
  if (![2, 7].every(tile => cells[tile].every(pixel => pixel === 0)))
    throw new Error('My Lab dialogue background has artwork in its middle column');

  if (enabled) {
    if (markAt.some(offset => next[offset] !== 0)) throw new Error('My Lab dialogue background cannot store its fit marker');
    markAt.forEach((offset, i) => { next[offset] = marker[i]; });
  }
  entry.set(next, h.pixOffset);
  entry[6] = enabled ? 8 : 10;
  entry[12] = enabled ? 4 : 5;
  return image;
}

root.ParaLabMyLabPanelFit = {apply, has};
if (typeof module !== 'undefined') module.exports = root.ParaLabMyLabPanelFit;
})(typeof window !== 'undefined' ? window : globalThis);

/* Keep the two generator assemblies and its working meter visible on Paradise. */
(function (root) {
'use strict';
const C = root.ParaLabCore || (typeof require === 'function' ? require('../core') : null);
const assets = 0x211000, backup = 0x1D0000, capacity = 0x1000;
const legacyMagic = 0x3146474D, magic = 0x3246474D; // MGF1, MGF2
const view = b => new DataView(b.buffer, b.byteOffset, b.byteLength);
function has(b) {
  return b.length >= backup + 16 && view(b).getUint32(backup, true) === magic;
}

function installed(b) {
  return has(b) || (b.length >= backup + 16 && view(b).getUint32(backup, true) === legacyMagic);
}

// The opaque bounds of both 64px devices are x=4..67 and x=92..155.
// Their frames keep the same size and relative pivot throughout the game.
const objects = [
  [0x420,0x1407,1716,124,72,-1,4], [0x423,0x1407,1712,124,92,-1,4],
  [0x421,0x1407,1711,36,92,1,4], [0x422,0x1407,1715,36,76,1,4],
  [0x424,0x1407,1713,80,82,0,-5], [0x425,0x1447,1714,80,54,0,-5],
  [0x426,0x347E,2,80,54,0,-5], // Native charge rectangle and its clipping bounds.
  [0x42A,0x1007,1709,80,52,0,-5], [0x42B,0x1007,1710,80,100,0,-5],
  [0x430,0x1447,1714,80,54,0,-5],
];

// Before play, during the tutorial, and in all four result animations the
// same assembly is spawned by child animation commands relative to (80,64).
function animationPositions(clip, inset) {
  const demo = clip === 749, result = clip >= 757;
  const fields = [[5,-12,-5],[8,36,-5]];
  if (demo) fields.push([11,36,-5],[33,-10,-5]);
  const first = demo ? 14 : 11;
  fields.push([first,-44,inset],[first+1,28,4],[first+4,44,-inset],[first+5,28,4]);
  const left = first + (result ? 9 : 8), right = left + (result ? 5 : 4);
  fields.push([left,-44,inset],[left+1,14,4],[right,44,-inset],[right+1,24,4]);
  return fields;
}

function cabinet(entry) {
  const {subs, header} = C.spriteDecode(entry, 0, true);
  if (subs.length !== 1 || subs[0].w !== 64 || subs[0].h !== 128 || header.flags !== 0xA7)
    throw new Error('Unexpected My Lab generator cabinet');
  const {data, w} = subs[0], stride = w * 4;
  // Slide the decorative cap down one row within its sprite. Two adjacent
  // rows of housing above the meter window are identical on v1.0.00.
  // This leaves the tip at display row 0 after raising the working meter.
  if (!data.subarray(29 * stride, 30 * stride).every((v, i) => v === data[30 * stride + i]))
    throw new Error('Unexpected My Lab generator cabinet housing');
  data.copyWithin(16 * stride, 15 * stride, 30 * stride);
  return C.spriteEncode(entry, subs, {keepPalette:true, preservePaletteIndices:true});
}

function apply(image, enable) {
  const fitted = installed(image);
  if (enable ? has(image) : !fitted) return image;
  const fromInset = fitted ? (has(image) ? 6 : 12) : 0;
  const toInset = enable ? 6 : 0;
  const d = view(image), h = at => d.getUint16(at, true), w = at => d.getUint32(at, true);
  const pack = assets + w(assets + 20), table = i => pack + 2 * w(pack + i * 4);
  const changes = [];
  function coordinate(at, old, before, after) {
    if (d.getInt16(at, true) !== old + before)
      throw new Error('Unexpected My Lab generator placement');
    if (before !== after) changes.push([at, old + after]);
  }
  for (const [id, type, asset, x, y, dx, dy] of objects) {
    const at = table(5) + 2 * h(table(4) + 2 * id);
    if (h(at) !== type || h(at + 6) !== asset) throw new Error('Unexpected My Lab generator object');
    coordinate(at + 2, x, dx * fromInset, dx * toInset);
    coordinate(at + 4, y, fitted ? dy : 0, enable ? dy : 0);
  }
  const clipStart = id => table(14) + 4 * h(table(13) + id * 2);
  for (const id of [741,749,757,758,759,760]) {
    const at = clipStart(id);
    if (h(at + 4) !== 743 || h(at + 8) !== 744 || h(at + 14) !== 745)
      throw new Error('Unexpected My Lab generator animation');
    const before = animationPositions(id, fromInset);
    animationPositions(id, toInset).forEach(([index, old, delta], i) => {
      coordinate(at + index * 2, old, fitted ? before[i][2] : 0, enable ? delta : 0);
    });
  }
  // The blue teaching arrow follows the left machine.
  for (const i of [3,12,21,30]) coordinate(clipStart(751) + i * 2, -40, fromInset, toInset);

  const sprites = assets + w(assets + 36);
  const start = sprites + w(sprites + 4*1709), end = sprites + w(sprites + 4*1710);
  if (end <= start || end > image.length) throw new Error('Invalid My Lab generator cabinet slot');
  const entry = image.subarray(start, end), slot = image.subarray(backup, backup + capacity);
  let next, used;
  if (!fitted) {
    next = cabinet(entry);
    used = 16 + next.length;
    if (next.length > entry.length || used > slot.length || !slot.subarray(0, used).every(b => b === 255))
      throw new Error('No space to preserve the original generator cabinet');
    const original = entry.subarray(0, next.length);
    d.setUint32(backup, magic, true);
    d.setUint32(backup + 4, next.length, true);
    d.setUint32(backup + 8, C.crc32(original), true);
    d.setUint32(backup + 12, C.crc32(next), true);
    slot.set(original, 16);
  } else {
    const length = w(backup + 4);
    used = 16 + length;
    if (!length || used > slot.length || length > entry.length ||
        C.crc32(entry.subarray(0, length)) !== w(backup + 12))
      throw new Error('Invalid fitted My Lab generator cabinet');
    next = Uint8Array.from(slot.subarray(16, used));
    if (C.crc32(next) !== w(backup + 8)) throw new Error('Invalid My Lab generator cabinet backup');
    if (enable) d.setUint32(backup, magic, true);
    else slot.fill(255, 0, used);
  }
  if (!fitted || !enable) entry.set(next);
  for (const [at, n] of changes) d.setInt16(at, n, true);
  return image;
}
root.ParaLabMyLabGeneratorFit = { apply, has, enabled: installed };
if (typeof module !== 'undefined') module.exports = root.ParaLabMyLabGeneratorFit;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* Add native page indicators to a Paradise ROM that already contains GridFit v1. */
(function (root) {
'use strict';
const XIP = 0x111000, CODE = 0x1a4480, LIMIT = 0x1a4800;
const tag = (image, at) => String.fromCharCode(...image.subarray(at, at + 8));
const hex = s => Uint8Array.from(s.match(/../g) || [], pair => parseInt(pair, 16));

// Regenerate with device/menu/src/mylab_paradise/page_hints.S and page_hints.ld.
// The helper occupies the originally erased gap before GridFit's record table.
const patches = [
  [0x1f100, 'f3f762f8',
    '74f0dcf9'],
  [0x1f264, 'e8f740fb',
    '74f031f9'],
  [0x1f4a4, '06b080bd',
    '74f021b8'],
  [0x3b8f2, '1bf095fb',
    '57f025fe'],
  [0x634d0, 'f4f74ef9',
    '30f055f8'],
  [0x634e4, 'f4f7aaf9',
    '30f050f8'],
  [0x63658, '0a980eb0',
    '2ff0b2bf'],
  [0x93480, '',
    '475041473030303170b582b01d4600230093c3f7c5fd064635b1716b01eb054106f11400aef714fc34b1b16d01eb044106f13800aef70cfc02b070bd544a1288242a08bf10207ef77fbe10b5044674f70bfa4f480088242806d1d4f81c010021c160204600f00af810bd49480088242802d1059800f002f806b080bd70b582b00446d4f81c512888042817d96888042834bf7a267926e96839b1d1f8dc00b0420cd0d1f8140175f79dfcd4f814010021324600230093c3f773fde86002b070bd70b582b005460093c3f76afd064631480068008d012807d12846314679226ff011030024fff790ff304602b070bd28480088492802d04a2800d04f28704710b50c46c4f7f5f809e010b50c4682b04ff0000ccdf800c0c4f751f902b003b4fff7e6ff0bd1d4f81c41e088012806d8009800f114004ff08071aef78afb03bc10bd70b5fff7d4ff1dd10d98c588012d19d9bdf93e60013d0224002e0ad011980e9979226ff00703ae4238bf6ff01903fff74bffae4206d211980e997a226ff00703fff742ff0e98bde870400eb080bd0000081700188c1a0118'],
].map(([offset, old, code]) => ({ at: XIP + offset, old: hex(old), code: hex(code) }));
function has(image) { return tag(image, CODE) === 'GPAG0001'; }

function apply(image, enabled) {
  if (has(image) === enabled) return image;
  if (tag(image, 0x1a4000) !== 'PGRD0001') throw Error('Expected My Lab grid fit before page hints');
  for (const { at, old, code } of patches) {
    // Empty original bytes describe the extension code in the reserved flash gap.
    const current = image.subarray(at, at + code.length);
    const expected = enabled ? old : code;
    if (current.length !== code.length || (at === CODE && at + code.length > LIMIT) ||
        (expected.length ? !expected.every((byte, i) => current[i] === byte) :
          !current.every(byte => byte === 0xff)))
      throw Error('Unexpected My Lab page-hint code at 0x' + at.toString(16));
  }
  for (const { at, old, code } of patches) {
    if (!enabled && !old.length) image.fill(0xff, at, at + code.length);
    else image.set(enabled ? code : old, at);
  }
  return image;
}
const api = { has, apply };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.ParaLabMyLabPageHints = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* Apply the existing four-cell character selector to the simulation results. */
(function (root) {
'use strict';
const XIP = 0x111000, CODE = 0x1a4640, LIMIT = 0x1a4800;
const tag = (image, at) => String.fromCharCode(...image.subarray(at, at + 8));
const hex = s => Uint8Array.from(s.match(/../g) || [], pair => parseInt(pair, 16));

// Regenerate with device/menu/src/mylab_paradise/simulation_fit.S and simulation_fit.ld.
// The helper occupies the originally erased gap before GridFit's record table.
// All four lists use the same native scrollbar and page constructor. Restore
// that constructor's retail return so it doesn't also create corner arrows.
const gridReturn = { at: XIP + 0x63658, old: hex('2ff0b2bf'), code: hex('0a980eb0') };
const patches = [
  [0x9302e, '4a2909d0',
    '00f00bbb'],
  [0x9307a, '4a2b03d0',
    '00f0edba'],
  [0x93576, '4a2800d0',
    '00f077b8'],
  [0x93600, 'fff742ff',
    '00f038f8'],
  [0x93640, '',
    '4753494d303030314b293ff4fcac4a293ff4f9acfff7edbc4b2b3ff414ad4a2b3ff411adfff70bbd4b2818bf4a2818bf4f2870470124fff707bf'],
].map(([offset, old, code]) => ({ at: XIP + offset, old: hex(old), code: hex(code) }));
function installed(image) { return tag(image, CODE) === 'GSIM0001'; }
function has(image) {
  return installed(image) && gridReturn.code.every((b, i) => image[gridReturn.at + i] === b);
}

function apply(image, enabled) {
  const existing = installed(image);
  if (enabled ? has(image) : !existing) return image;
  if (tag(image, 0x1a4480) !== 'GPAG0001') throw Error('Expected My Lab page hints before simulation fit');
  // Older fitted images already own the simulation code. Upgrade only the
  // shared constructor, or leave its existing branch in place on removal.
  const changes = existing && enabled ? [gridReturn] : [...patches, gridReturn];
  if (existing && !enabled && gridReturn.old.every((b, i) => image[gridReturn.at + i] === b))
    changes.pop();
  for (const { at, old, code } of changes) {
    // Empty original bytes describe the extension code in the reserved flash gap.
    const current = image.subarray(at, at + code.length);
    const expected = enabled ? old : code;
    if (current.length !== code.length || (at === CODE && at + code.length > LIMIT) ||
        (expected.length ? !expected.every((byte, i) => current[i] === byte) :
          !current.every(byte => byte === 0xff)))
      throw Error('Unexpected My Lab simulation-fit code at 0x' + at.toString(16));
  }
  for (const { at, old, code } of changes) {
    if (!enabled && !old.length) image.fill(0xff, at, at + code.length);
    else image.set(enabled ? code : old, at);
  }
  return image;
}
const api = { has, enabled: installed, apply };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.ParaLabMyLabSimulationFit = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* Draw the native food sprites at pixel scale in the four-choice food menu. */
(function (root) {
'use strict';
const XIP = 0x111000, CODE = 0x1a46b0, LIMIT = 0x1a4800;
const tag = (image, at) => String.fromCharCode(...image.subarray(at, at + 8));
const hex = s => Uint8Array.from(s.match(/../g) || [], pair => parseInt(pair, 16));

// Regenerate with device/menu/src/mylab_paradise/food_fit.S and food_fit.ld.
// The helper occupies the originally erased gap before GridFit's record table.
const patches = [
  [0x3c52c, '48822898',
    '57f0c4f8'],
  [0x936b0, '',
    '47464f4f30303031488202b501f17c0040f24811aef72cfabde8024028987047'],
].map(([offset, old, code]) => ({ at: XIP + offset, old: hex(old), code: hex(code) }));
function hasLegacy(image) { return tag(image, CODE) === 'GFOO0001'; }

// Draw the cursor between the plate (5) and food (10). The visible outline
// remains on top of the plate without obscuring opaque pixels of the food.
function cursorDepth(view) {
  const assets = 0x211000;
  const pack = assets + view.getUint32(assets + 20, true);
  const table = pack + 2 * view.getUint32(pack + 16, true);
  const data = pack + 2 * view.getUint32(pack + 20, true);
  const record = data + 2 * view.getUint16(table + 2 * 0x274, true);
  if (view.getUint16(record, true) !== 0x1407 || view.getUint16(record + 6, true) !== 218)
    throw Error('Unexpected My Lab food cursor');
  return record + 8;
}

function applyLegacy(image, enabled) {
  if (hasLegacy(image) === enabled) return image;
  if (tag(image, 0x1a4000) !== 'PGRD0001') throw Error('Expected My Lab grid fit before food fit');
  const view = new DataView(image.buffer, image.byteOffset, image.byteLength);
  const depth = cursorDepth(view);
  if (view.getUint16(depth, true) !== (enabled ? 50 : 8))
    throw Error('Unexpected My Lab food cursor depth');
  for (const { at, old, code } of patches) {
    // Empty original bytes describe the extension code in the reserved flash gap.
    const current = image.subarray(at, at + code.length);
    const expected = enabled ? old : code;
    if (current.length !== code.length || (at === CODE && at + code.length > LIMIT) ||
        (expected.length ? !expected.every((byte, i) => current[i] === byte) :
          !current.every(byte => byte === 0xff)))
      throw Error('Unexpected My Lab food-fit code at 0x' + at.toString(16));
  }
  for (const { at, old, code } of patches) {
    if (!enabled && !old.length) image.fill(0xff, at, at + code.length);
    else image.set(enabled ? code : old, at);
  }
  view.setUint16(depth, enabled ? 8 : 50, true);
  return image;
}
const C = root.ParaLabCore || (typeof require === 'function' ? require('../core') : null);
const TILE_CODE = 0x1a46e0, TILE_START = 0x1d8000, TILE_SIZE = 0x8000;
const CHECKSUM = 0xbc;
const tilePatches = [
  [0x7c2c, '01980e90',
    '8bf05cfd'],
  [0x936e0, '',
    '47464f4f3030303201981eb4154909882b2924d11449096809b31f9a4b6e9a4209d001f13401082451f8043b9a4204d0013cf9d113e0002309e0042c01d9012305e0538aa3f21b535a2b08d80233074931f813301bb1c9180e914ff480301ebc0e90704708170018981a011800801d60'],
].map(([offset, old, code]) => ({at: XIP + offset, old: hex(old), code: hex(code)}));
const foodIds = [1307,1308,1310,1312,1314,1316,1318,1320,1322,1324,1361,1363,1365,
  1371,1373,1375,1381,1383,1385,1391,1392,1393,1394,1395,1396,1397];

// Each 3×3 block covers a 4×4 source block. Choose an existing palette
// index by area, giving exterior outlines priority so stems and thin edges
// remain defined. No interpolated colours are introduced, including in
// the partially eaten poses. Place the 24×24 result on a 32×32 native tile.
function compactFood(cell, palette, transparent) {
  const pixels = new Uint8Array(1024).fill(transparent);
  let outline = -1, minLight = Infinity;
  for (const index of new Set(cell)) {
    const c = palette[index];
    const light = 2 * (c >> 11) + 3 * ((c >> 5) & 63) + (c & 31);
    if (index !== transparent && light < minLight) { minLight = light; outline = index; }
  }
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
    const left = 4*x, top = 4*y;
    const weight = new Uint8Array(palette.length);
    for (let sy = Math.floor(top/3); 3*sy < top+4; sy++) {
      const wy = Math.min(top+4,3*sy+3) - Math.max(top,3*sy);
      for (let sx = Math.floor(left/3); 3*sx < left+4; sx++) {
        const wx = Math.min(left+4,3*sx+3) - Math.max(left,3*sx);
        weight[cell[32*sy+sx]] += wx*wy;
      }
    }
    if (weight[transparent] >= 10) continue;
    let color = cell[Math.floor((top+2)/3)*32 + Math.floor((left+2)/3)];
    if (color === transparent) color = outline;
    for (let i = 0; i < weight.length; i++)
      if (i !== transparent && weight[i] > weight[color]) color = i;
    if (weight[transparent] && weight[outline] >= 3) color = outline;
    pixels[(4+y)*32+4+x] = color;
  }
  return pixels;
}

function plateOrCursor(cursor) {
  const pixels = new Uint8Array(1024);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const a = Math.min(x,31-x), b = Math.min(y,31-y);
    let index = 0;
    if (cursor) {
      // Four unconnected L brackets with the original amber outline and fill.
      if (a < 7 && b < 7 && (a < 3 || b < 3)) {
        index = a === 0 || b === 0 || a === 6 || b === 6 || (a >= 2 && b >= 2) ? 1 : 2;
      }
    } else if (a >= 1 && b >= 1 && a+b >= 4) {
      index = a === 1 || b === 1 || a+b === 4 ? 1 : 2;
    }
    pixels[y*32+x] = index;
  }
  return pixels;
}

function packTile(source, id) {
  const {header:h, cells, palettes} = C.spriteDecode(source,0,true);
  const food = id >= 1307;
  if (h.flags !== 0xa7 || h.numPal !== 1 || h.transp !== 0 ||
      (food ? h.bpp !== 2 || h.sw !== 32 || h.sh !== 32 || h.iw !== 1 || h.ih !== 1 :
        h.bpp !== 1 || h.sw !== 16 || h.sh !== 16 || h.iw !== 3 || h.ih !== 3))
    throw Error('Unexpected My Lab food sprite ' + id);
  const frames = food ? cells.map(cell => compactFood(cell,palettes[0],h.transp)) :
    [plateOrCursor(id === 218)];
  const bits = food ? 4 : 2;
  const streams = frames.map(pixels => {
    const raw = new Uint8Array(1024 * bits / 8);
    pixels.forEach((index,i) => { raw[(i*bits)>>3] |= index << ((i*bits)&7); });
    return C.rleEncode(raw).map(byte => byte ^ 0x53);
  });
  let pos = h.pixOffset + frames.length*8;
  const tile = new Uint8Array(pos + streams.reduce((n,s) => n + ((s.length+3)&~3),0));
  const view = new DataView(tile.buffer);
  tile.set(source.subarray(0,h.pixOffset));
  tile[8] = 32; tile[9] = 32; tile[12] = 1; tile[13] = 1;
  view.setUint16(6,frames.length,true);
  streams.forEach((stream,i) => {
    view.setUint32(h.pixOffset+i*8,pos-h.pixOffset,true);
    view.setUint32(h.pixOffset+i*8+4,stream.length,true);
    tile.set(stream,pos);
    pos += (stream.length+3)&~3;
  });
  view.setUint32(0,pos,true);
  return tile;
}

function tilePack(image) {
  const view = new DataView(image.buffer,image.byteOffset,image.byteLength);
  const assets = 0x211000, base = assets + view.getUint32(assets+36,true);
  const offset = i => base + view.getUint32(base+4*i,true);
  const pack = new Uint8Array(TILE_SIZE).fill(255);
  const table = new DataView(pack.buffer);
  pack.fill(0,0,0xc0);
  let pos = 0xc0;
  for (const id of [218,219,...foodIds]) {
    const tile = packTile(image.subarray(offset(id),offset(id+1)),id);
    if (pos+tile.length > pack.length) throw Error('Compact My Lab food tiles exceed reserved space');
    table.setUint16(2*(id < 1307 ? id-218 : id-1307+2),pos,true);
    pack.set(tile,pos);
    pos += tile.length;
  }
  // The pointer table ends before 0xbc. Keep a checksum of the installed
  // bank so removing the patch also works after unrelated sprite edits.
  table.setUint32(CHECKSUM, C.crc32(pack), true);
  return pack;
}

function validBank(slot) {
  const copy = Uint8Array.from(slot);
  const header = new DataView(copy.buffer);
  const stored = header.getUint32(CHECKSUM, true);
  header.setUint32(CHECKSUM, 0, true);
  return stored === C.crc32(copy);
}

function has(image) { return tag(image,TILE_CODE) === 'GFOO0002'; }
function installed(image) { return has(image) || hasLegacy(image); }
function apply(image, enabled) {
  const compact = has(image);
  if (enabled ? compact : !installed(image)) return image;
  if (!enabled && !compact) return applyLegacy(image,false);
  const slot = image.subarray(TILE_START,TILE_START+TILE_SIZE);
  if (slot.length !== TILE_SIZE || !(enabled ? slot.every(b => b === 255) : validBank(slot)))
    throw Error('Unexpected My Lab food tile storage');
  for (const {at,old,code} of tilePatches) {
    const expected = enabled ? old : code;
    if (!code.every((_,i) => image[at+i] === (expected.length ? expected[i] : 255)))
      throw Error('Unexpected My Lab compact food hook at 0x'+at.toString(16));
  }
  const pack = enabled ? tilePack(image) : null;
  // Legacy changes do not overlap these two hooks or the tile bank.
  applyLegacy(image,enabled);
  if (enabled) slot.set(pack); else slot.fill(255);
  for (const {at,old,code} of tilePatches) {
    if (!enabled && !old.length) image.fill(255,at,at+code.length);
    else image.set(enabled ? code : old,at);
  }
  return image;
}
const api = { has, enabled: installed, apply };

if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.ParaLabMyLabFoodFit = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

// Laboratory camera for the optional Paradise screen correction.
(function (root) {
'use strict';
const bytes = hex => Uint8Array.from(hex.match(/../g), pair => parseInt(pair, 16));
const sector = 0x1A9000;
const makeCode = legacy => bytes(
  (legacy ? '4c414250414e3031' : '4c414250414e3032') +
  // Keep the native B test. With fitted menu bars and no A/B chord, a C edge
  // advances the lab controller's private byte modulo three, then calls the
  // normal cursor sound (effect 0, nominal volume 100).
  '10b56df7effae0b918490968184a914217d11849096811f0030f12d104206df7' +
  'e1fa70b1144c246894f840100131032928bf002184f84010002064217ef7c8fb' +
  '002010bd' +
  // For scene 0x20 alone, bias the stock presenter's input pointer by +4096
  // or -4096 bytes. The native source is stored as reversed 256-byte columns;
  // this selects x=0..127 or 32..159 without touching the game framebuffer.
  '0d49098820290cd10a49096849b191f84010012908bf00f58050022908bfa0f5' +
  '8050' + (legacy ? 'f5f71dbc' : 'fcf7c7bf') + '000000f008104d42523230170018181a011808170018');
const jumpCode = makeCode(false), legacyCode = makeCode(true);
const scrollCode = bytes(
  '4c414250414e303310b56df7effae0b91c4909681c4a914217d11c49096811f0' +
  '030f12d104206df7e1fa70b1184c246894f840100131032928bf002184f84010' +
  '002064217ef7c8fb002010bd11490988202913d10e49096881b191f8402008a3' +
  '9a5691f941309342bcbf023381f84130c4bf023b81f8413000eb0320fcf7c0bf' +
  '0010f00000f008104d42523230170018181a011808170018');
// Assembled from device/menu/src/mylab_paradise/lab_pan.S and lab_pan.ld.
const followCode = (revision, step) => bytes(
  '4c414250414e30' + revision + '10b56df7effaf8b934490968344a91421ad13449096811f0' +
  '030f15d104206df7e1fa88b1304c246894f840100131032928bf002184f84010' +
  '012084f84300002064217ef7c5fb002010bd2849098820293ed125490968d9b3' +
  'ca6a42b38a8e032a25d8013291f842309a4203d191f84330ebb904e081f84220' +
  '002381f84330042a02d014a39a5c10e00a6b6ab1d2f8202152b1b2f94a30b2f9' +
  '0e209b180122402b03db0222602b00da002281f8402091f8402009a39a5691f9' +
  '41309342bcbf' + step + '3381f84130c4bf' + step + '3b81f8413000eb0320fcf792bf00010002' +
  '0010f00000f008104d42523230170018181a011808170018');
const slowFollowCode = followCode('34', '02'), code = followCode('35', '04');
const hooks = [
  // The same length operand is passed to both allocation and zero-fill on
  // every entry to the laboratory. Its original 64 bytes keep their layout.
  [0x129DC4, '4020', '4420'],
  [0x146C68, 'cff7c0fc', '62f0cef9'], // B check in the home idle input handler
  // Wrap the fitted presenter at its game call site. The interchangeable
  // boot/game adapters remain byte-identical across menu/firmware updates.
  [0x1647A4, '41f02cbc', '44f055bc', '44f052bc'],
].map(([at, before, after, previous = after]) => [at, bytes(before), bytes(after), bytes(previous)]);

function matches(image, address, expected) {
  return expected.every((byte, i) => image[address + i] === byte);
}
function has(image) {
  return matches(image, sector, code.subarray(0, 8));
}
function hasAdapterHook(image) {
  return matches(image, sector, legacyCode.subarray(0, 8));
}
const previousCodes = [slowFollowCode, scrollCode, jumpCode];
const previousCode = image => previousCodes.find(candidate => matches(image, sector, candidate.subarray(0, 8)));
function isLegacy(image) {
  return hasAdapterHook(image) || Boolean(previousCode(image));
}
function removeLegacy(image) {
  const branch = bytes('0bf024b8');
  if (!matches(image, sector, legacyCode) || !matches(image, 0x19E000, branch) ||
      !hooks.slice(0, 2).every(([at,, after]) => matches(image, at, after)))
    throw new Error('Unexpected experimental My Lab camera code');
  image.set(bytes('00f054bc'), 0x19E000);
  for (const [at, before] of hooks.slice(0, 2)) image.set(before, at);
  image.fill(0xff, sector, sector + legacyCode.length);
}
function apply(image, enabled) {
  if (hasAdapterHook(image)) {
    if (enabled && !image.subarray(sector + legacyCode.length, sector + code.length).every(byte => byte === 0xFF))
      throw new Error('Unexpected My Lab lab camera code or occupied flash');
    removeLegacy(image);
  }
  const previous = has(image) ? code : previousCode(image);
  const installed = Boolean(previous);
  const followHook = previous === code || previous === slowFollowCode;
  if (!enabled && !installed) return image;
  if (image.length !== 0x1000000 ||
      !hooks.every(([at, before, after, old]) =>
        matches(image, at, installed ? (followHook ? after : old) : before)))
    throw new Error('Unexpected My Lab lab camera hooks');
  if ((installed && !matches(image, sector, previous)) ||
      (enabled && !image.subarray(sector + (previous?.length || 0), sector + code.length)
        .every(byte => byte === 0xFF)))
    throw new Error('Unexpected My Lab lab camera code or occupied flash');
  if (enabled && previous === code) return image;
  if (enabled) image.set(code, sector);
  else image.fill(0xFF, sector, sector + previous.length);
  for (const [at, before, after] of hooks) image.set(enabled ? after : before, at);
  return image;
}
root.ParaLabMyLabLabPan = { has, apply, isLegacy, enabled: image => has(image) || isLegacy(image) };
if (typeof module !== 'undefined') module.exports = root.ParaLabMyLabLabPan;
})(typeof window !== 'undefined' ? window : globalThis);

/* Reflow the Chinese November 23 director's letter in place. The other
 * languages and the birthday and New Year greetings use separate strings. */
(function (root) {
'use strict';
const C = root.ParaLabCore || (typeof require === 'function' ? require('../core') : null);
const BREAK = 0xf000;

function letter(image) {
  const view = new DataView(image.buffer, image.byteOffset, image.byteLength);
  const entry = C.nativeTextEntry(image, 0x211000, 7, 0x2a5);
  if (!entry) return null;
  const { start, end } = entry;
  const u16 = at => view.getUint16(at, true);
  // Preserve the ROM's own glyphs in both the stock and the translated
  // Chinese table. “重要” and the two signature dashes are common anchors.
  let important = -1, signature = -1;
  for (let at = start; at + 2 < end; at += 2) {
    if (u16(at) === 0x2261 && u16(at + 2) === 0x1fbf) important = at;
    if (u16(at) === 13 && u16(at + 2) === 13) signature = at;
  }
  if (important <= start || signature < important + 12 || u16(signature - 2) !== BREAK ||
      u16(signature - 4) !== BREAK) return null;
  const fitted = u16(important - 2) === BREAK;
  if ((u16(signature - 6) === BREAK) === fitted) return null;
  return { start: fitted ? important - 2 : important, last: signature - 2, fitted };
}

function has(image) { return letter(image)?.fitted === true; }
function apply(image, enabled) {
  const span = letter(image);
  if (!span) throw Error('Unexpected My Lab November 23 letter');
  if (enabled === span.fitted) return image;
  // Move one existing blank line above the second paragraph. The signature,
  // string length, glyph bytes and additive ARC checksums stay intact.
  const { start, last } = span;
  if (enabled) image.copyWithin(start + 2, start, last);
  else image.copyWithin(start, start + 2, last + 2);
  const at = enabled ? start : last;
  image[at] = BREAK & 255;
  image[at + 1] = BREAK >> 8;
  return image;
}
const api = { has, apply, applicable: image => letter(image) !== null };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.ParaLabMyLabLetterWrap = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* Toys and accessories share the same insufficient-materials message. */
(function (root) {
'use strict';
const C = root.ParaLabCore || (typeof require === 'function' ? require('../core') : null);
const STRING_ID = 0x26d;
const extraGlyphs = {
  '\n': 0xf000, '-': 317, À: 400, Á: 401, Ã: 403, Ä: 404, É: 407, È: 408, Ê: 409,
  も: 49, っ: 66, て: 33, い: 16, る: 55, か: 20, ず: 77, が: 70,
  た: 30, り: 54, な: 35, よ: 52, ち: 31, う: 17, '　': 1, そ: 29,
  ざ: 75, を: 59, え: 18, ら: 53, ぶ: 87, シ: 106, ョ: 149, ッ: 146,
  ピ: 171, ン: 140, グ: 152, で: 83, ね: 38
};
function encode(text) {
  return Array.from(text, ch => extraGlyphs[ch] ?? C.TXT_ENC[ch]);
}
const warnings = [
  [0, 'もっているかずが\nたりないよ\nちがう　そざいを\nえらぶか\nショッピングでかってね',
      'もっているかずが\nたりないよ\nちがうそざいを\nえらぶか\nショッピングで\nかってね'],
  [1, "YOU DON'T HAVE\nENOUGH. PICK\nA DIFFERENT\nMATERIAL OR\nGO SHOPPING.",
      "YOU DON'T\nHAVE ENOUGH.\nPICK A\nDIFFERENT\nMATERIAL OR\nGO SHOPPING."],
  [2, 'QUANTITÉ\nINSUFFISANTE.\nCHOISIS UN\nAUTRE MATÉRIAU\nOU ACHÈTE-LE.',
      'QUANTITÉ\nINSUFFISANTE.\nCHOISIS UN\nAUTRE\nMATÉRIAU OU\nACHÈTE-LE.'],
  [3, 'DU HAST NICHT\nGENUG. WÄHLE\nEIN ANDERES\nMATERIAL\nODER GEHE\nEINKAUFEN.',
      'DU HAST\nNICHT GENUG.\nWÄHLE EIN\nANDERES\nMATERIAL\nODER GEHE\nEINKAUFEN.'],
  [4, 'VOCÊ NÃO TEM\nO SUFICIENTE.\nESCOLHA\nUM MATERIAL\nDIFERENTE\nOU VÁ À LOJA.',
      'VOCÊ NÃO\nTEM O\nSUFICIENTE.\nESCOLHA UM\nMATERIAL\nDIFERENTE OU\nVÁ À LOJA.']
].map(([language, stock, fit]) => ({ language, original: encode(stock), fitted: encode(fit) }));

function entries(image) {
  const view = new DataView(image.buffer, image.byteOffset, image.byteLength);
  const known = [];
  for (const warning of warnings) {
    const entry = C.nativeTextEntry(image, 0x211000, warning.language, STRING_ID);
    if (!entry || entry.end - entry.start !== 2 * (warning.original.length + 1)) continue;
    const matches = words => words.every((word, i) => view.getUint16(entry.start + i * 2, true) === word);
    const fitted = matches(warning.fitted);
    if (fitted || matches(warning.original)) known.push({ entry, warning, fitted });
  }
  return known;
}

function apply(image, enabled) {
  const view = new DataView(image.buffer, image.byteOffset, image.byteLength);
  for (const item of entries(image)) {
    if (item.fitted === enabled) continue;
    const { strings, start } = item.entry;
    const target = enabled ? item.warning.fitted : item.warning.original;
    let delta = 0;
    for (let i = 0; i < target.length; i++) {
      const at = start + 2 * i;
      if (view.getUint16(at, true) === target[i]) continue;
      delta -= image[at] + image[at + 1];
      view.setUint16(at, target[i], true);
      delta += image[at] + image[at + 1];
    }
    view.setUint32(strings + 4, view.getUint32(strings + 4, true) + delta, true);
  }
  return image;
}
const api = {
  has(image) { const known = entries(image); return known.length > 0 && known.every(item => item.fitted); },
  enabled: image => entries(image).some(item => item.fitted),
  applicable: image => entries(image).length > 0,
  apply
};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.ParaLabMyLabCraftWrap = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* First-discovery partner card shared by the field-result scenes. */
(function (root) {
'use strict';

const ASSETS = 0x211000, STUB = 0x1EE000;
const hex = text => Uint8Array.from(text.match(/../g), value => parseInt(value, 16));
const matches = (image, offset, bytes) => bytes.every((v, i) => image[offset + i] === v);
const hooks = [
  [0x126C64, hex('04990020'), hex('c7f0ccb9')],
  [0x16843C, hex('e8f78cfe'), hex('85f008fe')]
];
// Generated from device/menu/src/mylab_paradise/record_badge.S.
const titleCode = hex(
  '04990020bdf81620b2f5ca7f19d10e4a1288552a15d10d4a1288c2f34322092a' +
  '0dd0012a05d152224a808a8801328a8007e0022a05d3072a03d8022040425422' +
  '4a8038f711be000008170018ea06001870b506460c46154663f77ef8b4f5ca7f' +
  '16d10c480088552812d10b480088c0f3432001280cd10021685a48b102311229' +
  'fad3688a0121002818bf02214942318470bd000008170018ea060018'
);
const erased = new Uint8Array(titleCode.length).fill(255);
// Earlier screen-correction builds only adjusted Latin tracking at the first hook.
const legacyCode = erased.slice();
legacyCode.set(hex(
  '04990020bdf81620b2f5ca7f0ed1084a1288552a0ad1074a1288c2f34322' +
  '023a052a03d80220404254224a8038f71cbe08170018ea060018'
));
const fields = [
  // Layout ID, sprite, priority, stock (x, y) and fitted (x, y).
  [0x193, 1462, 50, 11, 11, 26, 10], // Keep the category ball clear of the longest Japanese name.
  [0x199, 105, 15, 32, 55, 36, 55]   // NEW! starts four pixels inside the physical panel.
];

function record(view, id) {
  const pack = ASSETS + view.getUint32(ASSETS + 20, true);
  const index = pack + 2 * view.getUint32(pack + 16, true);
  return pack + 2 * (view.getUint32(pack + 20, true) + view.getUint16(index + 2 * id, true));
}
function badgeEnabled(image) {
  const view = new DataView(image.buffer, image.byteOffset, image.byteLength);
  return view.getUint16(record(view, 0x199) + 2, true) === 36;
}
function has(image) {
  return badgeEnabled(image) && hooks.every(([at, , bytes]) => matches(image, at, bytes)) &&
    matches(image, STUB, titleCode);
}
function apply(image, enabled) {
  const view = new DataView(image.buffer, image.byteOffset, image.byteLength);
  const current = badgeEnabled(image), titleEnabled = matches(image, STUB, titleCode);
  const previousTitle = matches(image, STUB, legacyCode);
  if ((!titleEnabled && !previousTitle && !matches(image, STUB, erased)) ||
      !hooks.every(([at, old, next], i) => matches(image, at, titleEnabled || (previousTitle && i === 0) ? next : old)))
    throw Error('Unexpected My Lab partner record title layout');
  const changes = fields.map(([id, sprite, priority, x, y, fittedX, fittedY]) => {
    const at = record(view, id);
    const word = offset => view.getUint16(at + offset, true);
    const legacyBall = current && !titleEnabled && id === 0x193 && word(2) === 27 && word(4) === 11;
    const knownPosition = word(2) === (current ? fittedX : x) && word(4) === (current ? fittedY : y);
    if ((!knownPosition && !legacyBall) || word(0) !== 0x1407 || word(6) !== sprite || word(8) !== priority)
      throw Error('Unexpected My Lab partner record field 0x' + id.toString(16));
    return [at, enabled ? fittedX : x, enabled ? fittedY : y];
  });
  for (const [at, x, y] of changes) {
    view.setUint16(at + 2, x, true);
    view.setUint16(at + 4, y, true);
  }
  if (enabled !== titleEnabled || previousTitle) {
    image.set(enabled ? titleCode : erased, STUB);
    for (const [at, old, next] of hooks) image.set(enabled ? next : old, at);
  }
  return image;
}

const api = { has, enabled: badgeEnabled, apply };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.ParaLabMyLabRecordBadge = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

// My Lab v1.0.00 confirmation prompts and Traditional Chinese dialogue.
(function (root) {
'use strict';
const C = root.ParaLabCore || (typeof require === 'function' ? require('../core') : null);
const ASSETS = 0x211000, SECTOR = 0x1E2000, HOOK = 0x126D2C;
const hex = str => Uint8Array.from(str.match(/../g), b => parseInt(b, 16));
const marker = hex('444c475752503031'); // DLGWRP01
const stockHook = hex('088003e0'), fitHook = hex('bbf078b9');
// Continues after the existing text-layout decoder. The displaced STRH writes
// the native text ID. For the six chosen scenes and confirmation record 0x9D,
// set X to 28 (visible ink starts at panel x=6). The Latin-language versions
// use the same -2 px tracking as the existing translated confirmation screens.
const marginCode = hex(
  '0880bdf816209d2a1ad10e4a1288242a09d0472a07d0482a05d04f2a03d0' +
  '502a01d0642a0cd11c224a80074a1288c2f34322012a04d0082a02d20222' +
  '52420a8144f76abe08170018ea060018');
// Number of native glyphs on each line. Keep the existing number of breaks so
// all text records and all nine language tables retain their original addresses.
const paragraphs = [
  [615, [0x49C8EAE6, 0xFD39026C], [7,5,0,5,12], [7,5,0,9,8]], // skill-test reward
  [629, [0x99A98C7F, 0xFE1AA9F4], [7,5,10], [7,8,7]],          // sending a crafted item
  [637, [0x80EC0486, 0x1EC67B37], [8,5,7,6,3,10], [8,5,7,6,5,8]], // sending special food
  [639, [0xB61B5D1F, 0x6214AC8D], [3,11], [5,9]],              // confirm sending food
  [640, [0x5FF00C6C, 0x0124F6AB], [9,9,11,6], [9,9,9,8]],     // replacing a garden Tama
  [641, [0x93CFB6EC, 0x0680671C], [4,10], [8,6]],              // confirm replacement
];
const same = (a, offset, b) => b.every((v, i) => a[offset + i] === v);
function hasChinese(rom) { return same(rom, SECTOR, marker); }
function wrap(glyphs, lengths) {
  const result = new Uint8Array((glyphs.length + lengths.length) * 2);
  const view = new DataView(result.buffer);
  let start = 0, offset = 0;
  for (const length of lengths) {
    for (const glyph of glyphs.slice(start, start + length)) {
      view.setUint16(offset, glyph, true);
      offset += 2;
    }
    start += length;
    view.setUint16(offset, start === glyphs.length ? 0 : 0xF000, true);
    offset += 2;
  }
  return result;
}
function applyChinese(rom, enabled) {
  const installed = hasChinese(rom);
  if (enabled === installed) return rom;
  if (rom.length !== 0x1000000 || !same(rom, HOOK, installed ? fitHook : stockHook) ||
      (installed ? !same(rom, SECTOR + 32, marginCode) :
        rom.subarray(SECTOR, SECTOR + 4096).some(b => b !== 255)))
    throw new Error('Unexpected My Lab dialogue hook or reserved sector');
  const changes = [];
  let mask = installed ? rom[SECTOR + marker.length] : 0;
  if (installed && (mask >= (1 << paragraphs.length) ||
      rom[SECTOR + marker.length + 1] !== (mask ^ 255)))
    throw new Error('Invalid My Lab wrapped dialogue list');
  paragraphs.forEach(([id, checksums, stock, fit], index) => {
    if (installed && !(mask & (1 << index))) return;
    const entry = C.nativeTextEntry(rom, ASSETS, 7, id - 1);
    if (!entry) return;
    const {start, end} = entry;
    const glyphs = [];
    for (let at = start; at < end - 2; at += 2) {
      const glyph = rom[at] | rom[at + 1] << 8;
      if (glyph !== 0xF000) glyphs.push(glyph);
    }
    if (glyphs.length !== stock.reduce((sum, n) => sum + n, 0)) return;
    const original = wrap(glyphs, stock), wrapped = wrap(glyphs, fit);
    // Stock Chinese and the community font use different codes for some
    // identical characters. Leave independently edited dialogue as supplied.
    if (original.length !== end - start || !checksums.includes(C.crc32(original)) ||
        !same(rom, start, installed ? wrapped : original)) return;
    changes.push([start, enabled ? wrapped : original]);
    mask |= 1 << index;
  });
  for (const [at, bytes] of changes) rom.set(bytes, at);
  rom.set(enabled ? fitHook : stockHook, HOOK);
  if (enabled) {
    rom.set(marker, SECTOR);
    rom[SECTOR + marker.length] = mask;
    rom[SECTOR + marker.length + 1] = mask ^ 255;
    rom.set(marginCode, SECTOR + 32);
  } else {
    rom.fill(255, SECTOR, SECTOR + marker.length + 2);
    rom.fill(255, SECTOR + 32, SECTOR + 32 + marginCode.length);
  }
  return rom;
}
// DLGWRP01 ROMs also remain removable when upgrading to the other languages.
const DRAW_SECTOR = 0x1E3000, DRAW_HOOK = 0x15089C;
const drawMarker = hex('444c47414c4c3031'); // DLGALL01
const drawStock = hex('80b598b0'), drawHook = hex('92f0c0bb');
const DRAW_CODE = DRAW_SECTOR + 32;
const LEGACY_DRAW_SIZE = 251, LEGACY_DRAW_CRC = 0x015F1C34;
// Assembled from device/menu/src/mylab_paradise/dialog_draw.S.
const drawCode = hex(
  '70b50446234909885c2903d0462939d3502937d820480088c0f343200138082830d81e4a536b' +
  '1a4402eb00135b691a445c2909d140f2a02332f8133002eb43032668b3421bd01de00ff25e05' +
  '2b78cbb18b4212d16b8832f8133002eb43032668b3420ad105f104031b565bb1268c23842046' +
  '00f00af8268470bd0e35e6e70ff22003f1e72046bde8704080b598b06df7f7bb000008170018' +
  'ea06001800102160fefe00ff00fffe00000046003e02000000000000fe000000470047020000' +
  'ff00ff00fe0000004800670200fefefefefffe00ff004e007502fe0000ffff00000000004f00' +
  '7d02fefffefefffefe00fe004f007f02ff00000000000000fe004f008002fe00ffffffffff00' +
  'fe004f008102ff00000000000000ff0050008102ff00000000000000ff0000');
// Indexed within the native word stream. Positive positions turn a space
// into a break, negative positions join two lines with a native space.
const latinBreaks = [
  [1, 629, 926523449, 7, -12, 18, 45],
  [1, 637, 3562039341, -30, 36],
  [1, 640, 567164633, 10, -12, -17, 22, -26, 34, -41, 46],
  [2, 629, 3035315502, 26, -32, 37],
  [2, 640, 3228099360, 31],
  [4, 640, 2835744617, 41],
  [5, 629, 1242278201, 6, 35, -38, 41, -50, 53],
  [6, 629, 3426449800, 15, 48, -55, 61],
];
function has(rom) {
  return hasChinese(rom) && same(rom, DRAW_SECTOR, drawMarker) && same(rom, DRAW_CODE, drawCode);
}
function enabled(rom) { return hasChinese(rom) || same(rom, DRAW_SECTOR, drawMarker); }
function apply(rom, on) {
  const installed = same(rom, DRAW_SECTOR, drawMarker);
  if (!installed && !on) return applyChinese(rom, false);
  const current = installed && same(rom, DRAW_CODE, drawCode);
  const legacy = installed && !current &&
    C.crc32(rom.subarray(DRAW_CODE, DRAW_CODE + LEGACY_DRAW_SIZE)) === LEGACY_DRAW_CRC;
  if (rom.length !== 0x1000000 || !same(rom, DRAW_HOOK, installed ? drawHook : drawStock) ||
      (installed ? !(current || legacy) :
        rom.subarray(DRAW_SECTOR, DRAW_SECTOR + 4096).some(b => b !== 255)))
    throw new Error('Unexpected My Lab localized dialogue renderer');
  const dv = new DataView(rom.buffer, rom.byteOffset, rom.byteLength);
  const changes = [];
  let mask = installed ? dv.getUint16(DRAW_SECTOR + 8, true) : 0;
  if (installed && dv.getUint16(DRAW_SECTOR + 10, true) !== (mask ^ 0xffff))
    throw new Error('Invalid My Lab localized dialogue list');
  if (installed && on) {
    if (legacy && rom.subarray(DRAW_CODE + LEGACY_DRAW_SIZE, DRAW_CODE + drawCode.length).some(b => b !== 255))
      throw new Error('No space for My Lab researcher card text correction');
    applyChinese(rom, true);
    if (legacy) rom.set(drawCode, DRAW_CODE);
    return rom;
  }
  let strings, checksumDelta = 0;
  latinBreaks.forEach(([language, id, checksum, ...positions], index) => {
    if (installed && !(mask & (1 << index))) return;
    const e = C.nativeTextEntry(rom, ASSETS, language, id - 1);
    if (!e || positions.some(p => e.start + 2 * Math.abs(p) + 2 > e.end)) return;
    const original = Uint8Array.from(rom.subarray(e.start, e.end));
    const view = new DataView(original.buffer);
    for (const p of positions) {
      const prev = p < 0 ? 0xf000 : 305, next = p < 0 ? 305 : 0xf000;
      if (view.getUint16(2 * Math.abs(p), true) !== (installed ? next : prev)) return;
      view.setUint16(2 * Math.abs(p), prev, true);
    }
    if (C.crc32(original) !== checksum) return;
    strings = e.strings;
    mask |= 1 << index;
    for (const p of positions) {
      const at = e.start + 2 * Math.abs(p), next = (p > 0) === on ? 0xf000 : 305;
      checksumDelta += (next & 255) + (next >> 8) - rom[at] - rom[at + 1];
      changes.push([at, next]);
    }
  });
  applyChinese(rom, on);
  for (const [at, next] of changes) dv.setUint16(at, next, true);
  if (checksumDelta) dv.setUint32(strings + 4, dv.getUint32(strings + 4, true) + checksumDelta, true);
  rom.set(on ? drawHook : drawStock, DRAW_HOOK);
  if (on) {
    rom.set(drawMarker, DRAW_SECTOR);
    dv.setUint16(DRAW_SECTOR + 8, mask, true);
    dv.setUint16(DRAW_SECTOR + 10, mask ^ 0xffff, true);
    rom.set(drawCode, DRAW_CODE);
  } else {
    rom.fill(255, DRAW_SECTOR, DRAW_SECTOR + 12);
    rom.fill(255, DRAW_CODE, DRAW_CODE + (legacy ? LEGACY_DRAW_SIZE : drawCode.length));
  }
  return rom;
}
root.ParaLabMyLabDialogWrap = {apply, has, enabled};
if (typeof module !== 'undefined') module.exports = root.ParaLabMyLabDialogWrap;
})(typeof window !== 'undefined' ? window : globalThis);

/* The "How to play" banner shares this tiled artwork across the minigames. */
(function (root) {
'use strict';
const C = root.ParaLabCore || (typeof require === 'function' ? require('../core') : null);
const assets = 0x211000, sprite = 1598, stockCRC = 0xAB25A60F;
const kept = [0,1,3,4,5,6,8,9];
const order = [];
for (let y = 0; y < 3; y++) for (const x of kept) order.push(10*y + x);
// Keep removed descriptors after the 24 used tiles, so disabling is lossless.
for (let y = 0; y < 3; y++) order.push(10*y + 2,10*y + 7);
function artwork(image) {
  const d = new DataView(image.buffer,image.byteOffset,image.byteLength);
  const pack = assets + d.getUint32(assets+36,true);
  const start = pack + d.getUint32(pack + sprite*4,true);
  const end = pack + d.getUint32(pack + (sprite+1)*4,true);
  if (end-start !== 844 || end > image.length) return null;
  return image.subarray(start,end);
}
function reorder(data,on) {
  const out = Uint8Array.from(data);
  const table = 56, stride = 8;
  order.forEach((oldTile,newTile) => {
    const from = table+(on ? oldTile : newTile)*stride;
    const to = table+(on ? newTile : oldTile)*stride;
    out.set(data.subarray(from,from+stride),to);
  });
  out[6] = on ? 24 : 30;
  out[12] = on ? 8 : 10;
  return out;
}
function artworkState(data) {
  if (!data) return null;
  if (C.crc32(data) === stockCRC) return false;
  if (data[6] === 24 && data[12] === 8 && C.crc32(reorder(data,false)) === stockCRC) return true;
  return null;
}
// These cards are centred by the game. Move only existing spaces and breaks;
// the text tables keep their native lengths and their original glyphs.
const breakGlyph = 0xF000;
const extraGlyphs = { '-':317, 'É':407, 'Ü':422 };
function encode(text) {
  return Array.from(text, letter => letter === '|' ? breakGlyph : (C.TXT_ENC[letter] ?? extraGlyphs[letter]));
}
const cards = [
  [2,573,"QU'EN DIS-TU?||DEMANDONS.","QU'EN|DIS-TU?||DEMANDONS."],
  [3,573,"WIE FÜHLT SICH|DAS AN? FRAGEN|WIR NACH.","WIE FÜHLT|SICH DAS AN?|FRAGEN WIR|NACH."],
  [1,582,"YOU CAN LET|THE VARIOUS|TAMAS|IN THE GARDEN|PLAY WITH THE|PARADISE|DEVICE|TAMAS.",
         "YOU CAN LET|THE VARIOUS|TAMAS IN THE|GARDEN PLAY|WITH THE|PARADISE|DEVICE|TAMAS."],
  [2,582,"TU PEUX|LAISSER LES|TAMAGOTCHIS|DU JARDIN|JOUER AVEC LES|APPAREILS|TAMAGOTCHIS|PARADISE.",
         "TU PEUX|LAISSER LES|TAMAGOTCHIS|DU JARDIN|JOUER AVEC|LES APPAREILS|TAMAGOTCHIS|PARADISE."],
  [2,584,"CHOISIS LE|TAMAGOTCHI|AVEC LEQUEL|TU VEUX JOUER.","CHOISIS LE|TAMAGOTCHI|AVEC LEQUEL|TU VEUX|JOUER."],
  [5,584,"ELIGE CON QUÉ|TAMAGOTCHI|QUIERES JUGAR.","ELIGE|CON QUÉ|TAMAGOTCHI|QUIERES|JUGAR."],
  [6,584,"SCEGLI CON|QUALE|TAMAGOTCHI|VUOI GIOCARE.","SCEGLI CON|QUALE|TAMAGOTCHI|VUOI|GIOCARE."],
].map(([language,id,before,after]) => ({language,id,original:encode(before),fitted:encode(after)}));
function matchingCards(image) {
  const d = new DataView(image.buffer,image.byteOffset,image.byteLength);
  const result = [];
  for (const card of cards) {
    const entry = C.nativeTextEntry(image,assets,card.language,card.id);
    if (!entry || entry.end-entry.start !== (card.original.length+1)*2) continue;
    const matches = words => words.every((w,i) => d.getUint16(entry.start+2*i,true) === w);
    const fitted = matches(card.fitted);
    if (fitted || matches(card.original)) result.push({card,entry,fitted});
  }
  return result;
}
function has(image) {
  const art = artworkState(artwork(image)), entries = matchingCards(image);
  return art !== false && (art === true || entries.length > 0) && entries.every(item=>item.fitted);
}
function enabled(image) {
  return artworkState(artwork(image)) === true || matchingCards(image).some(item=>item.fitted);
}
function applicable(image) {
  return artworkState(artwork(image)) !== null || matchingCards(image).length > 0;
}
function apply(image,on) {
  const data = artwork(image), fitted = artworkState(data);
  const entries = matchingCards(image);
  const d = new DataView(image.buffer,image.byteOffset,image.byteLength);
  if (fitted !== null && fitted !== on) data.set(reorder(data,on));
  for (const {card,entry,fitted} of entries) {
    if (fitted === on) continue;
    const words = on ? card.fitted : card.original;
    let delta = 0;
    words.forEach((word,i) => {
      const at = entry.start+2*i;
      if (d.getUint16(at,true) === word) return;
      delta -= image[at]+image[at+1];
      d.setUint16(at,word,true);
      delta += image[at]+image[at+1];
    });
    d.setUint32(entry.strings+4,d.getUint32(entry.strings+4,true)+delta,true);
  }
  return image;
}
root.ParaLabMyLabTutorialFit = {apply,has,enabled,applicable};
if (typeof module !== 'undefined') module.exports = root.ParaLabMyLabTutorialFit;
})(typeof globalThis !== 'undefined' ? globalThis : this);

// Firmware profiles supported by the Paradise port.
(function (root) {
'use strict';
const C = root.ParaLabCore || (typeof require === 'function' ? require('../core') : null);
const M = root.ParaLabMyLab || (typeof require === 'function' ? require('../mylab.js') : null);
const SIZE = 0x1000000, HEADER = 0x100000, CHUNK = 0x4000;
const crc = (rom, start, length) => C.crc32(rom.subarray(start, start + length));
const text = (rom, offset, length) => String.fromCharCode(...rom.subarray(offset, offset + length));
const view = rom => new DataView(rom.buffer, rom.byteOffset, rom.byteLength);

// CRCs of every 16 KiB of the retail game XIP, in order, after undoing screen
// corrections. Alternatives are the Computer launcher, language selector,
// Paradise GPIO/presenter/wheel/sleep fixes and their supported earlier forms.
// Graphics, localized strings, Garden records, and all save slots are outside.
const gameChunks = [
  [0x78F569CB],
  [0x873FE43F, 0x0057CB13],
  [0x74D187B3],
  [0x3A1541E0],
  [0x533B7A1D, 0xE09ECC61],
  [0xA7D05CEE, 0x38C8D069],
  [0x585EA2B4],
  [0x63744F83, 0x77BDA112, 0xE42B73AC],
  [0xA6BCA415],
  [0xDDDAF3C3],
  [0xA69A9FD5, 0xFB13BFE4],
  [0x92DC603B],
  [0x31D644E1],
  [0x06639C89, 0x8A618CAF, 0x8EF0FCAC, 0x3FDDCFA7, 0xB3DFDF81, 0x3B4CBFA4],
  [0xE1E376B3],
  [0x47E74027],
  [0x13680197],
  [0x94D058ED, 0x1BF5F3C4, 0x3BB215C8],
  [0xE1841AEC],
  [0x04025FE6],
  [0x8EE3FDE9, 0x4A4E2D44],
  [0xB76FB56F],
  [0x4F9B65F2],
  [0x42BE31DE, 0x9DB7E455],
  [0x89D94F1A, 0xFF45B559],
  [0x04981E15, 0xFC6DF7B4, 0xF6D388A2],
  [0xA7D525F4, 0x3AF14D01, 0x41C0EC8C, 0xF866C3FC],
  [0xAEBE3A7D],
  [0x07B87534],
  [0x98C723A3],
  [0xBBDE41EE],
];
const adapterCrcs = [
  0x378CEC2E, 0xC4579999, 0x240AA59A, 0x238F6826, 0x3105BF25, 0x3559256E,
  0xE0722EA2, 0x8D1A5666, 0x23F0417B, 0x59D8A174, 0x752BE1D5, 0x365F6437,
  0x33A78456, 0xE7EE2CF1, 0xB5EC9F70, 0x4E6E4393, 0x36E7C760, 0xF04D170E, 0x3756C98E,
  0xF1F45280, 0xD716BE79, 0xD0EAC738, 0xEEDB0921, 0x36F205C2, 0x3D7CD023,
  0xCF6CBD0B, 0xBBB6F193, 0x5F943511, 0x7F72C36B, 0xEE2CECFC,
];
const isKnownAdapterCrc = crc => adapterCrcs.includes(crc);
const profiles = new Map([
  ['1.0.00', [{
    id: 'mylab-1.0.00-retail',
    trailer: 0xA6B000,
    headerCrc: 0x6DEFC54A,
    assets: 0x211000,
    assetEntries: 24,
    languageEntries: 9,
    minSprites: 1749,
    pram: 0x101000,
    pramCrc: { native: 0xFDD503FA, paradise: 0xA99EC765 },
    sleepPage: 0x110000,
    sleepCrc: 0xFFC5881E,
    sleepDiagnostic: { offset: 0x19D108, crc: 0xD24EFE8B },
    xip: 0x111000,
    gameChunks,
    adapter: { game: 0x19E000, boot: 0x45000, legacyCrc: 0xCF4A0E9D },
    display: { entry: 0x1647A4, native: 0xB082B580, paradise: 0xBC2CF039 },
  }]],
]);
function candidates(rom) {
  let version = null;
  if (ArrayBuffer.isView(rom) && rom.BYTES_PER_ELEMENT === 1 && rom.length === SIZE &&
      text(rom, HEADER, 8) === 'SN_FWIN\0') {
    const field = text(rom, HEADER + 8, 8).replace(/\0+$/, '');
    version = /^v(\d+\.\d+\.\d+)$/.exec(field)?.[1] || null;
  }
  const matches = (profiles.get(version) || []).filter(profile =>
    crc(rom, HEADER, 4096) === profile.headerCrc &&
    crc(rom, profile.trailer, 4096) === profile.headerCrc);
  return { version, matches };
}
function archive(rom, offset, count, limit) {
  const v = view(rom);
  if (offset + 16 + count * 16 > limit || text(rom, offset, 4) !== 'ARC2' ||
      v.getUint32(offset + 12, true) !== count) return false;
  const length = v.getUint32(offset + 8, true);
  const end = offset + 16 + length;
  if (end > limit) return false;
  let previous = 16 + 16 * count;
  for (let i = 0; i < count; i++) {
    const desc = offset + 16 + i * 16, at = v.getUint32(desc + 4, true);
    const size = v.getUint32(desc + 8, true);
    if (v.getUint32(desc, true) || at < previous || v.getUint32(desc + 12, true) > size ||
        offset + at + size > end) return false;
    previous = at + size;
  }
  return v.getUint32(offset + 4, true) === C.arcChecksum(rom, offset, length);
}
function assetsSupported(rom, { assets, trailer, assetEntries, languageEntries, minSprites }) {
  if (!archive(rom, assets, assetEntries, trailer)) return false;
  const v = view(rom), read = at => v.getUint32(at, true);
  const strings = assets + read(assets + 52);
  if (!archive(rom, strings, languageEntries, strings + read(assets + 60))) return false;
  const sprites = assets + read(assets + 36), size = read(assets + 44);
  if (size < 4 || read(sprites) % 4 || read(sprites) < 4 * minSprites || read(sprites) > size / 6)
    return false;
  const indexSize = read(sprites);
  for (let i = 0; i < indexSize; i += 4) {
    const off = read(sprites + i), next = i + 4 < indexSize ? read(sprites + i + 4) : size;
    if (off < indexSize || off + 24 > next || next > size) return false;
    const at = sprites + off;
    if (read(at) > next - off ||
        v.getUint16(at + 6, true) * rom[at + 8] * rom[at + 9] > 0x1000000) return false;
  }
  return true;
}
function inspect(rom, operationsFor, firmwareOnly = false) {
  const { version, matches } = candidates(rom);
  const fail = reason => ({ supported: false, state: null, version, reason, portSupported: false });
  if (!matches.length) return fail('Unrecognized My Lab firmware header or trailer');
  const results = matches.map(profile => inspectProfile(rom, profile, version, operationsFor(profile.id), firmwareOnly));
  const identified = results.filter(result => result.profileId);
  if (identified.length > 1) return fail('Ambiguous My Lab firmware profile');
  return identified[0] || results[0];
}

function inspectProfile(rom, profile, version, operations, firmwareOnly) {
  let profileId = null, portSupported = false;
  const fail = reason => ({ supported: false, state: null, version, reason, profileId, portSupported });
  try {
    const mode = operations?.status(rom);
    if (!mode) return fail('Unrecognized My Lab launcher');
    const port = M.hasParadisePortMarker(rom);
    const source = port ? 'paradise' : mode === 'install' ? 'stock' : 'native-menu';
    const { pram, pramCrc, sleepPage, sleepCrc, sleepDiagnostic, xip, gameChunks, adapter, display } = profile;
    const sleepHandler = crc(rom, sleepPage, 4096);
    const diagnostic = port && /^P[LX]MLSLPD$/.test(text(rom, sleepDiagnostic.offset, 8)) &&
      sleepHandler === sleepDiagnostic.crc;
    if (crc(rom, pram, sleepPage - pram) !== pramCrc[port ? 'paradise' : 'native'] ||
        (sleepHandler !== sleepCrc && !diagnostic) || crc(rom, xip, CHUNK) !== gameChunks[0][0])
      return fail('Unrecognized My Lab game program');

    // Port normalization reads existing screen assets and must validate them first.
    if (port && !assetsSupported(rom, profile)) return fail('Unrecognized My Lab asset layout');
    const state = port ? operations.state(rom) : false;
    const plain = port || !firmwareOnly ? Uint8Array.from(rom) : rom;
    const normalized = port ? operations.edit(plain, false) : plain;
    let legacyPort = false;
    if (port) {
      const gameAdapter = crc(normalized, adapter.game, 4096);
      legacyPort = gameAdapter === adapter.legacyCrc;
      if ((!legacyPort && !isKnownAdapterCrc(gameAdapter)) || gameAdapter !== crc(normalized, adapter.boot, 4096))
        return fail('Unrecognized Paradise display adapter');
      if (legacyPort) operations.upgradeLegacyGameCode(normalized);
      operations.normalizeSceneWheel(normalized);
      operations.normalizePanelPads(normalized);
    }
    if (!gameChunks.every((allowed, i) => allowed.includes(crc(normalized, xip + i * CHUNK, CHUNK))))
      return fail('Unrecognized My Lab game program');
    profileId = profile.id;
    portSupported = !port;
    if (!port && firmwareOnly) return { supported: false, state: null, version, source, profileId, portSupported };
    if (!port) {
      if (!assetsSupported(rom, profile)) return fail('Unrecognized My Lab asset layout');
      const v = view(normalized);
      if (v.getUint32(display.entry, true) !== display.native)
        return fail('Unrecognized My Lab display entry');
      v.setUint32(display.entry, display.paradise, true);
      operations.prepareWheel(normalized);
    }
    const fitted = operations.edit(normalized, true);
    const restored = operations.edit(fitted, false);
    for (let i = 0; i < normalized.length; i++) {
      if (normalized[i] !== restored[i]) return fail('My Lab screen corrections do not restore the original data');
    }
    return { supported: true, state, version, source, profileId, portSupported, legacyPort };
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Unrecognized My Lab screen layout');
  }
}
root.ParaLabMyLabScreenSupport = {inspect, isKnownAdapterCrc};
if (typeof module !== 'undefined') module.exports = root.ParaLabMyLabScreenSupport;
})(typeof window !== 'undefined' ? window : globalThis);


globalThis.ParaLabFlash=Object.freeze({
 FLASH_SIZE:0x1000000,
 RESCUE_OFF:0xff0000,
 flashToolRevision(){return 0;},
 rescueBlock(app,header){
   if(app?.length!==16 || header?.length<0x1000)return null;
   const b=new Uint8Array(0x10000).fill(255);b.set(app);
   const h=Uint8Array.from(header.subarray(0,0x1000));
   const v=new DataView(h.buffer);
   v.setUint32(8,v.getUint32(8,true)&~1,true);
   v.setUint32(0x10,0x60ff0000,true);v.setUint32(0x14,0xe000,true);
   v.setUint32(0x24,globalThis.ParaLabCore.crc32(b.subarray(0,0xe000)),true);
   h.fill(0,0x80,0x84);b.set(h,0xe000);return b;
 }
});

/* Shared My Lab menu installer for the offline Studio and the CLI. */
(function (root) {
'use strict';
const dependency = (name, path) => root[name] || (typeof require === 'function' ? require(path) : null);
const C = dependency('ParaLabCore', '../core');
const F = dependency('ParaLabFeld', '../feld');
const FL = dependency('ParaLabFlash', '../flash');
const M = dependency('ParaLabMyLab', '../mylab.js');
const S = dependency('ParaLabVisit', '../visit');
const labPan = dependency('ParaLabMyLabLabPan', './lab_pan');
const screenSupport = dependency('ParaLabMyLabScreenSupport', './screen_support');
const gamesFit = dependency('ParaLabMyLabGamesFit', './games_fit');
const screenCorrections = [
  dependency('ParaLabMyLabGridFit', './grid_fit'),
  dependency('ParaLabMyLabItemFit', './item_fit'),
  gamesFit,
  dependency('ParaLabMyLabBubbleFit', './bubble_fit'),
  dependency('ParaLabMyLabPuzzleFit', './puzzle_fit'),
  dependency('ParaLabMyLabEggFit', './egg_fit'),
  dependency('ParaLabMyLabTextFit', './text_fit'),
  dependency('ParaLabMyLabCardFit', './card_fit'),
  dependency('ParaLabMyLabPanelFit', './panel_fit'),
  dependency('ParaLabMyLabGeneratorFit', './generator_fit'),
  dependency('ParaLabMyLabPageHints', './page_hints'),
  dependency('ParaLabMyLabSimulationFit', './simulation_fit'),
  dependency('ParaLabMyLabFoodFit', './food_fit'),
  labPan,
  dependency('ParaLabMyLabLetterWrap', './letter_wrap'),
  dependency('ParaLabMyLabCraftWrap', './craft_wrap'),
  dependency('ParaLabMyLabRecordBadge', './record_badge'),
  dependency('ParaLabMyLabDialogWrap', './dialog_wrap'),
  dependency('ParaLabMyLabTutorialFit', './tutorial_fit'),
];
const encoder = new TextEncoder();
const tag = (bytes, offset, size) => String.fromCharCode(...bytes.subarray(offset, offset + size));
// My Lab tags start with PLML. ParaLab 0.2.178 and earlier wrote PXML; reads accept both.
const labTag = (bytes, offset) => { const text = tag(bytes, offset, 8); return text.startsWith('PXML') ? 'PLML' + text.slice(4) : text; };
const view = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const u16 = (bytes, offset) => view(bytes).getUint16(offset, true);
const u32 = (bytes, offset) => view(bytes).getUint32(offset, true);
const w16 = (bytes, value, offset=0) => view(bytes).setUint16(offset, value, true);
const w32 = (bytes, value, offset=0) => view(bytes).setUint32(offset, value, true);
const hex = text => Uint8Array.from(text.match(/../g), pair => parseInt(pair, 16));
const same = (a, b) => a.length === b.length && a.every((value, i) => value === b[i]);
function concat(parts) {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) { out.set(part, offset); offset += part.length; }
  return out;
}

const STUB = 0x36000, MENU = 0x37000, STOCK_BOOT = 0x18D000;
const PARADISE_STUB = 0xB0000;
const BOOT = 0x1000, BOOT_SIZE = 0x10000, BOOT_CRC = 0x3A4F8F7D;
const NATIVE_HOOK = 0x19D000, NATIVE_STUB = NATIVE_HOOK + 0x200;
const HOME_UPDATE = 0x17CA8C, COMPUTER_ROWS = 0x1897B4, ROW_COPY = NATIVE_HOOK + 0x180;
const COLD_ENTRY = 0x50000, COLD_CALL = 0x2216C;
const TOOL_ENTRY = 0xFC0000, TOOL_SIZE = 0x10000, TOOL_MARKER = 0xF000;
const STOCK_COLD_CALL = '00200880', PATCHED_COLD_CALL = '2df048ff'; // BL to flash 0x50000 in the stock XIP map.
const ASSETS = 0x211000, ASSET_LIMIT = 0xA6B000;
const GARDEN_CATALOG = 0xE00000, GARDEN_WORK = 0xFD0000, GARDEN_WORK_END = 0xFEC000;
const GARDEN_HEADER = 0x1D34, GARDEN_ROW = GARDEN_HEADER + 6 * 8, GARDEN_INDEX = 28;
const LEGACY_GARDEN_INDEX = 24;
// Computer's row pointers, row limit and selection handler for each launcher.
const computerMenuCode = [
  [0x147468, '48f2b471c1f2070151600421', '4cf28011c1f2080151600521', '4df20011c1f2090151600521'],
  [0x14749A, '0328', '0428', '0428'],
  [0x1474A6, '48f2b471c1f20701', '4cf28011c1f20801', '4df20011c1f20901'],
  [0x14753A, '48f2b470c1f20700', '4cf28010c1f20800', '4df20010c1f20900'],
  [0x147548, 'ccf7eefa', '55f08afd', '66f05afd'],
];
const xip = offset => 0x10000000 + offset - 0x11000;
function tableSum(image, start) {
  let sum = 0;
  for (let i = 0; i < 0x1FC; i += 4) sum = (sum + u32(image, start + i)) >>> 0;
  w32(image, sum, start + 0x1FC);
}

function patchBytes(image, address, expected, replacement) {
  const original = hex(expected);
  if (!same(image.subarray(address, address + original.length), original)) {
    throw new Error('Unexpected My Lab firmware code at 0x' + address.toString(16));
  }
  image.set(hex(replacement), address);
}

function addMyLabLabel(image, name) {
  const archive = C.arcParse(image, ASSETS);
  const files = C.arcFiles(image, ASSETS);
  const languages = C.arcFiles(files[2], 0);
  if (languages.length !== 9) throw new Error('Unexpected My Lab languages');
  const count = u16(languages[0], 0);
  const label = new Uint8Array(2 * (name.length + 1));
  Array.from(name, (letter, i) => w16(label, C.TXT_ENC[letter], 2 * i));
  files[2] = C.arcBuild(languages.map(table => {
    const indexEnd = 2 * (count + 2);
    if (u16(table, 0) !== count || u16(table, 2) * 2 !== indexEnd ||
        u16(table, indexEnd - 2) * 2 !== table.length ||
        table.length + 2 + label.length > 2 * 0xFFFF) {
      throw new Error('Unexpected My Lab strings');
    }
    const extended = new Uint8Array(table.length + 2 + label.length);
    w16(extended, count + 1);
    for (let offset = 2; offset < indexEnd; offset += 2) {
      w16(extended, u16(table, offset) + 1, offset);
    }
    w16(extended, extended.length / 2, indexEnd);
    extended.set(table.subarray(indexEnd), indexEnd + 2);
    extended.set(label, table.length + 2);
    return extended;
  }));
  const assets = C.arcBuild(files);
  const oldEnd = ASSETS + 16 + archive.length;
  const newEnd = ASSETS + assets.length;
  // The My Lab archive is zero-padded to the next firmware header.
  if (newEnd > ASSET_LIMIT || !image.subarray(oldEnd, newEnd).every(byte => byte === 0)) {
    throw new Error('My Lab strings would overwrite occupied flash');
  }
  image.set(assets, ASSETS);
  return count;
}

function installNativeMenu(image, hook, stub, size) {
  if (!hook || hook.length <= 0x100 || hook.length > 0x1100 || hook.length % 4 || stub.length > 0xE00) {
    throw new Error('Invalid My Lab menu hook');
  }
  const label = addMyLabLabel(image, 'PARALAB');
  patchBytes(image, HOME_UPDATE, '1d8e0110', '01c00810');
  // Relocate Computer's rows for creation, cursor restoration and selection.
  for (const [offset, stock, menu] of computerMenuCode) patchBytes(image, offset, stock, menu);
  image.copyWithin(ROW_COPY, COMPUTER_ROWS, COMPUTER_ROWS + 32);
  w32(image, label, ROW_COPY + 32);
  w32(image, 0x7FFE, ROW_COPY + 36);
  image.set(hook.subarray(0, 0x100), NATIVE_HOOK);
  image.set(image.subarray(STUB, STUB + stub.length), NATIVE_STUB);
  image.set(encoder.encode('PLMLAB02'), NATIVE_HOOK + 0x100);
  w32(image, size, NATIVE_HOOK + 0x108);
  w32(image, C.crc32(image.subarray(MENU, MENU + size)), NATIVE_HOOK + 0x10C);
}

// The running Flash Tool protects the top 64 KiB. Keep that working rescue
// and put a newer normal-use Flash Tool in a separate updatable region.
function flashToolUpdateBlock(image, app, skipOccupied = false) {
  if (!app?.length) return null;
  const slot = image.subarray(TOOL_ENTRY, TOOL_ENTRY + TOOL_SIZE);
  const rescue = image.subarray(FL.RESCUE_OFF, FL.RESCUE_OFF + 0xE000);
  const empty = slot.every(byte => byte === 0xFF);
  const bundledRevision = FL.flashToolRevision(app);
  const rescueRevision = labTag(rescue, 8) === 'PLMLSD01' ? FL.flashToolRevision(rescue) : 0;
  const revision = Math.max(bundledRevision, rescueRevision);
  if (empty && (same(rescue.subarray(0, app.length), app) || (rescueRevision && rescueRevision === revision))) return null;
  const marker = FL.myLabMenuToolMarker(image.subarray(MENU, MENU + u32(image, NATIVE_HOOK + 0x108))) || 'PLMLFT01';
  if (FL.validMyLabToolSlot(slot) && revision &&
      FL.flashToolRevision(slot.subarray(0, 0xE000)) >= revision) {
    if (marker !== 'PXMLFT01' || tag(slot, TOOL_MARKER, 8) === marker) return null;
    const compatible = Uint8Array.from(slot);
    compatible.set(encoder.encode(marker), TOOL_MARKER);
    return compatible;
  }
  if (labTag(slot, TOOL_MARKER) !== 'PLMLFT01' && !empty) {
    if (skipOccupied) return null;
    throw new Error('The My Lab Flash Tool update would overwrite occupied flash');
  }
  const block = FL.rescueBlock(rescueRevision > bundledRevision ? rescue : app, image.subarray(0, 0x1000));
  if (!block) throw new Error('Invalid My Lab Flash Tool');
  const table = 0xE000;
  w32(block, 0x60000000 + TOOL_ENTRY, table + 0x10);
  tableSum(block, table);
  block.set(encoder.encode(marker), TOOL_MARKER);
  if (!FL.validMyLabToolSlot(block)) throw new Error('Invalid My Lab Flash Tool');
  return same(slot, block) ? null : block;
}

function withNativeFlashTool(image, app = flashToolBinary(false)) {
  if (labTag(image, NATIVE_HOOK + 0x100) !== 'PLMLAB02' || !M.isFlashImage(image, C)) return image;
  const block = flashToolUpdateBlock(image, app, true);
  if (!block) return image;
  const out = Uint8Array.from(image);
  out.set(block, TOOL_ENTRY);
  return out;
}

function reserveSaveSlots(image) {
  const first = 0xA6C000, marker = 0xC64000, end = 0xC66000;
  if (labTag(image, marker) === 'PLMLSV01') {
    // Rename a slot marker written by ParaLab 0.2.178 or earlier.
    image.set(encoder.encode('PLMLSV01'), marker);
    return;
  }
  if (!image.subarray(first, end).every(byte => byte === 0xFF)) {
    throw new Error('The My Lab save slots would overwrite occupied flash');
  }
  image.set(encoder.encode('PLMLSV01'), marker);
}

function installColdRescue(image, hook) {
  const code = hook?.subarray(0x100);
  if (!code?.length || code.length > 0x1000 || labTag(code, 4) !== 'PLMLCOLD') {
    throw new Error('Invalid My Lab cold boot hook');
  }
  const oldCall = image.subarray(COLD_CALL, COLD_CALL + 4);
  const sector = image.subarray(COLD_ENTRY, COLD_ENTRY + 0x1000);
  if (same(oldCall, hex(STOCK_COLD_CALL)) && sector.every(byte => byte === 0xFF)) {
    patchBytes(image, COLD_CALL, STOCK_COLD_CALL, PATCHED_COLD_CALL);
  } else if (!same(oldCall, hex(PATCHED_COLD_CALL)) || labTag(sector, 4) !== 'PLMLCOLD') {
    throw new Error('The My Lab cold boot hook would overwrite occupied flash');
  }
  sector.fill(0xFF);
  sector.set(code);
}

function removeColdRescue(image) {
  if (same(image.subarray(COLD_CALL, COLD_CALL + 4), hex(STOCK_COLD_CALL))) return;
  if (labTag(image, COLD_ENTRY + 4) !== 'PLMLCOLD') throw new Error('Unexpected My Lab cold boot code');
  patchBytes(image, COLD_CALL, PATCHED_COLD_CALL, STOCK_COLD_CALL);
  image.fill(0xFF, COLD_ENTRY, COLD_ENTRY + 0x1000);
  if (labTag(image, TOOL_ENTRY + TOOL_MARKER) === 'PLMLFT01') image.fill(0xFF, TOOL_ENTRY, TOOL_ENTRY + TOOL_SIZE);
}

function menuTemplate(rom, feld, stub) {
  const template = new Uint8Array(rom.length).fill(0xFF);
  template.set(rom.subarray(0, 0x1000));
  // cleanApply uses the Paradise edition to select defaults. Transfer only its
  // configured program and stub, never its edition or restart shim.
  const id = new DataView(template.buffer);
  id.setUint32(0xEFD000, 6, true);
  const footer = 0x96CB83B8 - 6;
  id.setUint32(0xEFDFF8, footer, true);
  id.setUint32(0xEFDFFC, ~footer, true);
  return F.cleanApply(template, {
    apps: [{ src: xip(STOCK_BOOT), name: 'MY LAB' }], noClock: true, spot: { feld: MENU, clock: 0 },
  }, { feld, stub });
}

// Each entry contains the stock animation layers and six references into the
// Lab's own sprite archive. The menu streams the referenced sprites into a
// selected slot and uses the same data to preview the appearance.
function gardenCatalog(image) {
  const assets = C.arcParse(image, ASSETS);
  const { characters, archives: [, entries] } = M.openRom(image, C, S);
  const spriteBase = ASSETS + assets.ents[1].offset;
  const palette = C.characterPaletteVariants(entries);
  if (!palette) throw new Error('Missing My Lab Garden palette');
  const rows = [];
  for (const donor of characters.values()) {
    const ghost = S.buildRomGhost(donor, C);
    if (!S.verifyGhost(ghost)) throw new Error('Invalid Garden catalog entry ' + donor.character.id);
    const row = new Uint8Array(GARDEN_ROW);
    row.set(ghost.subarray(0, GARDEN_HEADER));
    donor.sprites.forEach((index, part) => {
      const offset = u32(image, spriteBase + index * 4);
      w32(row, spriteBase + offset, GARDEN_HEADER + part * 8);
      w32(row, entries[index].length, GARDEN_HEADER + part * 8 + 4);
    });
    rows.push(row);
  }
  if (rows.length !== 173) throw new Error('Unexpected My Lab Garden catalog size');
  const body = concat(rows);
  const header = new Uint8Array(GARDEN_INDEX);
  header.set(encoder.encode('MLGC'));
  w32(header, 1, 4);
  w32(header, rows.length, 8);
  w32(header, GARDEN_ROW, 12);
  w32(header, spriteBase + u32(image, spriteBase + palette.index * 4) + palette.offset, 16);
  w32(header, C.crc32(body), 20);
  w32(header, assets.chk, 24);
  return concat([header, body]);
}

function installGarden(image) {
  const catalog = gardenCatalog(image);
  const old = image.subarray(GARDEN_CATALOG, GARDEN_CATALOG + catalog.length);
  if (same(catalog, old)) return;
  const legacyEnd = old.length - (GARDEN_INDEX - LEGACY_GARDEN_INDEX);
  const supported = tag(old, 0, 4) === 'MLGC' && u32(old, 4) === 1 &&
    u32(old, 8) === 173 && u32(old, 12) === GARDEN_ROW && (
      u32(old, 20) === C.crc32(old.subarray(GARDEN_INDEX)) ||
      (old.subarray(legacyEnd).every(byte => byte === 0xFF) &&
        u32(old, 20) === C.crc32(old.subarray(LEGACY_GARDEN_INDEX, legacyEnd)))
    );
  if ((!supported && !old.every(byte => byte === 0xFF)) ||
      !image.subarray(GARDEN_WORK, GARDEN_WORK_END).every(byte => byte === 0xFF)) {
    throw new Error('The My Lab Garden editor would overwrite occupied flash');
  }
  image.set(catalog, GARDEN_CATALOG);
}

function build(rom, boot, { feld, flashApp, hook, stub }) {
  if (!M.openRom(rom, C, S) || u32(rom, 8) !== 0x13 || u32(rom, 0x24) !== BOOT_CRC) {
    throw new Error('Expected a supported My Lab v1.0.00 dump');
  }
  const size = Math.ceil(F.menuPayload(feld).length / 0x1000) * 0x1000;
  if (!size || size > 0xE000) throw new Error('Invalid My Lab menu size');
  const regions = [[STUB, MENU + size], [STOCK_BOOT, STOCK_BOOT + BOOT_SIZE], [NATIVE_HOOK, NATIVE_HOOK + 0x1000]];
  if (flashApp) regions.push([FL.RESCUE_OFF, rom.length]);
  for (const [start, end] of regions) {
    if (start === STOCK_BOOT && boot.length === BOOT_SIZE &&
        rom.subarray(start, end).every((byte, i) => byte === 0xFF ||
          ((i < 0x8000 || (i >= 0xBF00 && i < 0xBF20)) && byte === boot[i]))) continue;
    if (!rom.subarray(start, end).every(byte => byte === 0xFF)) throw new Error('My Lab launcher would overwrite occupied flash');
  }
  if (boot.length !== BOOT_SIZE || C.crc32(boot) !== BOOT_CRC) throw new Error('My Lab boot CRC mismatch');
  const menu = menuTemplate(rom, feld, stub);

  const image = Uint8Array.from(rom);
  if (uartBootstrapLabel(rom) !== null) removeUartBootstrap(image);
  image.set(boot, STOCK_BOOT);
  image.set(menu.subarray(PARADISE_STUB, PARADISE_STUB + 0x1000), STUB);
  image.set(menu.subarray(MENU, MENU + size), MENU);
  w32(image, STUB, MENU + 0x140 + 32);
  w32(image, F.F_LAUNCH | F.F_APPS, MENU + 0x140 + 36);
  installNativeMenu(image, hook, stub, size);
  installGarden(image);
  if (flashApp) {
    const rescue = FL.rescueBlock(flashApp, rom.subarray(0, 0x1000));
    if (!rescue) throw new Error('Invalid My Lab Flash Tool');
    image.set(rescue, FL.RESCUE_OFF);
    tableSum(image, 0xFFE000);
    installColdRescue(image, hook);
    reserveSaveSlots(image);
    if (!M.isFlashImage(image, C)) throw new Error('Invalid My Lab boot or rescue layout');
  }
  return image;
}

function updateMenu(rom, { feld, stub, hook, flashApp }) {
  if (!M.isFlashImage(rom, C) || labTag(rom, NATIVE_HOOK + 0x100) !== 'PLMLAB02') {
    throw new Error('Expected a native My Lab image with the Computer menu and Flash Tool');
  }
  const size = Math.ceil(F.menuPayload(feld).length / 0x1000) * 0x1000;
  const oldSize = u32(rom, NATIVE_HOOK + 0x108);
  if (!size || size > 0xE000 || (size > oldSize &&
      !rom.subarray(MENU + oldSize, MENU + size).every(byte => byte === 0xFF))) {
    throw new Error('The new menu does not fit in the My Lab menu region');
  }
  const template = menuTemplate(rom, feld, stub);
  const image = Uint8Array.from(rom);
  const languageTables = C.arcFiles(C.arcFiles(image, ASSETS)[2], 0);
  const labelIndex = u32(image, ROW_COPY + 32);
  const labelStart = u16(languageTables[0], 2 * (labelIndex + 1));
  const label = C.txtWords({ b: languageTables[0], offs: [labelStart] }, 0);
  const expected = text => Array.from(text, letter => C.TXT_ENC[letter]);
  if (same(label, expected('PARAMIX'))) {
    w32(image, addMyLabLabel(image, 'PARALAB'), ROW_COPY + 32);
  } else if (!same(label, expected('PARALAB'))) {
    throw new Error('Unexpected My Lab Computer menu label');
  }
  image.fill(0xFF, MENU, MENU + oldSize);
  image.set(template.subarray(MENU, MENU + size), MENU);
  w32(image, STUB, MENU + 0x160);
  w32(image, F.F_LAUNCH | F.F_APPS, MENU + 0x164);
  if (oldSize === size) F.preserveMenuVersion(rom, image, MENU, size);
  w32(image, size, NATIVE_HOOK + 0x108);
  w32(image, C.crc32(image.subarray(MENU, MENU + size)), NATIVE_HOOK + 0x10C);
  installGarden(image);
  installColdRescue(image, hook);
  const tool = flashToolUpdateBlock(image, flashApp);
  if (tool) image.set(tool, TOOL_ENTRY);
  reserveSaveSlots(image);
  if (!M.isFlashImage(image, C)) throw new Error('Invalid My Lab menu or rescue layout');
  return image;
}

function bundled(binary) {
  return Uint8Array.from(atob(binary), c => c.charCodeAt(0));
}
const flashToolBinary = ported => bundled(ported ? '8P8BGAkAAAAwv/3n/////w==' : '8P8BGAkAAAAwv/3n/////w==');
const bins = () => ({
  feld: bundled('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VEFNQUVNVQBGTEFTSCBUT09MAFNBVkUgUkVDT1ZFUlkgRkFJTEVEAExFVkVMIC8gVEFNQSBGSUxFAFJFQ0VJVkUgU0FWRQA8IFlFUyA+AElURU1TIFNBVkVEAE1BWAAzLzMgQk9EWSBDT0xPUgBQVVJQTEUAUkVWSUVXIEFQUEVBUkFOQ0UATk9UIEVOT1VHSCBST09NAEFOIE9MREVSIFNBVkUgT0YAUEVORElORyBHQVJERU4gU0FWRQBPUEVOIE1ZIExBQiBGSVJTVABDQU5OT1QgU1RBUlQAUkVDRUlWSU5HIFNBVkUAQ0FOTk9UIEJFIFVORE9ORQBUUkVBU1VSRVMAWU9VIENBTiBLRUVQIEVESVRJTkcAQiBPSyAgIEMgQkFDSwBOT1RISU5HIFRPIENIQU5HRQBPTkUgT0YgRUFDSCBNSVNTSU5HAFBPSU5UUyBTQVZFRABBIE1PVkUgIEIgT0sgIEMgU1RBWQBTV0lUQ0ggU0xPVFMgRklSU1QAT1JJR0lOQUwgU0FWRSBCQUNLAENPVUxEIE5PVCBSRVNVTUUAVVBEQVRFIFRIRSBST00gTUVOVQBBQ1RJVkUgU0FWRQBORVcgR0FNRSBSRUFEWQAgUFRTAFdPUktJTkcuLi4AUExBTkVUIERFQ08gVU5BVkFJTEFCTEUAQVBQRUFSQU5DRSBTQVZFRABMQVZFTkRFUgBHUkFZAFRBTUEgRklMRSBMT0NLRUQAVVBEQVRFIFJPTSBGSVJTVABDIEJBQ0sAU0FWRSBVTlJFQURBQkxFAD8AU0FWRSBSRUNPVkVSWSBQRU5ESU5HAE5PIFZBTElEIE1ZIExBQiBTQVZFAElURU0gQ0FUQUxPRyBVTkFWQUlMQUJMRQBTQVZFIFNMT1RTIFVOQVZBSUxBQkxFAElOU0VSVCBBIE1JQ1JPU0QgQ0FSRABTQVZFIFNMT1QgUkVBRFkAU0FWRSBTRU5UAFRJQ0tFVABQQUdFIDEgLyBTTE9UIABHQVJERU4gQ0FUQUxPRyBVTkFWQUlMQUJMRQBPUklHSU5BTCBFWUVTAEEgTkVYVCAgQiBPSyAgQyBCQUNLAFRBTUEgRklMRVMgU0FWRUQAVU5MT0NLIFRBTUEgRklMRVMATE9BRElORwBJUyBTVElMTCBTVE9SRUQASVRFTVMAU0FWSU5HIFNMT1QAU0QgQkFDS1VQIFVOQVZBSUxBQkxFAFNBVkUgQ1VSUkVOVABBQ1RJVkUAU0VUIE1BWDogOTk5OTkATUFHRU5UQQBDSE9PU0UgRklFTEQARlJPTSBTQ1JBVENIAERPT00AU0VUIE9XTkVEIENPVU5UUwBSRU9QRU4gTVkgTEFCIFRPIENIRUNLAE1JU1NJTkcgVFJFQVNVUkVTAENVUlJFTlQgQ09MT1IgICBBOiBORVhUAFNLWQBUQU1BAEIgT1IgQzogQkFDSwBSRVNVTUlORyBTQVZFIFJFU1RPUkUAVVBEQVRFIEZMQVNIIFRPT0wAQiBTVEFSVABDSEVDS0lORyBTQVZFAFNQUkFZUwBOT1RISU5HIENIQU5HRUQAUkVQTEFDRVMgQUNUSVZFIExPT0sAVU5SRUFEQUJMRQBDWUFOAE5FVyBHQU1FIElOAFQ3RU1VAENMRUFSIFRISVMgU0xPVABTRU5EIFNBVkUAQkFHIElTIEZVTEwARk9PRABBOiBDT1VOVABOTyBBUFBFQVJBTkNFIENIQU5HRVMAVFJPUElDQUwARE9ORQBOTyBDT1BZIC0gTkVXIEdBTUUAQiA9IERFTEVURSBJVABTT1VSQ0UgSVMgS0VQVABSRU1PVkUARURJVCBBTU9VTlQAQ1JFQU0ATk8gTE9DS0VEIEZJTEVTAFlFUyAtIEVYSVQgTUVOVQBHQVJERU4AUFJFVklPVVMgU0FWRSBLRVBUAFNMT1QgAERPIE5PVCBESVNDT05ORUNUACAwMTIzNDU2Nzg5Ky1BQkNERUZHSElKS0xNTk9QUVJTVFVWV1hZWmFiY2RlZmdoaWprbG1ub3BxcnN0dXZ3eHl6AEdSRUVOAEIgU0FWRSAgIEMgQkFDSwBCIFJFVklFVyAgQyBCQUNLAElDRQBJTlRFUlJVUFRFRABDID0gTk8ATk8gU0FWRQBDTEVBUklORyBTTE9UAFJFTU9WRSBJVEVNPwBTQVZFIFNFUVVFTkNFIEZVTEwAVE9ZUwBPUEVOAEZMQVNIIFRPT0wgREFNQUdFRABBQk9VVABBIE1PVkUgIEIgT0sgIEMgQkFDSwBQSU5LAExJTUUARVlFUwBUQU1BIEZJTEUgVU5BVkFJTEFCTEUAQUxMIEZJRUxEUwBQUk9HUkFNUwBTV0lUQ0ggVE8AU0FWRVMARURJVCBUQU1BIFNMT1RTAHYwLjMuMzMAU0VORElORyBTQVZFAEFMTCBQTEFORVQgREVDTyBPV05FRABQT0lOVFMgU0VUVElORyBTQVZFRAAxLzMgQk9EWQBCT0RZAE5FVyBUQU1BAElOIFRIRSBHQU1FAExPQUQgLyBSRVNVTUUAQVQgVEhFIFRPUABDIENBTkNFTAA8IENBTkNFTCA+AFNBVkUgV1JJVEUgRkFJTEVEAFBPVElPTlMATk8gTUlTU0lORyBJVEVNUwBOTyBPV05FRCBJVEVNUwBJTlZJVEUgQU4gQURVTFQgSU4gTVkgTEFCAFZFUlNJT04AVEhFIFRBTUEgTU9WRUQgVE8AU1dJVENIIFdBUwBCID0gWUVTAERPV05MT0FEAERPIE5PVCBTV0lUQ0ggT0ZGAFNFTEVDVCBTTE9UIFRPIExPQUQAUExFQVNFIFdBSVQARlJPTSBCQUcAQUNDRVNTT1JJRVMAUkVEAEVSUk9SAFNUQVJUIE9OIEZJRUxEAFJFUExBQ0VTIFRISVMgU0xPVABVUERBVEUgTUVOVSBGSVJTVABUQVJHRVQgTk9UIExPQURFRABBUFBMWSBERUNPUkFUSU9OPwBISURFIFRISVMgRU5UUlkAQmFzZWQgb24gd29yayBieQBCL0MgQkFDSwBTQVZFRABDT05ORUNUIEJPVEggVEFNQVMAQ09OTkVDVEVEAElURU0gTElNSVRTIEFQUExZAFRSWSBBRERJTkcgTUlTU0lORyBBR0FJTgBBTEwgVFJFQVNVUkVTIE9QRU4AVU5MT0NLIFRSRUFTVVJFUz8ARVhJVCBNRU5VPwBDT1BZIEZBSUxFRABQUk9HUkFNAFBPSU5UUwBDSEVDSyBMSU5LIC8gUk9NAFBFRVIgRk9VTkQAQk9EWSBFWUVTAFlFTExPVwBPUiBBIEZPUiBTRCBDQVJEAFlPVVIgR0FNRSBJUyBLRVBUAFJFUExBQ0VTIEFDVElWRSBHQU1FAFNBVkUgTE9BREVEAENPUFkgVE8gT1RIRVIgU0xPVABFRElUIE9ORQBHQVJERU4gU0FWRSBJTkNPTVBMRVRFACBERUZBVUxUAE9ORSBGSUVMRABCIE9QVElPTlMgICBDIEJBQ0sAUkVTVE9SRSBTQVZFIE9GAExPQURJTkcgU0FWRQBFTVBUWQBSRUFESU5HIFNBVkUgSU5GTwBTRU5ESU5HIFNBVkUgSU5GTwBBOiBESUdJVABBOiBMRVZFTABTVEFSVElORyBORVcgR0FNRQBMSVZFAFVOTE9DSyBUUkVBU1VSRT8AUEFHRSAyIC8gU0xPVCAAQiBTQVZFICBDIENBTkNFTABQUkVWSUVXIFVOQVZBSUxBQkxFAENSQyBDSEVDSyBGQUlMRUQATk8gUkVDT1ZFUlkgU1BBQ0UAQyA9IEtFRVAgSVQASU4gVEhJUyBST00AQkFDS1VQIElTIEtFUFQAU1dJVENIIElOVEVSUlVQVEVEADAuMy4zMwBTVEFSVCBORVcgR0FNRQBORVcgR0FNRQBMQUIgREVDT1JBVElPTlMAQiBORVhUAFdBVEVSAENPUFlJTkcAVDE4RU1VAENPUFkgU0FWRSBUTwBMT0NLRUQAQ0hPT1NFAE1BTkFHRSBCQUcAQSBNT1ZFIEIgT0sgQyBFWElUAFNBVkUgQ1VSUkVOVCBUTwBXQUlUSU5HIEZPUiBQRUVSAEFERCBBTEwgTUlTU0lORwBTQVZJTkcARURJVCBUUkVBU1VSRQBQT0lOVFMgTkVWRVIgRFJPUABTS1kgQkxVRQBieSB4NDN4NjF4NjkAbWFtZWlzZQBOTyAtIEtFRVAgRURJVElORwBNQU5BR0UgR0FNRSBTTE9UUwBBREQgQUxMIFBMQU5FVCBERUNPAENSQUZUIFNUT1JBR0UgRlVMTABMT0NLIFRSRUFTVVJFPwBTTE9UIEZPUk1BVCBVTlNVUFBPUlRFRABVTktOT1dOAFJFU0VBUkNIRVIgTEVWRUwAVEFNQSBGSUxFAE9ORSBUQU1BIEZJTEUAQ1VSUkVOVCBTQVZFIEtFUFQAQ0hFQ0tJTkcARklFTEQgU1RBUlRTAFNMT1QgV1JJVEUgRkFJTEVEAEZST00AUkVDRUlWRSBGUk9NIFRBTUEAfC8tXABTTE9UIFVOUkVBREFCTEUAU0FWSU5HIEdBUkRFTiBTTE9UAENPU01JQwBDT1BZAFVTRSBGTEFTSCBUT09MAFNBVkUgSVQgVE8gQSBTTE9UIEZJUlNUAFNBVkUgU0xPVCBDTEVBUkVEAFRSQU5TRkVSIFNUT1BQRUQAU0FWRSBDSEFOR0VTPwBJVEVNIENBVEVHT1JZAEdPVENISSBQT0lOVFMAU0VUIEdPVENISSBQT0lOVFMgVE8AUkVPUEVOIFBBUkFMQUIgVE8gUkVTVU1FAERFRkFVTFQAU0FWRSBUT08gQklHAE5PIFBST0dSQU1TAEIgQUNDRVBUAENIRUNLSU5HIFJPTQAyLzMgRVlFUwBBOiBDT0xPUgBCTFVFAExPQ0sgVEFNQSBGSUxFPwBGTEFTSCBUT09MIE1JU1NJTkcAU1RBUlQAU0xPVCBJUyBBQ1RJVkUAU0FWRUQgR0FNRQBSRUNPVkVSWSBJTkNPTVBMRVRFAEIgLyBDIFRPIENPTlRJTlVFAEZJTklTSElORyBMSU5LAFNFVCBaRVJPOiAwACBDVVJSRU5UAE9SQU5HRQBMQU5EAExPVyBCQVRURVJZAFBBUkFMQUIgVklBIFVBUlQAU0FWRSBUTyBTTE9UAExPQUQgU0FWRQBCIEFQUExZAFBMQU5FVCBERUNPIElOQ09NUExFVEUAVVNFUiBJTkZPID4gUExBTkVUAEIgQ09ORklSTSAgQyBDQU5DRUwAUk9TRQBCT0RZIC8gRVlFUyBNQVRDSABQQyBGTEFTSABQQVJBTEFCAE1ZIExBQgBTRU5EIFRPIFRBTUEAU0FWRSBSRUNFSVZFRABSRUNFSVZFIFNBVkU/AFBSRVBBUklORyBTQVZFAEFERCBJVEVNAEVNUFRZIFNMT1QAV0hJVEUATEVWRUwgU0FWRUQARk9SRVNUAENIRUNLSU5HIEZMQVNIIFRPT0wATkVXAEIgLyBDIFRPIFJFVFJZAFBST0dSRVNTAEJBQ0tVUCBUTyBTRABDTEVBUiBTQVZFPwBJVEVNUyBUTyBDSEFOR0UAQVNTRVQgRk9STUFUIFVOU1VQUE9SVEVEAEFERCBBTEwgUExBTkVUIERFQ08/AFBMQU5FVCBERUNPIEFEREVEAFVOTE9DSyBBTEwARU5URVIgRkxBU0ggTU9ERT8AV0lMTCBCRSBMT0FERUQAANQ2vQAAI7AAAESsAADNtQAAFrEAAPy3AABAswAAtq8AANW1AADdsQAAmLwAAEysAADisgAAR/7Z+0f+734fxUX9f4bU1IC7AAChvAAAubMAAN6vAABNtgAAHLEAAAy8AAChvAAAlLkAAES8AABduAAAKLAAANe3AADWuAAAP60AAEKxAADFsgAAq7QAAPizAADOsAAAJ68AAAEJCgsMDtTUYLYAAAq9AADyrwAAQrsAAKuxAACCuAAA//9HVt8rn37tPaf8/5an/P+W7T2AgICAUExaNAECAwQFBgcJt7QAAP2yAAABsAAAsqwAAMW6AAAFsQAAUbIAAAK2AABXuwAA3bsAAFOuAACUuAAAArMAALexAABYvAAAXK4AAHy6AAAiswAAXrsAAO63AAB6sAAAarwAAGaxAAB4sgAAzrkAAKSzAAB+sAAAR7kAAIm2AAAiswAA//8ab0X91NRDT0RFIDAwAAAAAAAwdQAAYOoAAMDUAQDgkwQAAAAAAAYHCAkPEBESExQZHyAiJCUuLzU2GhscJicoKSorLC06PwABAgMVFwUFPDwFPDwFPDwDKAgEwA0AjSqN7gYEIgcKLjAlKigmLjoAAQMTBBYGDS0mIycnJS07AAEEEwAAAAB/AAAAn9TUgLVvRgDwIvgA8Db4APBA+ADwnPgA8KD4APDE+ADw6vgA8Cj5CEgVIgFoIfRgQQFgQWgh8HxBQWABa2Lzn2EBY73ogECI4AC/BJABQAhKBkgGScFgAmAHSJMcAmD/MkNggmDBYHBHAL8AkABAqlX6WgAA+loAgABAT/AAUAAhAWACSAFgQWCBYHBHAL8EAAAg0LUCr0/wikEAIkEjJ0wIaEDwAQAIYCRIgmALYANrA/RwYyNDA2AhI0NhIUvCZMD4CDHA+AwhwPgEIcJgC2hD8BADC2AbSUNo2wYD1FMcikIaRvjTT/CKQhNoQ/SAQxNgA2gj8AEDA2ATaEP0AEMTYAAiQ2hbBgPUUxyKQhpG+NOCaAQjY/MCAoJgACKDaIRohOoTE1sHA9BTHIpCGkb10wVJwPj8ENC9BAAARQAAWqX9/x8AAAk9ALd+FQABSEAhAWBwRyAAAEUPSBBJQWADIQFgD0hN8hgBAWBP9FBBAWBN8oABAWBN8ogBAWBD8ncBgWBP9HBBwWBP9IBhQWBP9IBBQWBwRwC/APACQAAQAWAAIAJAsLUCrw9NACQhLAXQKF0MIQDwNvkBNPfnC00AJAQsBdAoXQghAPAs+QE09+cHTQAkAiwIv7C9KF0EIQDwIfkBNPbnAL+0vgAA1b4AANm+AACwtQKvFUgWSwAhASICJQFhwPiQIBlgw/iAIBJLGWDD+IAgEUscaGXzl1QcYA9LHGhl84cUD00cYA1LHGgsQA5NLEMcYAJgwPiAIEFgwPiEIApIveiwQP738bkAvxAAMEIsADJCDAA0QgiQAUAIoAFACIABQP/wAP8ACqoAAOIEAPC1A69N+ASNAPCY+DVNNkg2TAEmLmCgRwAgKGA0SIBGoEcuYDNNKEagRzNOASAAIQAisEcoRqBHESAAIQAisEcoRqBHLUk2IAEisEcsSTogASKwRytNsSADIilGsEeyIClGAyKwRyhJsyAGIrBHJ0m0IAEisEcmScAgAyKwRyVJwSABIrBHJEnCIAIisEcjScMgAiKwRyJJxCACIrBHIUnFIAEisEcgSeAgECKwRx9J4SAQIrBHHkk1IAEisEcdSSogBCKwRxxJKyAEIrBHKSAAIQAisEdARiFGXfgEi73o8EAIRxAAMEIAcQIATaUAAADiBAAAnyQACaUAADa9AADbvgAA3L4AAN++AADlvgAA5r4AAOm+AADqvgAA7L4AAO6+AADwvgAA8b4AAAG/AAARvwAAEr8AABa/AAAbSAEhByKBYAFoIfSAIQFgQWgh8AYBQWBBaCHwAQFBYAFoIfAQAQFgAWgh8AgBAWAAIQFiAWhi8wshAWBBakHwAEFBYkFqIfR/AUFiQWpB8ABBQWJBaiHw/wFBYgFoQfABAQFgAWhB8MABAWBwRwC/AOAAQAFKCQGBVHBHAOQA4IC1b0YMSAAhAWAMSAEh/vcP+QtIC0kBYAtIAWALSAxJAWAMSAxJAWAAIAAh/vcA+QpIQiEBYIC9NHAAQAB3AQAAkABAAAD6WgCAAEA0gAFAVVEQFTSQAUAAVFVVIAAARQ=='), hook: bundled('D7QQSABoEEkQ9CBPDNEKaBMMTvKhcINCGL8CBAEyCmCSsjwqDNIB4AAgCGAPvN/4HPAAAAAAAAAAAAAAAAAAAADwFrgAkAFA+A8AIB2OARAAAAAAAAAAAAAAAAAAAAAAR/b+cYhC69Df+ADwKSsAEHK2GEgYSQFgT/CKQ0jyQQIaYAQi2mBP9IAB2mhEKgHQATn60RFIACFP9IAyUPgEO0H4BDsEOvnRACANSQhgDUlP8CBiCmBIYIDzFIiA8xGIv/NPj7/zb48BaEJogfMIiBBHAAAMgABAqlX6WgBwA2AQ4ADgBO0A4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAATgAL9QTE1MQ09MRA61aEkKaGhLmkIC0QAiCmCn4GZJCmhmS5pCBdFKaNtDmkIB0QtgFOBiSQpoHiqA8JiAYUkFIwpoAvRgQrL1QE9A8I+AATsE0E72YCIBOv3R8edaSAD1cEMZaFlKkUIC0FhKkUIH0VloV0qRQgPRAPAI+AApBNFVSADwA/gAKXDQP+AA9WBBCmhRS5pCN9FKaFBLmkIz0YpoEiow0QppgkIt0UppsvVgTynR8LRPakpMBUYA9WBGACLSQxX4ATtaQAghUggov2JAATn60bVC9NHSQ7pC8LwS0QFoT/DAUokaEfAHDwvRsfUAPwjSQWgR8AEPBNCx9WBPAdIBIXBHACFwR3K2NUk2SgpgT/CKQ0jyQQIaYAQi2mBP9IAB2mhEKgHQATn60QAhT/RgQlD4BDtB+AQ7BDr50QAgKkkIYCpJT/AgYgpgSGCA8xSIgPMRiL/zT4+/82+PAWhCaIHzCIgQRyJJCmgWS5pCAtAVS5pCE9FKaB5LmkIP0QH1gFEKaBxLmkIJ0Upo20OaQgXRGkjQ+EAhGUuaQrPQvegOQAAgCIBwR/wPACBQTEJMoA8AIFBNU0QEAwBFAJABQAAA/GBQTE1MUFhNTEZUMDEAAP9gU09OSVhERVYgg7jtDIAAQKpV+loQ4ADgBO0A4ABAxmBTVjAxTUxTSgBwA2BGRUxE'),
  stub: bundled('crYBTADwALnNqzQScrYERgTxoEQE9Yg0APD2uAAAAABytgFMAPDwuAHviWcA8MC4AAAAAAAAAAAAAAAAAAAAAN/4UMAu4N/4UMAr4N/4TMAo4N/4TMAl4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACEiIiIxMzMzQURERFFVVVUt6Q9QNEgBaDRKE3gju/8jE3ATeAOzEfSAbx3REfQAfxrQL0oSaC9IgkIV0C5IAGgeKAXTLUiCQgLQLUiCQgvRLEgCaCxLmkIG0QJpK0uaQgLRcrYcRoXgH0gBaChK2rEoSpN4w7n/I5Nwk3ijsRxKE2gcSINCDdAcSINCA9AaSABoHigG0hlIEGAR9ABvA9D/9/6/FUgQYA9IG0oTaBH0wG8U0RgMTvKhcYhCA9BA8gADzvKhcwEzE2CYsh4oCNNf+EBBACw/9P6vcrZK4AAjE2C96A9QYEcAgAFAGe0A4PwPACBQTEJMBAMARVBMQlJQTEJNAOD/YFNPTkkAAP9gYWZmZhjtAOD4DwAgLekPUBJIASMSSQmxCEYFIwGIQojSQ5KykUIQ0YGLQPLkcpFCC9NA9jMCkUIH2MGLATkMKQPScrZf+MRBDOABOwLQAPWAUOPnvegPUGBHAAAA4O9gcXd3d3K2T/CKQ0jyQQIaYAQi2mBP9IAB2mhEKgHQATn60SBGACFP9IAyUPgEO0H4BDsEOvnRv/NPj7/zb48GSAAhAWAFSAFoAfTgYQRKEUMBYL/zT4/+5wjtAOAM7QDgBAD6BQ=='), flashApp: flashToolBinary(false),
});
function coldRescueSector() {
  const hook = bundled('D7QQSABoEEkQ9CBPDNEKaBMMTvKhcINCGL8CBAEyCmCSsjwqDNIB4AAgCGAPvN/4HPAAAAAAAAAAAAAAAAAAAADwFrgAkAFA+A8AIB2OARAAAAAAAAAAAAAAAAAAAAAAR/b+cYhC69Df+ADwKSsAEHK2GEgYSQFgT/CKQ0jyQQIaYAQi2mBP9IAB2mhEKgHQATn60RFIACFP9IAyUPgEO0H4BDsEOvnRACANSQhgDUlP8CBiCmBIYIDzFIiA8xGIv/NPj7/zb48BaEJogfMIiBBHAAAMgABAqlX6WgBwA2AQ4ADgBO0A4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAATgAL9QTE1MQ09MRA61aEkKaGhLmkIC0QAiCmCn4GZJCmhmS5pCBdFKaNtDmkIB0QtgFOBiSQpoHiqA8JiAYUkFIwpoAvRgQrL1QE9A8I+AATsE0E72YCIBOv3R8edaSAD1cEMZaFlKkUIC0FhKkUIH0VloV0qRQgPRAPAI+AApBNFVSADwA/gAKXDQP+AA9WBBCmhRS5pCN9FKaFBLmkIz0YpoEiow0QppgkIt0UppsvVgTynR8LRPakpMBUYA9WBGACLSQxX4ATtaQAghUggov2JAATn60bVC9NHSQ7pC8LwS0QFoT/DAUokaEfAHDwvRsfUAPwjSQWgR8AEPBNCx9WBPAdIBIXBHACFwR3K2NUk2SgpgT/CKQ0jyQQIaYAQi2mBP9IAB2mhEKgHQATn60QAhT/RgQlD4BDtB+AQ7BDr50QAgKkkIYCpJT/AgYgpgSGCA8xSIgPMRiL/zT4+/82+PAWhCaIHzCIgQRyJJCmgWS5pCAtAVS5pCE9FKaB5LmkIP0QH1gFEKaBxLmkIJ0Upo20OaQgXRGkjQ+EAhGUuaQrPQvegOQAAgCIBwR/wPACBQTEJMoA8AIFBNU0QEAwBFAJABQAAA/GBQTE1MUFhNTEZUMDEAAP9gU09OSVhERVYgg7jtDIAAQKpV+loQ4ADgBO0A4ABAxmBTVjAxTUxTSgBwA2BGRUxE');
  const sector = new Uint8Array(0x1000).fill(0xFF);
  sector.set(hook.subarray(0x100));
  return sector;
}

async function decryptBoot(rom, key, subtle = root.crypto?.subtle) {
  if (!subtle) throw new Error('This browser does not support local My Lab boot decoding');
  const aes = Uint8Array.from(rom.subarray(0x28, 0x48)).reverse();
  const material = new Uint8Array(16), zero = new Uint8Array(16);
  for (let i = 0; i < 16; i += 4) view(material).setUint32(i, key, false);
  for (let i = 0; i < 16; i++) material[i] ^= aes[i];
  const [ivKey, bootKey] = await Promise.all([
    subtle.importKey('raw', aes.subarray(16), 'AES-CBC', false, ['encrypt']),
    subtle.importKey('raw', aes, 'AES-CBC', false, ['encrypt', 'decrypt']),
  ]);
  // For a single block with a zero IV, the first CBC block is the ECB result.
  const encryptBlock = async (aesKey, block) =>
    new Uint8Array(await subtle.encrypt({ name: 'AES-CBC', iv: zero }, aesKey, block)).subarray(0, 16);
  const iv = await encryptBlock(ivKey, material);
  const code = new Uint8Array(BOOT_SIZE);
  const reverseBlocks = bytes => {
    for (let i = 0; i < bytes.length; i += 16) bytes.subarray(i, i + 16).reverse();
    return bytes;
  };
  for (let page = 0; page < BOOT_SIZE; page += 0x1000) {
    const input = new Uint8Array(0x1010);
    input.set(reverseBlocks(Uint8Array.from(rom.subarray(BOOT + page, BOOT + page + 0x1000))));
    // Add a CBC block that decrypts to a full padding block for Web Crypto.
    const padding = input.slice(0xff0, 0x1000).map(byte => byte ^ 16);
    input.set(await encryptBlock(bootKey, padding), 0x1000);
    let plain;
    try { plain = new Uint8Array(await subtle.decrypt({ name: 'AES-CBC', iv }, bootKey, input)); }
    catch (error) {
      if (error?.name === 'OperationError') throw new Error('My Lab device key does not match this ROM');
      throw error;
    }
    code.set(reverseBlocks(plain), page);
  }
  return code;
}

function status(rom) {
  if (M.isParadiseFlashImage(rom, C)) return 'update';
  if (labTag(rom, NATIVE_HOOK + 0x100) === 'PLMLAB02' && M.isFlashImage(rom, C)) return 'update';
  if (M.isMyLab(rom) && u32(rom, 8) === 0x13 && u32(rom, 0x24) === BOOT_CRC &&
      labTag(rom, NATIVE_HOOK + 0x100) !== 'PLMLAB02' &&
      rom.subarray(NATIVE_HOOK, NATIVE_HOOK + 0x1000).every(byte => byte === 0xFF)) return 'install';
  return null;
}
const UART_DISPATCHER = 0x1AE000, UART_ROWS = UART_DISPATCHER + 0x100;
const UART_APP = 0x1AF000, UART_APP_CAPACITY = 0xE000;
const UART_STOCK_ROWS = COMPUTER_ROWS, UART_ROW_BYTES = 32;
const UPDATE_FIRST = 0x100000, UPDATE_LAST = 0xE00000, UPDATE_HEADER = 0x100;

// Verify the entire reserved area, including erased padding, before reclaiming
// it. These are writable My Lab UART bootstrap payloads from earlier builds.
const uartBootstrapCrcs = [0x1DACC93A, 0xD05CCD00, 0x8BCDE04B];
function uartBootstrapMatches(bytes) { return uartBootstrapCrcs.includes(C.crc32(bytes)); }
function uartBootstrapLabel(rom) {
  if (labTag(rom, UART_APP + 8) !== 'PLMLBS01' ||
      !computerMenuCode.every(([offset, , , uart]) => same(rom.subarray(offset, offset + uart.length / 2), hex(uart))) ||
      C.crc32(rom.subarray(UART_DISPATCHER, UART_ROWS)) !== 0x4947E324 ||
      !same(rom.subarray(UART_ROWS, UART_ROWS + UART_ROW_BYTES),
        rom.subarray(UART_STOCK_ROWS, UART_STOCK_ROWS + UART_ROW_BYTES)) ||
      u32(rom, UART_ROWS + UART_ROW_BYTES + 4) !== 0x7FFD ||
      !rom.subarray(UART_ROWS + UART_ROW_BYTES + 8, UART_APP).every(byte => byte === 0xFF) ||
      !uartBootstrapMatches(rom.subarray(UART_APP, UART_APP + UART_APP_CAPACITY))) return null;

  const label = u32(rom, UART_ROWS + UART_ROW_BYTES);
  try {
    if (u32(rom, ASSETS + 12) !== 24) return null;
    const strings = C.arcParse(rom, ASSETS).ents[2];
    const start = ASSETS + strings.offset;
    if (strings.flags || strings.ulen < 16 || start + strings.ulen > ASSET_LIMIT ||
        u32(rom, start + 12) !== 9) return null;
    const languages = C.arcFiles(rom.subarray(start, start + strings.ulen), 0);
    const words = Array.from('UART', letter => C.TXT_ENC[letter]);
    if (languages.every(table => table.length >= 2 * (label + 2) && label < u16(table, 0) &&
        same(C.txtWords({ b: table, offs: [u16(table, 2 * (label + 1))] }, 0), words))) return label;
  } catch {
    // A malformed asset archive cannot identify a UART launcher.
  }
  return null;
}

function removeUartBootstrap(image) {
  for (const [offset, stock, , uart] of computerMenuCode) patchBytes(image, offset, uart, stock);
  image.fill(0xFF, UART_DISPATCHER, UART_APP + UART_APP_CAPACITY);
  return image;
}

async function apply(rom, key) {
  const mode = status(rom);
  if (mode === 'update' && M.hasParadisePortMarker(rom)) return updateParadiseImage(rom, { ...paradiseBins(), flashApp: null });
  if (mode === 'update') return updateMenu(rom, { ...bins(), flashApp: null });
  if (mode !== 'install') throw new Error('This My Lab ROM does not support menu installation');
  if (!/^(?:0x)?[0-9a-f]{8}$/i.test(key)) throw new Error('Open the matching eight-digit My Lab device key');
  return build(rom, await decryptBoot(rom, parseInt(key, 16)), bins());
}

const SETTINGS_SELECT = 0x148CDA;
const GAME_HEADER = 0x100000, GAME_PRAM = 0x101000, GAME_XIP = 0x111000, GAME_PORT = 0x19E000;
const BOOT_PORT = 0x45000;
const PARADISE_GAME_CRC_062 = 0x378CEC2E;
const PARADISE_GAME_CRC_063 = 0xC4579999;

function branch(from, to, link = false) {
  const delta = (to - from - 4) >>> 0;
  const sign = (delta >>> 24) & 1;
  const j1 = 1 ^ sign ^ ((delta >>> 23) & 1), j2 = 1 ^ sign ^ ((delta >>> 22) & 1);
  const instruction = new Uint8Array(4);
  w16(instruction, 0xF000 | (sign << 10) | ((delta >>> 12) & 0x3FF));
  w16(instruction, (link ? 0xD000 : 0x9000) | (j1 << 13) | (j2 << 11) | ((delta >>> 1) & 0x7FF), 2);
  return Array.from(instruction, byte => byte.toString(16).padStart(2, '0')).join('');
}

// Both the native firmware and the Paradise port use the same game XIP map.
// The reserved APPDATA word (page +0xFD0) lives at 0x18001640 in the game.
const POINTS_GUARD = NATIVE_HOOK + 0x1C0;
const pointsSites = [
  [GAME_XIP + 0xDA34, '019840f27461c1f60001', 'c86703b0', '7047', 0],
  [GAME_XIP + 0xDA6C, '40f27461c1f60001c86f801a', 'c8670120', '8df80700', 0x16],
].map(([offset, before, stock, after, entry]) => ({
  offset, before: hex(before), stock: hex(stock), after: hex(after),
  patched: hex(branch(offset, POINTS_GUARD + entry)),
}));
const pointsGuard = concat([
  // Adjust: accept increases and replay the native return sequence.
  hex('094a1268094b9a4202d1ca6f904200d3c86703b07047'),
  // Spend: preserve the affordability check and success result.
  hex('044b1b68044a934200d0c8670120'),
  hex(branch(POINTS_GUARD + 0x24, GAME_XIP + 0xDA70)),
  hex('4016001850544c4b'),
]);
function pointsLockState(image) {
  if (image.length !== FL.FLASH_SIZE || pointsSites.some(({ offset, before, stock, after }) =>
    !same(image.subarray(offset - before.length, offset), before) ||
    !same(image.subarray(offset + stock.length, offset + stock.length + after.length), after))) return null;
  const guard = image.subarray(POINTS_GUARD, POINTS_GUARD + pointsGuard.length);
  const matches = key => pointsSites.every(site =>
    same(image.subarray(site.offset, site.offset + site.stock.length), site[key]));
  if (same(guard, pointsGuard) && matches('patched')) return true;
  if (guard.every(byte => byte === 0xFF) && matches('stock')) return false;
  return null;
}
function canInstallPointsLock(image) {
  return M.isFlashImage(image, C) && pointsLockState(image) !== null &&
    new TextDecoder().decode(image.subarray(MENU, MENU + 0xE000)).includes('POINTS NEVER DROP\0');
}
function withPointsLock(image, enabled) {
  if (pointsLockState(image) === enabled) return image;
  if (!canInstallPointsLock(image)) throw new Error('The My Lab Points patch requires a supported ParaLab menu');
  const out = Uint8Array.from(image);
  for (const { offset, stock, patched } of pointsSites) out.set(enabled ? patched : stock, offset);
  if (enabled) out.set(pointsGuard, POINTS_GUARD);
  else out.fill(0xFF, POINTS_GUARD, POINTS_GUARD + pointsGuard.length);
  return out;
}

// The v1.0.00 layout decoder and a reserved slot in the port's native hook page.
const SETTINGS_LAYOUT_RETURN = GAME_XIP + 0x16274, SETTINGS_LAYOUT_CODE = NATIVE_HOOK + 0xB00;
const SETTINGS_CURSOR_Y = GAME_XIP + 0x16376;
const cursorYJump = branch(SETTINGS_CURSOR_Y, SETTINGS_LAYOUT_CODE + 0x60);
const layoutJump = branch(SETTINGS_LAYOUT_RETURN, SETTINGS_LAYOUT_CODE);
// My Lab's main layout pack, tables 4 and 5, contains the native object
// records used by both the renderer and animation coordinate lookups.
// Only edge-anchored navigation sprites in the retail v1.0.00 pack.
const menuArrows = [
  [12, 152, [0x79, 0x8C, 0x113, 0x145, 0x15E, 0x197, 0x19F, 0x255, 0x29F]],
  [12, 150, [0x207]],
  [13, 152, [0x7A, 0x8D, 0xA8, 0x114, 0x146, 0x206, 0x256]],
  [13, 150, [0x198, 0x2A0]],
  [14, 12, [0xC3, 0xD9, 0xEA]], [15, 148, [0xC4, 0xDA, 0xEB]],
  [14, 16, [0x168]], [15, 144, [0x169]],
  [14, 7, [0x178]], [15, 153, [0x179]],
  [14, 10, [0x20F]], [15, 150, [0x210]],
];
function layoutRecord(image, id) {
  const pack = ASSETS + u32(image, ASSETS + 20); // first ARC member
  const index = pack + 2 * u32(image, pack + 16);
  return pack + 2 * (u32(image, pack + 20) + u16(image, index + 2 * id));
}
// Main-pack anchors. Each group carries the original X, the sprite or text ID,
// and a signed shift. Keep icon stacks and right-aligned digits together.
const cornerLayout = [
  // Minigame score and timer plates and their live numbers.
  [0x1427, 15, 1594, 16, [0x2EF, 0x40D, 0x459]],
  [0x1427, 12, 1594, 16, [0x332, 0x3ED, 0x488, 0x4AD]],
  [0x2D1F, 15, 4197, 16, [0x2F0]],
  [0x2D1F, 12, 4199, 16, [0x334]],
  [0x2D1F, 12, 4202, 16, [0x3EE]],
  [0x2D1F, 15, 4203, 16, [0x40F]],
  [0x2D1F, 15, 4207, 16, [0x45A]],
  [0x2D1F, 12, 4208, 16, [0x48A]],
  [0x2D1F, 12, 4210, 16, [0x4AF]],
  [0x1427, 150, 1595, -16, [0x312, 0x33D, 0x427, 0x43E]],
  [0x1427, 151, 1595, -16, [0x333, 0x489, 0x4AE, 0x4DC]],
  [0x1427, 152, 1595, -16, [0x40E]],
  [0x2C97, 150, 4198, -16, [0x313]],
  [0x2C97, 151, 4200, -16, [0x335]],
  [0x2C97, 150, 4201, -16, [0x33E]],
  [0x2C97, 152, 4204, -16, [0x410]],
  [0x2C97, 150, 4205, -16, [0x428]],
  [0x2C97, 150, 4206, -16, [0x43F]],
  [0x2C97, 151, 4209, -16, [0x48B]],
  [0x2C97, 151, 4211, -16, [0x4B0]],
  [0x2C97, 151, 4212, -16, [0x4DD]],
  // Stacked charges, lives and item indicators. Move the entire row or column.
  [0x1487, 10, 1612, 16, [0x381]],
  [0x1487, 25, 1612, 16, [0x382]],
  [0x1487, 40, 1612, 16, [0x383]],
  [0x1407, 9, 1612, 16, [0x397, 0x398, 0x399]],
  [0x1487, 9, 1612, 16, [0x39A]],
  [0x1027, 12, 1745, 16, [0x4C7]],
  [0x1127, 30, 1745, 16, [0x4C8]],
  [0x1047, 12, 1745, 16, [0x4C9]],
  [0x1047, 30, 1745, 16, [0x4CA]],
  [0x1407, 12, 1763, 16, [0x506]],
  [0x1407, 34, 1763, 16, [0x507]],
  [0x1407, 56, 1763, 16, [0x508]],
  [0x1487, 12, 1760, 16, [0x509]],
  [0x1407, 12, 1760, 16, [0x50A]],
  [0x14C7, 34, 1760, 16, [0x50B]],
  [0x14C7, 56, 1760, 16, [0x50C]],
  [0x1407, 12, 1762, 16, [0x50D]],
  [0x1447, 12, 1762, 16, [0x50E]],
  // Shop item quantity, owned-item mark and purchase balance (coin, plate, text).
  [0x2D8F, 9, 4126, 16, [0xC5]],
  [0x1407, 9, 114, 16, [0xC6, 0xD7]],
  [0x1407, 12, 97, 16, [0xC7, 0xD8, 0xED]],
  [0x2D8F, 9, 4130, 16, [0xD6]],
  [0x2D8F, 9, 4134, 16, [0xEC]],
  [0x1407, 36, 73, 16, [0x1A8, 0x1B6]],
  [0x2D87, 62, 4161, 16, [0x1A9]],
  [0x1407, 12, 108, 16, [0x1AA, 0x1B8]],
  [0x2D87, 62, 4166, 16, [0x1B7]],
  [0x1407, 148, 53, -16, [0xEE]],
];

const cornerTextOffsets = { 0x2C97: 14, 0x2D1F: 16, 0x2D87: 14, 0x2D8F: 16 };

function updateLayoutChecksum(image) {
  const previous = u32(image, ASSETS + 4), next = C.arcChecksum(image, ASSETS, u32(image, ASSETS + 8));
  w32(image, next, ASSETS + 4);
  if (tag(image, GARDEN_CATALOG, 4) === 'MLGC' && u32(image, GARDEN_CATALOG + 24) === previous)
    w32(image, next, GARDEN_CATALOG + 24);
}

function hasCornerLayout(image) {
  return u16(image, layoutRecord(image, 0xC5) + 2) === 25;
}
function withCornerLayout(image, enabled) {
  requireScreenFitPort(image);
  return editCornerLayout(image, enabled);
}
function editCornerLayout(image, enabled) {
  const fitted = hasCornerLayout(image);
  if (enabled === fitted) return image;
  const out = Uint8Array.from(image);
  for (const [type, x, asset, shift, ids] of cornerLayout) {
    for (const id of ids) {
      const at = layoutRecord(out, id);
      // Text IDs follow the optional fields encoded in the low mask bits.
      const assetAt = at + (cornerTextOffsets[type] || 6);
      if (u16(out, at) !== type || u16(out, assetAt) !== asset ||
          u16(out, at + 2) !== x + (fitted ? shift : 0))
        throw new Error('Unexpected My Lab corner layout at 0x' + at.toString(16));
      w16(out, x + (enabled ? shift : 0), at + 2);
    }
  }
  updateLayoutChecksum(out);
  return out;
}

// Remove eight centre columns and add four transparent pixels at each edge. Retain palette indices so selected and disabled
// rows still use their native colours. The source consists of two 64px cells per row.
function narrowMenuSprite(entry) {
  const h = C.spriteHeader(entry);
  if (h.sw !== 64 || h.iw !== 2 || h.numSprites !== h.ih * 2 ||
      h.flags !== 0xA7 || ![1, 2].includes(h.bpp)) throw new Error('Unexpected My Lab menu sprite');
  const { cells } = C.spriteDecode(entry, 0, true);
  const bits = 1 << h.bpp, count = h.numSprites;
  const header = new Uint8Array(h.pixOffset + 8 * count);
  header.set(entry.subarray(0, h.pixOffset));
  const parts = [header];
  let size = header.length;
  const tiles = new Map();
  for (let tile = 0; tile < count; tile++) {
    const raw = new Uint8Array(64 * h.sh * bits / 8);
    for (let i = 0; i < 64 * h.sh; i++) {
      const x = tile % 2 * 64 + i % 64;
      const sourceX = x < 64 ? x - 4 : x + 4;
      const index = sourceX < 0 || sourceX >= 128 ? h.transp : cells[tile][(i >> 6) * 64 + (sourceX & 63)];
      raw[i * bits >> 3] |= index << (i * bits % 8);
    }
    const data = C.rleEncode(raw).map(b => b ^ 0x53);
    const key = data.join();
    const offset = tiles.get(key) ?? size;
    w32(header, offset - h.pixOffset, h.pixOffset + 8 * tile);
    w32(header, data.length, h.pixOffset + 8 * tile + 4);
    if (tiles.has(key)) continue;
    tiles.set(key, offset);
    const padding = new Uint8Array((4 - data.length % 4) % 4);
    parts.push(data, padding);
    size += data.length + padding.length;
  }
  w32(header, size);
  return concat(parts);
}

const menuBarSprites = [58, 59, 60, 66, 67];
// One unused sector after the port adapter holds the original sprite entries,
// including custom palettes, so disabling the option restores them byte for byte.
const MENU_BAR_BACKUP = 0x1A0000;
function hasMenuBars(image) {
  return ['MBR1', 'MBR2'].includes(tag(image, MENU_BAR_BACKUP, 4));
}
const menuRowFields = [
  // Label, selection marker and unread badge in the four- and three-row lists.
  [0x07B, 0x07E, 0x2C87, 34], [0x083, 0x086, 0x1447, 22], [0x087, 0x08A, 0x1407, 24],
  [0x08E, 0x090, 0x2D97, 34], [0x094, 0x096, 0x1447, 22], [0x097, 0x099, 0x1407, 24],
  [0x09F, 0x0A1, 0x2C87, 36], [0x0A5, 0x0A7, 0x1447, 24],
  [0x4FB, 0x4FD, 0x2D97, 36], [0x501, 0x503, 0x1447, 24],
];
// Native text records omit the tracking field when its value is zero. Insert or
// remove its word in table 5 and relocate the word offsets in the table directory.
function restoreLegacyMenuTracking(pack) {
  const index = 2 * u32(pack, 16), data = 2 * u32(pack, 20);
  const cuts = [];
  for (const [first, last, type] of menuRowFields) {
    if (type >> 12 !== 2) continue;
    for (let id = first; id <= last; id++) {
      const at = data + 2 * u16(pack, index + 2 * id);
      if (u16(pack, at) !== (type | 8) || u16(pack, at + 8) !== 0xFFFE) throw new Error('Unexpected menu label spacing');
      w16(pack, type, at);
      cuts.push(at + 8);
    }
  }
  cuts.sort((a, b) => a - b);
  const parts = [];
  let previous = 0;
  for (const at of cuts) {
    parts.push(pack.subarray(previous, at));
    previous = at + 2;
  }
  parts.push(pack.subarray(previous));
  const result = concat(parts);
  for (let at = index; at < data; at += 2) {
    const offset = u16(pack, at), pos = data + 2 * offset;
    w16(result, offset - cuts.filter(cut => cut < pos).length, at);
  }
  for (let at = 24; at < u32(pack, 0) * 2; at += 4)
    w32(result, u32(pack, at) - cuts.length, at);
  return result;
}
function withMenuBars(image, enabled) {
  requireScreenFitPort(image);
  return editMenuBars(image, enabled);
}
function editMenuBars(image, enabled) {
  const legacy = tag(image, MENU_BAR_BACKUP, 4) === 'MBR1';
  if (enabled && legacy) return editMenuBars(editMenuBars(image, false), true);
  if (hasMenuBars(image) === enabled) return image;
  const out = Uint8Array.from(image), files = C.arcFiles(out, ASSETS), entries = C.packSplit(files[1]);
  const slot = out.subarray(MENU_BAR_BACKUP, MENU_BAR_BACKUP + 4096);
  if (enabled) {
    const originals = C.packJoin(menuBarSprites.map(id => entries[id]));
    if (originals.length + 12 > slot.length || !slot.every(b => b === 255))
      throw new Error('No space to preserve the original My Lab menu bars');
    slot.set(encoder.encode('MBR2'));
    w32(slot, originals.length, 4);
    w32(slot, C.crc32(originals), 8);
    slot.set(originals, 12);
    for (const id of menuBarSprites) entries[id] = narrowMenuSprite(entries[id]);
  } else {
    const size = u32(slot, 4), indexSize = menuBarSprites.length * 4;
    if (size < indexSize || size > slot.length - 12 || u32(slot, 12) !== indexSize)
      throw new Error('Invalid My Lab menu bar backup');
    const originals = slot.subarray(12, 12 + size);
    for (let i = 0; i < indexSize; i += 4) {
      const start = u32(originals, i), end = i + 4 === indexSize ? size : u32(originals, i + 4);
      if (start < indexSize || start + 24 > end || end > size || u32(originals, start) > end - start)
        throw new Error('Invalid My Lab menu bar backup');
    }
    if (C.crc32(originals) !== u32(slot, 8)) throw new Error('Invalid My Lab menu bar backup');
    const saved = C.packSplit(originals);
    menuBarSprites.forEach((id, index) => { entries[id] = saved[index]; });
    slot.fill(255);
  }
  if (legacy) files[0] = restoreLegacyMenuTracking(files[0]);
  files[1] = C.packJoin(entries);
  const assets = C.arcBuild(files), end = ASSETS + assets.length, oldEnd = ASSETS + 16 + u32(out, ASSETS + 8);
  if (end > ASSET_LIMIT || !out.subarray(oldEnd, end).every(b => b === 0))
    throw new Error('My Lab menu bars would overwrite occupied flash');
  out.set(assets, ASSETS);
  if (end < oldEnd) out.fill(0, end, oldEnd);
  for (const [first, last, type, x] of menuRowFields) {
    for (let id = first; id <= last; id++) {
      const at = layoutRecord(out, id);
      if (u16(out, at) !== type || u16(out, at + 2) !== x + (enabled ? 0 : legacy ? 16 : 4))
        throw new Error('Unexpected My Lab menu row ' + id.toString(16));
      w16(out, x + (enabled ? 4 : 0), at + 2);
    }
  }
  w32(out, C.arcChecksum(out, ASSETS, assets.length - 16), ASSETS + 4);
  // Garden keeps absolute flash pointers to character sprites in this pack.
  if (tag(out, GARDEN_CATALOG, 4) === 'MLGC') installGarden(out);
  return out;
}

// The lab idle animation (169) uses signed horizontal destinations relative
// to object 0x155. Its cursor (0x15a) receives the same walk offsets.
function withLabWalkRange(image, enabled) {
  const object = layoutRecord(image, 0x155);
  const cursor = layoutRecord(image, 0x15A);
  const pack = ASSETS + u32(image, ASSETS + 20);
  const index = pack + 2 * u32(image, pack + 13 * 4);
  const script = pack + 2 * u32(image, pack + 14 * 4) + 4 * u16(image, index + 169 * 2);
  const x = u16(image, object + 2), cursorX = u16(image, cursor + 2), fitted = x === 122;
  if (u16(image, object) !== 0x5207 || u16(image, object + 6) !== 169 || (!fitted && x !== 130))
    throw new Error('Unexpected My Lab home character');
  if (u16(image, cursor) !== 0x5207 || u16(image, cursor + 6) !== 20 ||
      (cursorX !== 130 && !(fitted && cursorX === x)))
    throw new Error('Unexpected My Lab guest cursor');
  const stops = [[49, -80, -64], [109, -16, -8]];
  for (const [word, stock, inset] of stops) {
    const at = script + 2 * word;
    if (u16(image, at) !== 0x2C04 || u16(image, at + 2) !== 0x7FFF ||
        u16(image, at + 4) !== ((fitted ? inset : stock) & 0xFFFF) || u16(image, at + 6) !== 60)
      throw new Error('Unexpected My Lab home walk animation');
  }
  if (enabled === fitted && cursorX === x) return image;
  const out = Uint8Array.from(image);
  w16(out, enabled ? 122 : 130, object + 2);
  w16(out, enabled ? 122 : 130, cursor + 2);
  for (const [word, stock, inset] of stops) w16(out, enabled ? inset : stock, script + 2 * (word + 2));
  updateLayoutChecksum(out);
  return out;
}

// Some revisions have an earlier, removable form of the same correction.
function correctionNeedsChange(fit, image, enabled) {
  if (fit.applicable && !fit.applicable(image)) return false;
  return enabled ? !fit.has(image) : (fit.enabled || fit.has)(image);
}

// A mixed state preserves older ports with individually enabled corrections.
function screenFitState(image) {
  const parts = [hasMenuBars(image), hasSettingsLayout(image), hasCornerLayout(image)];
  if (parts.every(Boolean)) return true;
  return parts.some(Boolean) || screenCorrections.some(fit => correctionNeedsChange(fit, image, false)) ? null : false;
}
function screenFitChanged(image, enabled) {
  return enabled !== null && (screenFitState(image) !== enabled ||
    (enabled && (tag(image, MENU_BAR_BACKUP, 4) === 'MBR1' || hasLegacySettingsLayout(image) ||
      u16(image, layoutRecord(image, 0x155) + 2) !== 122 ||
      u16(image, layoutRecord(image, 0x15A) + 2) !== 122)) ||
    screenCorrections.some(fit => correctionNeedsChange(fit, image, enabled)));
}
function withScreenCorrections(image, enabled) {
  const pending = screenCorrections.filter(fit => correctionNeedsChange(fit, image, enabled));
  if (!pending.length) return image;
  // Several scenes share resources. Undo them in reverse order before restoring the original menu assets.
  const out = Uint8Array.from(image);
  for (const fit of enabled ? pending : pending.reverse()) fit.apply(out, enabled);
  updateLayoutChecksum(out);
  return out;
}
function editScreenFit(image, enabled, legacyCode) {
  const base = enabled ? image : withScreenCorrections(image, false);
  const layout = editCornerLayout(editSettingsLayout(editMenuBars(base, enabled), enabled, legacyCode), enabled);
  const walk = withLabWalkRange(layout, enabled);
  return enabled ? withScreenCorrections(walk, true) : walk;
}

const screenFitOperations = {
  'mylab-1.0.00-retail': legacyCode => ({
    status, state: screenFitState, prepareWheel: installParadiseWheel,
    upgradeLegacyGameCode: upgradeLegacyParadiseGameCode,
    normalizeSceneWheel: image => setSceneWheel(image, false),
    normalizePanelPads: image => setParadisePanelPads(image, false),
    edit: (copy, on) => editScreenFit(copy, on, legacyCode),
  }),
};
function screenFitSupport(image, legacyCode, firmwareOnly = false) {
  let stock = uartBootstrapLabel(image) !== null && status(image) === 'install'
    ? removeUartBootstrap(Uint8Array.from(image)) : image;
  if (pointsLockState(stock) === true) {
    if (stock === image) stock = Uint8Array.from(image);
    for (const { offset, stock: original } of pointsSites) stock.set(original, offset);
  }
  return screenSupport.inspect(stock, id => screenFitOperations[id]?.(legacyCode), firmwareOnly);
}
function requireScreenFitPort(image, legacyCode) {
  const compatibility = screenFitSupport(image, legacyCode);
  if (!compatibility.supported || compatibility.source !== 'paradise')
    throw new Error('Screen corrections require a supported My Lab on Paradise ROM', { cause: compatibility.reason });
  return compatibility;
}
function withScreenFit(image, enabled, legacyCode, gamePort) {
  if (enabled === null) return image;
  const { profileId, legacyPort } = requireScreenFitPort(image, legacyCode);
  if (legacyPort && enabled) image = upgradeLegacyParadiseGame(image,
    gamePort || bundled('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'));
  return screenFitOperations[profileId](legacyCode).edit(image, enabled);
}

function hasLegacySettingsLayout(image) {
  return same(image.subarray(SETTINGS_LAYOUT_RETURN, SETTINGS_LAYOUT_RETURN + 4), hex(layoutJump));
}
function hasSettingsLayout(image) {
  return u16(image, layoutRecord(image, 0x79) + 2) === 136 || hasLegacySettingsLayout(image);
}
function withSettingsLayout(image, enabled, legacyCode) {
  requireScreenFitPort(image, legacyCode);
  return editSettingsLayout(image, enabled, legacyCode);
}
function editSettingsLayout(image, enabled, legacyCode) {
  const legacy = hasLegacySettingsLayout(image);
  const fitted = u16(image, layoutRecord(image, 0x79) + 2) === 136;
  if (!legacy && fitted === enabled) return image;
  const out = Uint8Array.from(image);
  if (legacy) {
    const code = legacyCode || bundled('__MYLAB_SETTINGS_LAYOUT_B64__');
    const slot = out.subarray(SETTINGS_LAYOUT_CODE, SETTINGS_LAYOUT_CODE + code.length);
    if (!same(slot, code)) throw new Error('Unexpected My Lab firmware code at 0x' + SETTINGS_LAYOUT_CODE.toString(16));
    patchBytes(out, SETTINGS_LAYOUT_RETURN, layoutJump, '9df90500');
    patchBytes(out, SETTINGS_CURSOR_Y, cursorYJump, 'b0f90400');
    slot.fill(0xFF);
  }
  if (fitted !== enabled) {
    for (const [sprite, originalX, ids] of menuArrows) {
      const insetX = originalX + (sprite === 14 ? 16 : -16);
      for (const id of ids) {
        const record = layoutRecord(out, id);
        if (u16(out, record) !== 0x5207 || u16(out, record + 6) !== sprite ||
            u16(out, record + 2) !== (fitted ? insetX : originalX))
          throw new Error('Unexpected My Lab menu arrow at 0x' + record.toString(16));
        w16(out, enabled ? insetX : originalX, record + 2);
      }
    }
    updateLayoutChecksum(out);
  }
  return out;
}

function setSceneWheel(image, enabled = true) {
  const patches = [];
  // Poll in both the idle and animation states. Resume after the native
  // A-only latch write, leaving the B-confirm path in place.
  for (const [offset,original] of [[0x36080,'cff7b4fa48b1ffe7'],[0x361EC,'cff7fef948b1ffe7']]) {
    const call = GAME_XIP + offset;
    patches.push([offset,original,branch(call,GAME_PORT+0x3C,true) + branch(call+4,call+0x1A)]);
  }
  // Defer clearing the event until the native five-door cursor consumes it.
  patches.push([0x360CC,'82f85410','00bf00bf']);
  // r2 = scene. Add signed byte +0x54 to index +0x56, wrap in [0,4],
  // clear the latch, store the index, and resume the original animation.
  patches.push([0x3611A,'b2f95610013146f26763c6f2666381fb033c4fea5c0303ebdc7303eb8303c91aa2f85610','92f95430b2f95610c9180029b8bf04210529a8bf0021002382f85430a2f85610' + branch(GAME_XIP+0x3613A,GAME_XIP+0x3613E)]);
  // These scenes read A directly instead of using one of the shared widgets.
  const signedEdge = GAME_PORT + 0x40;
  for (const [offset, entry] of [[0x3892A,signedEdge], [0x39542,signedEdge],
    [0x3A39E,signedEdge], [0x3C6CA,signedEdge], [0x3B7EC,GAME_PORT+0x2C],
    [0x2DDC0,GAME_PORT+0x2C]]) {
    const call = GAME_XIP + offset;
    patches.push([offset,branch(call,GAME_XIP+0x55EC,true),branch(call,entry,true)]);
  }
  // Garden targets are a zero-terminated list at scene +0x60, immediately
  // before the cursor at +0x72. Wrap a negative step to the last live target.
  patches.push([0x38934,'ffe741f67420c1f601000268b2f872100131a2f872100068b0f8721000eb4100b0f8600048b9ffe741f67420c1f6010001680020a1f87200ffe7',
    '41f67422c1f601021268b2f87210091802f1600306d4092902d233f8110050b9002108e00021082905d2481c33f8100008b10131f7e7a2f87210']);
  // Equipment keeps the step in ip through its slot search. The carried-food
  // picker saves r7 in its prologue, so the step survives the selection sound.
  for (const offset of [0x3954C,0x3A3A8]) patches.push([offset,'ffe7','8446']); // mov ip,r0
  patches.push([0x3C6D0,'ffe7','0746']); // mov r7,r0
  for (const [offset,mask] of [[0x39572,3],[0x395C4,1],[0x3A3DC,3],[0x3C6E8,3]]) {
    const original = mask === 3 ? '013101eb917323f00303c91a' : '013101ebd17323f00103c91a';
    const addStep = offset === 0x3C6E8 ? '3944' : '6144'; // add r1,r7/ip
    patches.push([offset,original,addStep+'01f00'+mask+'0100bf00bf00bf']); // and r1,r1,#mask
  }
  for (const [offset,original,replacement] of patches) {
    const at = GAME_XIP + offset;
    const target = enabled ? replacement : original;
    if (!same(image.subarray(at, at + target.length / 2), hex(target)))
      patchBytes(image, at, enabled ? original : replacement, target);
  }
}

function installParadiseWheel(image) {
  const cursorEdge = GAME_PORT + 0x14, cursorRepeat = GAME_PORT + 0x18, advance = GAME_PORT + 0x1C;
  const heldKey = GAME_XIP + 0x584C;
  patchBytes(image, heldKey, '81b08df8', branch(heldKey, GAME_PORT + 0x20));
  const carousel = GAME_XIP + 0x5D7AE;
  patchBytes(image, carousel, 'a7f761ff', branch(carousel, GAME_PORT + 0x24, true));
  const homeEvent = GAME_XIP + 0x35BA4, homeCursor = GAME_XIP + 0x35BF8;
  patchBytes(image, homeEvent, 'cff722fd', branch(homeEvent, cursorEdge, true));
  patchBytes(image, homeCursor, '40f27460c1f60000', branch(homeCursor, GAME_PORT + 0x28, true) +
    branch(homeCursor + 4, GAME_XIP + 0x35C50));
  for (const [offset, oldCall] of [[0x368EC, 'cef77efe'], [0x36F18, 'cef768fb'], [0x376C8, 'cdf790ff']]) {
    const call = GAME_XIP + offset;
    patchBytes(image, call, oldCall, branch(call, GAME_PORT + 0x2C, true));
  }
  // Each widget keeps its native input gates, rendering and page transitions.
  // Replace its A event query and the following forward-only index update.
  const widgets = [
    [0x1F29C, 'e6f790f9', cursorRepeat, 0x1F2B4, 'b1f90020b1f90200431c93fb', 0, '', 0x1F2C8],
    [0x62C9C, 'a2f790fc', cursorRepeat, 0x62CCA, '4888013048800798b0f90010', 0, '', 0x62CE8],
    [0x636C6, 'a1f77bff', cursorRepeat, 0x636FE, '8888013088801598b0f90210b0f90400', 1, '8df84f00', 0x6377C],
    [0x63FD6, 'a1f709fb', cursorEdge, 0x6400E, '8888013088800b98b0f90210b0f90400', 2, '8df82700', 0x6405E],
    [0x63076, 'a2f7b9fa', cursorEdge, 0x630AE, 'c8880130c8800b98b0f90410b0f90600', 3, '8df82700', 0x630E4],
    [0x63BAE, 'a1f71dfd', cursorEdge, 0x63BE6, 'c8880130c8801198b0f90410b0f90600', 4, '8df83f00', 0x63C36],
  ];
  for (const [query, oldQuery, queryEntry, update, oldUpdate, layout, storeRedraw, resume] of widgets) {
    const event = GAME_XIP + query, cursor = GAME_XIP + update;
    patchBytes(image, event, oldQuery, branch(event, queryEntry, true));
    // MOV r0,r1; MOVS r1,#layout; BL adapter; optional STRB of the redraw flag.
    const skipFrom = cursor + 8 + storeRedraw.length / 2;
    const loadArgs = '0846' + layout.toString(16).padStart(2, '0') + '21';
    patchBytes(image, cursor, oldUpdate, loadArgs +
      branch(cursor + 4, advance, true) + storeRedraw + branch(skipFrom, GAME_XIP + resume));
  }
}

async function installParadiseGame(image, gamePort, subtle) {
  if (!gamePort.length || gamePort.length > 0x1000 || [BOOT_PORT, GAME_PORT].some(offset =>
      !image.subarray(offset, offset + 0x1000).every(byte => byte === 0xFF))) {
    throw new Error('The Paradise game adapter does not fit in the available flash region');
  }
  const key = await subtle.importKey('raw', image.slice(STOCK_BOOT + 0xBA64, STOCK_BOOT + 0xBA84).reverse(),
    'AES-CTR', false, ['decrypt']);
  const counter = image.slice(GAME_HEADER + 0x104, GAME_HEADER + 0x114);
  const core = new Uint8Array(await subtle.decrypt({ name: 'AES-CTR', counter, length: 128 },
    key, image.subarray(GAME_PRAM, GAME_PRAM + 0xF000)));
  if (C.crc32(core) !== 0xCD61EB78) throw new Error('Unexpected My Lab game PRAM revision');
  // The Paradise LCD tearing interrupt is on P1.10 instead of P1.12.
  patchBytes(core, 0x2540, '000b', '800a');
  patchBytes(core, 0x2560, '4ff48050', '4ff48060');
  patchBytes(image, STOCK_BOOT + 0x2150, '000b', '800a');
  patchBytes(image, STOCK_BOOT + 0x2170, '4ff48050', '4ff48060');
  image.set(core, GAME_PRAM);
  // The stock launcher already has a plain PRAM copy path.
  patchBytes(image, 0x164A0, '3cd0', '3ce0');
  image.set(gamePort, BOOT_PORT);
  image.set(gamePort, GAME_PORT);
  // Replace the LCD init in both the My Lab loader and the game itself.
  patchBytes(image, 0x1A7A8, 'b0b582b0', branch(0x1A7A8, BOOT_PORT + 8));
  patchBytes(image, GAME_XIP + 0x12400, 'b0b582b0', branch(GAME_XIP + 0x12400, GAME_PORT + 8));
  // The stock startup writes the P0 pad register again after LCD init.
  // Install the Paradise value there too, before the first key sample.
  patchBytes(image, GAME_XIP + 0x44F12, 'c1f21050', 'c1f25550');
  setParadisePanelPads(image, true);
  // Stock game startup selects SPI0 pin group 0, which owns A/B on
  // Paradise. Select the alternate Paradise group before any transfer.
  patchBytes(image, GAME_XIP + 0x536D4, '0021', '0121');
  patchBytes(image, 0x26CD0, '1c20', '1a20');
  patchBytes(image, 0x26CFC, '1c20', '1a20');
  patchBytes(image, 0x26D0A, '1c20', '1a20');
  patchBytes(image, 0x26CDC, '80b582b0', branch(0x26CDC, BOOT_PORT));
  const present = GAME_XIP + 0x537A4, waitForFrame = GAME_XIP + 0x537C0, readPin = GAME_XIP + 0x68AB6;
  patchBytes(image, GAME_XIP + 0x53798, '1c20', '1a20');
  patchBytes(image, present, '80b582b0', branch(present, GAME_PORT));
  // RGB565 is already on the wire when present returns. The stock getter
  // reads native DMA state from the driver that the adapter bypasses.
  patchBytes(image, GAME_XIP + 0x53790, '80b5c1f7', '00207047');
  patchBytes(image, waitForFrame, '80b500bf', branch(waitForFrame, GAME_PORT + 0x10));
  patchBytes(image, readPin, '42f2915c', branch(readPin, GAME_PORT + 4));
  installParadiseWheel(image);
  setSceneWheel(image);
  installParadiseP23(image);
  installParadiseMutedNotes(image);
  // The sleep transition configures the inputs separately from the final
  // wake-mask setup. Move both paths to the Paradise GPIO bank.
  for (const [offset, stock, paradise] of [
    [0x1C426, '1d20', '0a20'], [0x1C43A, '1e20', '0b20'], [0x1C446, '1f20', '0920'],
    [0x67DB4, '1d20', '0a20'], [0x67DC0, '1e20', '0b20'], [0x67DC8, '1f20', '0920'],
  ]) patchBytes(image, GAME_XIP + offset, stock, paradise);
  installParadiseSleep(image);
}

function setParadisePanelPads(image, enabled) {
  // Loader and game both write P1's pad configuration during startup.
  // MOVW/MOVT r0 loads 0x55555400 on My Lab and 0x55540140 on Paradise.
  const native = '45f20040c5f25550', paradise = '40f24010c5f25450';
  const expected = enabled ? native : paradise;
  const target = enabled ? paradise : native;
  for (const at of [0x2214E, GAME_XIP + 0x44F20]) {
    if (!same(image.subarray(at, at + 8), hex(target))) patchBytes(image, at, expected, target);
  }
}

// Native Paradise board init configures P2.3 as an input in mode 1.
// My Lab drives this pin low in mode 0 during both loader and game boot.
// Match the Paradise call arguments at the source, before the pin is driven.
function installParadiseP23(image) {
  for (const [at, stock, paradise] of [
    [0x22092, '0299039b23201a46', '029a039b23201946'],
    [GAME_XIP + 0x44E04, '0799089b23201a46', '079a089b23201946'],
  ]) {
    if (!same(image.subarray(at, at + 8), hex(paradise)))
      patchBytes(image, at, stock, paradise);
  }
}

// Keep the note duration and sequencer state even when its computed pulse
// width is zero. The native rest branch turns off a preceding audible note.
function installParadiseMutedNotes(image) {
  const at = GAME_XIP + 0x6896E;
  // CBZ r0,0x6897c; LDR r2,[sp,#32]; STR r0,[r2,#20]; LDR r0,[sp,#36].
  const mutedRest = '28b1089a50610998';
  if (!same(image.subarray(at, at + 8), hex(mutedRest)))
    patchBytes(image, at, '089a014609985161', mutedRest);
}

function installParadiseSleep(image, hasParkHook = false, hasWheelWakeHook = false) {
  // Restore the stock scheduler when upgrading the 60-second experiment.
  const branchOffset = GAME_XIP + 0x1C48C, delayOffset = GAME_XIP + 0x1C494;
  const rtcTest = same(image.subarray(branchOffset, branchOffset + 2), hex('00bf'));
  patchBytes(image, branchOffset, rtcTest ? '00bf' : '05d2', '05d2');
  patchBytes(image, delayOffset, rtcTest ? '3c30' : '0230', '0230');
  // Replace the board shutdown for each native power mode.
  for (const [entryOffset, prologue, offset] of [
    [0x1C2A8, '80b584b0', 0x1C2F2], [0x1C308, '80b582b0', 0x1C328],
    [0x1C398, '80b586b0', 0x1C40C], [0x1C420, '80b586b0', 0x1C4A6],
    [0x1C4BC, '80b582b0', 0x1C4FA],
  ]) {
    const call = GAME_XIP + offset;
    // Restore the prologue in images carrying the 0.1.68 entry diagnostic.
    const entry = GAME_XIP + entryOffset, jump = branch(entry, call);
    patchBytes(image, entry, same(image.subarray(entry, entry + 4), hex(jump)) ? jump : prologue, prologue);
    const park = branch(call, GAME_PORT + 0x30, true);
    patchBytes(image, call, hasParkHook ? park : branch(call, GAME_XIP + 0x55B44, true), park);
  }
  const lcdSleep = GAME_XIP + 0x14CB4, panel = branch(lcdSleep, GAME_PORT + 0x38);
  if (!same(image.subarray(lcdSleep, lcdSleep + 4), hex(panel)))
    patchBytes(image, lcdSleep, '10b582b0', panel);
  const snapshot = GAME_XIP + 0x67DCE;
  const wheelWake = branch(snapshot, GAME_PORT + 0x34, true);
  patchBytes(image, snapshot, hasWheelWakeHook ? wheelWake : '00f0cbff', wheelWake);
}

// Early ports predate the current presenter, wheel and sleep hooks. Apply the
// same checked transitions to a temporary copy during profile verification.
function upgradeLegacyParadiseGameCode(image) {
  patchBytes(image, GAME_XIP + 0x44F12, 'c1f21050', 'c1f25550');
  patchBytes(image, GAME_XIP + 0x536D4, '0021', '0121');
  patchBytes(image, GAME_XIP + 0x53790, '80b5c1f7', '00207047');
  const waitForFrame = GAME_XIP + 0x537C0;
  patchBytes(image, waitForFrame, '80b500bf', branch(waitForFrame, GAME_PORT + 0x10));
  for (const [offset, before, after] of [[0x1C426, '1d20', '0a20'],
    [0x1C43A, '1e20', '0b20'], [0x1C446, '1f20', '0920']])
    patchBytes(image, GAME_XIP + offset, before, after);
  installParadiseWheel(image);
  installParadiseP23(image);
  installParadiseMutedNotes(image);
  installParadiseSleep(image);
}

function upgradeLegacyParadiseGame(rom, gamePort) {
  if (!gamePort.length || gamePort.length > 0x1000)
    throw new Error('The Paradise game adapter does not fit in the available flash region');
  const image = Uint8Array.from(rom);
  upgradeLegacyParadiseGameCode(image);
  setParadisePanelPads(image, true);
  setSceneWheel(image);
  for (const offset of [BOOT_PORT, GAME_PORT]) {
    image.fill(0xFF, offset, offset + 0x1000);
    image.set(gamePort, offset);
  }
  return image;
}

function updateParadiseImage(rom, { feld, gamePort, stub, flashApp }) {
  if (!M.isParadiseFlashImage(rom, C) || !gamePort.length || gamePort.length > 0x1000)
    throw new Error('Invalid Paradise boot or rescue layout');
  const compatibility = screenFitSupport(rom);
  if (compatibility.profileId !== 'mylab-1.0.00-retail')
    throw new Error('Unsupported My Lab firmware for Paradise port updates');
  if (compatibility.legacyPort) rom = upgradeLegacyParadiseGame(rom, gamePort);
  // Upgrade earlier cameras before checking the boot and game adapters.
  // The standalone experiment also needs its adapter hook restored.
  if (compatibility.supported && labPan.isLegacy(rom)) {
    const migrated = Uint8Array.from(rom);
    labPan.apply(migrated, true);
    rom = migrated;
  }
  const adapter = new Uint8Array(0x1000).fill(0xFF);
  adapter.set(gamePort);
  const bootAdapter = rom.subarray(BOOT_PORT, BOOT_PORT + adapter.length);
  const gameAdapter = rom.subarray(GAME_PORT, GAME_PORT + adapter.length);
  const oldCrc = C.crc32(gameAdapter);
  const current = same(gameAdapter, adapter);
  if (!same(bootAdapter, gameAdapter) || (!current && !screenSupport.isKnownAdapterCrc(oldCrc)))
    throw new Error('Unexpected My Lab firmware code at 0x' + GAME_PORT.toString(16));

  const oldSize = u32(rom, 0x14);
  const size = Math.ceil(F.menuPayload(feld).length / 0x1000) * 0x1000;
  if (!size || size > 0xE000 || (size > oldSize &&
      !rom.subarray(MENU + oldSize, MENU + size).every(byte => byte === 0xFF))) {
    throw new Error('The Paradise menu does not fit in the My Lab menu region');
  }
  const template = menuTemplate(rom, feld, stub);
  const image = Uint8Array.from(rom);
  if (labTag(rom, NATIVE_HOOK + 0x108) === 'PLMLSLPD' &&
      C.crc32(image.subarray(0x110000, 0x111000)) === 0xD24EFE8B) {
    // Restore the native wake handler from the earlier trace image.
    image.set(hex('11e0'), 0x11048E);
    image.set(hex('fff7ccff'), 0x11052C);
    image.fill(0xFF, 0x11060C, 0x111000);
  }
  if (C.crc32(image.subarray(0x110000, 0x111000)) !== 0xFFC5881E)
    throw new Error('Unexpected deep power-down handler');
  const presenterUpdate = compatibility.supported ? gamesFit.upgradePresenter(image) : null;
  if (presenterUpdate === 'assets') updateLayoutChecksum(image);
  image.fill(0, NATIVE_HOOK + 0x108, NATIVE_HOOK + 0x110);
  setSceneWheel(image);
  setParadisePanelPads(image, true);
  installParadiseP23(image);
  installParadiseMutedNotes(image);
  installParadiseSleep(image, oldCrc !== PARADISE_GAME_CRC_062, oldCrc !== PARADISE_GAME_CRC_062 && oldCrc !== PARADISE_GAME_CRC_063);
  if (!current) {
    image.set(adapter, BOOT_PORT);
    image.set(adapter, GAME_PORT);
  }
  image.fill(0xFF, MENU, MENU + oldSize);
  image.set(template.subarray(MENU, MENU + size), MENU);
  w32(image, STUB, MENU + 0x160);
  w32(image, F.F_LAUNCH | F.F_APPS, MENU + 0x164);
  if (current && !presenterUpdate && oldSize === size) F.preserveMenuVersion(rom, image, MENU, size);
  w32(image, size, 0x14);
  w32(image, C.crc32(image.subarray(MENU, MENU + size)), 0x24);
  tableSum(image, 0);
  if (flashApp) {
    const rescue = FL.rescueBlock(flashApp, image.subarray(0, 0x1000));
    if (!flashApp.length || !rescue) throw new Error('Invalid Paradise Flash Tool');
    const table = 0xFFE000;
    image.set(rescue.subarray(0, table - FL.RESCUE_OFF), FL.RESCUE_OFF);
    w32(image, C.crc32(image.subarray(FL.RESCUE_OFF, table)), table + 0x24);
    tableSum(image, table);
  }
  if (!M.isParadiseFlashImage(image, C)) throw new Error('Invalid Paradise boot or rescue layout');
  return image;
}

async function forParadise(rom, { feld, flashApp, hook, gamePort, stub }, backup, subtle = root.crypto?.subtle) {
  if (!subtle) throw new Error('Web Crypto is unavailable');
  if (!screenFitSupport(rom, null, true).portSupported ||
      !M.isFlashImage(rom, C) || labTag(rom, NATIVE_HOOK + 0x100) !== 'PLMLAB02' ||
      C.crc32(rom.subarray(STOCK_BOOT, STOCK_BOOT + BOOT_SIZE)) !== BOOT_CRC) {
    throw new Error('Expected a My Lab v1.0.00 image with the Computer menu and Flash Tool');
  }
  const size = Math.ceil(F.menuPayload(feld).length / 0x1000) * 0x1000;
  const oldSize = u32(rom, NATIVE_HOOK + 0x108);
  if (!size || size > 0xE000 || (size > oldSize &&
      !rom.subarray(MENU + oldSize, MENU + size).every(byte => byte === 0xFF))) {
    throw new Error('The Paradise menu does not fit in the My Lab menu region');
  }
  if (!hook || hook.length <= 0x70 || hook.length > 0x100) throw new Error('Invalid Paradise menu hook');
  const image = Uint8Array.from(rom);
  const template = menuTemplate(rom, feld, stub);
  image.fill(0xFF, MENU, MENU + oldSize);
  image.set(template.subarray(MENU, MENU + size), MENU);
  w32(image, STUB, MENU + 0x160);
  w32(image, F.F_LAUNCH | F.F_APPS, MENU + 0x164);
  image.set(hook, NATIVE_HOOK);
  patchBytes(image, SETTINGS_SELECT, 'caf725ff', branch(SETTINGS_SELECT, NATIVE_HOOK + 0x70, true));
  image.set(encoder.encode('PLMLABP1'), NATIVE_HOOK + 0x100);
  image.fill(0, NATIVE_HOOK + 0x108, NATIVE_HOOK + 0x110);
  removeColdRescue(image);
  await installParadiseGame(image, gamePort, subtle);
  installGarden(image);

  // Keep ParaLab as the boot entry so it can check the recovery key before
  // handing off to the relocated My Lab loader.
  image.set(template.subarray(0, 0x1000));
  w32(image, C.crc32(image.subarray(MENU, MENU + size)), 0x24);
  tableSum(image, 0);
  const rescue = FL.rescueBlock(flashApp, image.subarray(0, 0x1000));
  if (!rescue) throw new Error('Invalid Paradise Flash Tool');
  image.set(rescue, FL.RESCUE_OFF);
  tableSum(image, 0xFFE000);
  if (backup) await pairParadiseBackup(image, backup, subtle);
  if (!M.isParadiseFlashImage(image, C)) throw new Error('Invalid Paradise boot or rescue layout');
  return image;
}

async function pairParadiseBackup(image, backup, subtle = root.crypto?.subtle) {
  const edition = validateParadiseBackup(backup);
  const digest = new Uint8Array(await subtle.digest('SHA-256', backup));
  const offset = M.PARADISE_BACKUP_OFFSET;
  image.set(encoder.encode('PLMLPB01'), offset);
  w32(image, C.crc32(backup.subarray(0, 0x1000)), offset + 8);
  image.set(digest, offset + 12);
  w32(image, edition.at, offset + 44);
  w32(image, C.crc32(backup.subarray(edition.at, edition.at + 0x1000)), offset + 48);
}

function validateParadiseBackup(backup) {
  if (backup.length !== FL.FLASH_SIZE || M.isMyLab(backup) || M.isFlashImage(backup, C) ||
      M.hasParadisePortMarker(backup) || F.isClean(backup))
    throw new Error('Choose an original Paradise ROM backup from this device');
  const edition = F.edition(backup);
  if (!edition)
    throw new Error('Choose an original Paradise ROM backup from this device');
  C.openRom(backup);
  C.verifyRom(backup, []);
  return edition;
}

function paradiseBins() {
  return {
    feld: bundled('APABGAUEAAAVBQAAFQUAABUFAAAVBQAAFQUAABUFAAAVBQAAFQUAABUFAAAXBQAAFQUAABUFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAAAXBQAAFwUAABcFAABGRUxEDAAAAAAAgwAAgAUAAwAAAACg1AAAAAABAJDUAAAACwADABgALJ4WcAEABAADAAAAAQAAAAIAAAADAAAAAAAAAExBTkQAAAAAAAAAAFdBVEVSAAAAAAAAAFNLWQAAAAAAAAAAAAAAAAAAAAAAAAAAAEdWAADfKwAAn34AAEX9AAAIABEAEADAABEAqACoAAEAQAI/AEECHwBABwEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAMAKoAAgC3AQAAAAAAAAQABACqAAEAtwEBAAAAAAAEAAQAqgABALcBAgAAAAAAAAAAAAAAAAAAAAAAAAAAALQAAABAAgAAQAcAAAAAAAAAAAAAtwEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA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REVDTyBVTkFWQUlMQUJMRQBBUFBFQVJBTkNFIFNBVkVEAExBVkVOREVSAEdSQVkAVEFNQSBGSUxFIExPQ0tFRABTQVZFIFJFQ09WRVJZIFBFTkRJTkcATk8gVkFMSUQgTVkgTEFCIFNBVkUASVRFTSBDQVRBTE9HIFVOQVZBSUxBQkxFAFNBVkUgU0xPVFMgVU5BVkFJTEFCTEUAU0FWRSBTTE9UIFJFQURZAFNBVkUgU0VOVABUSUNLRVQAUEFHRSAxIC8gU0xPVCAAR0FSREVOIENBVEFMT0cgVU5BVkFJTEFCTEUAT1JJR0lOQUwgRVlFUwBBIE5FWFQgIEIgT0sgIEMgQkFDSwBUQU1BIEZJTEVTIFNBVkVEAFVOTE9DSyBUQU1BIEZJTEVTAElURU1TAFNBVklORyBTTE9UAFNBVkUgQ1VSUkVOVABBQ1RJVkUAU0VUIE1BWDogOTk5OTkATUFHRU5UQQBDSE9PU0UgRklFTEQARE9PTQBTRVQgT1dORUQgQ09VTlRTAFJFT1BFTiBNWSBMQUIgVE8gQ0hFQ0sATUlTU0lORyBUUkVBU1VSRVMAQ1VSUkVOVCBDT0xPUiAgIEE6IE5FWFQAU0tZAFRBTUEAUkVTVU1JTkcgU0FWRSBSRVNUT1JFAEIgU1RBUlQAQ0hFQ0tJTkcgU0FWRQBTUFJBWVMATk9USElORyBDSEFOR0VEAFJFUExBQ0VTIEFDVElWRSBMT09LAFVOUkVBREFCTEUAQ1lBTgBUN0VNVQBET05FAENMRUFSIFRISVMgU0xPVABTRU5EIFNBVkUAQkFHIElTIEZVTEwARk9PRABBOiBDT1VOVABOTyBBUFBFQVJBTkNFIENIQU5HRVMAVFJPUElDQUwAU09VUkNFIElTIEtFUFQAUkVNT1ZFAEVESVQgQU1PVU5UAENSRUFNAE5PIExPQ0tFRCBGSUxFUwBHQVJERU4AUFJFVklPVVMgU0FWRSBLRVBUAFNMT1QgAERPIE5PVCBESVNDT05ORUNUACAwMTIzNDU2Nzg5Ky1BQkNERUZHSElKS0xNTk9QUVJTVFVWV1hZWmFiY2RlZmdoaWprbG1ub3BxcnN0dXZ3eHl6AEdSRUVOAEIgU0FWRSAgIEMgQkFDSwBCIFJFVklFVyAgQyBCQUNLAElDRQBGTEFTSCBUT09MIERBTUFHRUQATk8gU0FWRQBDTEVBUklORyBTTE9UAEMgPSBOTwBSRU1PVkUgSVRFTT8AU0FWRSBTRVFVRU5DRSBGVUxMAFRPWVMAT1BFTgBBQk9VVABBIE1PVkUgIEIgT0sgIEMgQkFDSwBFWElUIE1FTlUAUElOSwBMSU1FAEVZRVMAVEFNQSBGSUxFIFVOQVZBSUxBQkxFAEFMTCBGSUVMRFMAU0FWRVMARURJVCBUQU1BIFNMT1RTAHYwLjMuMzMAU0VORElORyBTQVZFAEFMTCBQTEFORVQgREVDTyBPV05FRABQT0lOVFMgU0VUVElORyBTQVZFRAAxLzMgQk9EWQBCT0RZAE5FVyBUQU1BAExPQUQgLyBSRVNVTUUAQVQgVEhFIFRPUABDIENBTkNFTAA8IENBTkNFTCA+AFNBVkUgV1JJVEUgRkFJTEVEAFBPVElPTlMATk8gTUlTU0lORyBJVEVNUwBOTyBPV05FRCBJVEVNUwBJTlZJVEUgQU4gQURVTFQgSU4gTVkgTEFCAFZFUlNJT04ARE9XTkxPQUQARE8gTk9UIFNXSVRDSCBPRkYAQiA9IFlFUwBTRUxFQ1QgU0xPVCBUTyBMT0FEAFBMRUFTRSBXQUlUAEZST00gQkFHAEFDQ0VTU09SSUVTAFJFRABVUERBVEUgTUVOVSBGSVJTVABSRVBMQUNFUyBUSElTIFNMT1QAVEFSR0VUIE5PVCBMT0FERUQAQVBQTFkgREVDT1JBVElPTj8ASElERSBUSElTIEVOVFJZAENPTk5FQ1QgVE8gUEFSQUxBQgBCYXNlZCBvbiB3b3JrIGJ5AEIvQyBCQUNLAFNBVkVEAEVYSVQgTUVOVT8AQ09OTkVDVCBCT1RIIFRBTUFTAENPTk5FQ1RFRABJVEVNIExJTUlUUyBBUFBMWQBUUlkgQURESU5HIE1JU1NJTkcgQUdBSU4AQUxMIFRSRUFTVVJFUyBPUEVOAFVOTE9DSyBUUkVBU1VSRVM/AFBST0dSQU0AUE9JTlRTAENIRUNLIExJTksgLyBST00AUEVFUiBGT1VORABCT0RZIEVZRVMAWUVMTE9XAFJFUExBQ0VTIEFDVElWRSBHQU1FAFNBVkUgTE9BREVEAENPUFkgVE8gT1RIRVIgU0xPVABFRElUIE9ORQBHQVJERU4gU0FWRSBJTkNPTVBMRVRFACBERUZBVUxUAE9ORSBGSUVMRABMT0FESU5HIFNBVkUARU1QVFkAUkVBRElORyBTQVZFIElORk8AU0VORElORyBTQVZFIElORk8AQTogRElHSVQAQTogTEVWRUwAQ1JDIENIRUNLIEZBSUxFRABTVEFSVElORyBORVcgR0FNRQBMSVZFAFVOTE9DSyBUUkVBU1VSRT8AUEFHRSAyIC8gU0xPVCAAQiBTQVZFICBDIENBTkNFTABQUkVWSUVXIFVOQVZBSUxBQkxFADAuMy4zMwBTVEFSVCBORVcgR0FNRQBORVcgR0FNRQBMQUIgREVDT1JBVElPTlMAQiBORVhUAFdBVEVSAFQxOEVNVQBDT1BZIFNBVkUgVE8ATE9DS0VEAE1BTkFHRSBCQUcAQSBNT1ZFIEIgT0sgQyBFWElUAFNBVkUgQ1VSUkVOVCBUTwBXQUlUSU5HIEZPUiBQRUVSAEFERCBBTEwgTUlTU0lORwBTQVZJTkcARURJVCBUUkVBU1VSRQBQT0lOVFMgTkVWRVIgRFJPUABTS1kgQkxVRQBieSB4NDN4NjF4NjkAbWFtZWlzZQBNQU5BR0UgR0FNRSBTTE9UUwBBREQgQUxMIFBMQU5FVCBERUNPAENSQUZUIFNUT1JBR0UgRlVMTABMT0NLIFRSRUFTVVJFPwBTTE9UIEZPUk1BVCBVTlNVUFBPUlRFRABVTktOT1dOAFJFU0VBUkNIRVIgTEVWRUwAVEFNQSBGSUxFAE9ORSBUQU1BIEZJTEUAU0xPVCBXUklURSBGQUlMRUQARlJPTQBLRUVQIEVESVRJTkcAUkVDRUlWRSBGUk9NIFRBTUEAfC8tXABTTE9UIFVOUkVBREFCTEUAU0FWSU5HIEdBUkRFTiBTTE9UAENPU01JQwBVU0UgRkxBU0ggVE9PTABTQVZFIElUIFRPIEEgU0xPVCBGSVJTVABTQVZFIFNMT1QgQ0xFQVJFRABUUkFOU0ZFUiBTVE9QUEVEAFNBVkUgQ0hBTkdFUz8ASVRFTSBDQVRFR09SWQBHT1RDSEkgUE9JTlRTAFNFVCBHT1RDSEkgUE9JTlRTIFRPAFJFT1BFTiBQQVJBTEFCIFRPIFJFU1VNRQBERUZBVUxUAEZMQVNIIFRPT0wgTUlTU0lORwBCIEFDQ0VQVABDSEVDS0lORyBST00AMi8zIEVZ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'), flashApp: bundled('8P8BGAkAAAAwv/3n/////w=='),
    hook: bundled('D7QRSABoEUkQ9MBvDNEKaBMMTvKhcINCGL8CBAEyCmCSsjwqDNIB4AAgCGAPvN/4IPAAAAAAAAAAAAAAAAAAAARI3/gU8AC/AIABQPgPACAdjgEQAHADYA3QCBAAAAAAR/b+cYhC69Df+ADwKSsAECEoA9ECSQNKCmDh51/4FPD8DwAgUExCRg=='), gamePort: bundled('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'),
    stub: bundled('crYBTADwALnNqzQScrYERgTxoEQE9Yg0APD2uAAAAABytgFMAPDwuAHviWcA8MC4AAAAAAAAAAAAAAAAAAAAAN/4UMAu4N/4UMAr4N/4TMAo4N/4TMAl4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACEiIiIxMzMzQURERFFVVVUt6Q9QNEgBaDRKE3gju/8jE3ATeAOzEfSAbx3REfQAfxrQL0oSaC9IgkIV0C5IAGgeKAXTLUiCQgLQLUiCQgvRLEgCaCxLmkIG0QJpK0uaQgLRcrYcRoXgH0gBaChK2rEoSpN4w7n/I5Nwk3ijsRxKE2gcSINCDdAcSINCA9AaSABoHigG0hlIEGAR9ABvA9D/9/6/FUgQYA9IG0oTaBH0wG8U0RgMTvKhcYhCA9BA8gADzvKhcwEzE2CYsh4oCNNf+EBBACw/9P6vcrZK4AAjE2C96A9QYEcAgAFAGe0A4PwPACBQTEJMBAMARVBMQlJQTEJNAOD/YFNPTkkAAP9gYWZmZhjtAOD4DwAgLekPUBJIASMSSQmxCEYFIwGIQojSQ5KykUIQ0YGLQPLkcpFCC9NA9jMCkUIH2MGLATkMKQPScrZf+MRBDOABOwLQAPWAUOPnvegPUGBHAAAA4O9gcXd3d3K2T/CKQ0jyQQIaYAQi2mBP9IAB2mhEKgHQATn60SBGACFP9IAyUPgEO0H4BDsEOvnRv/NPj7/zb48GSAAhAWAFSAFoAfTgYQRKEUMBYL/zT4/+5wjtAOAM7QDgBAD6BQ=='),
  };
}

async function createParadiseImage(rom, backup, key) {
  if (!screenFitSupport(rom, null, true).portSupported)
    throw new Error('Unsupported My Lab firmware for Paradise porting');
  if (status(rom) === 'install') rom = await apply(rom, key);
  return forParadise(rom, paradiseBins(), backup);
}

root.ParaLabMyLabMenu = {status,screenFitSupport,createParadiseImage};
if (typeof module !== 'undefined') module.exports = root.ParaLabMyLabMenu;
})(typeof window !== 'undefined' ? window : globalThis);

export function supportedStock(rom){
 return globalThis.ParaLabMyLabMenu.status(rom)==='install' && globalThis.ParaLabMyLabMenu.screenFitSupport(rom,null,true).portSupported;
}
export async function prepareOnlyInRam(rom,key){
 if(!supportedStock(rom))throw Error('Unsupported stock revision');
 const out=await globalThis.ParaLabMyLabMenu.createParadiseImage(rom,null,key);
 // Do not expose a guest firmware recovery utility in this emulated image.
 out.fill(0xff,0xFF0000,0xFFF000);
 return out;
}
