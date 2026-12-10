import { expandLegacyPixSave } from '../pix-save-compat.mjs';
import { drawPixDiagnosticSprites, drawPixIndexedPetScene, drawPixSetupScene, drawPixCareGrid, drawPixSleepingCareNotice, drawPixUpperMenu, drawPixCollectionPage, drawPixQuizChoices, drawPixCameraViewfinder, drawPixSelfieGuide, drawPixSettingsSheet, drawPixConnectWait, drawPixHulaHoop, drawPixCoffeeCup } from '../pix-sprites.mjs?v=pix-coffee-v72';
function isVirtualPixFrame(frame, w, h) {
    if (w !== 128 || h !== 128) return false;
    const pattern = [[255,255,0],[0,255,0],[0,255,255],[0,0,255]];
    return [32, 64, 96].filter(y => pattern.every((rgb, i) => {
        const at = (y * w + 16 + 32 * i) * 4;
        return rgb.every((n, c) => Math.abs(n - frame[at + c]) <= 18);
    })).length >= 2;
}
/* @ts-self-types="./pocketpet_wasm.d.ts" */

export class BrowserCore {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        BrowserCoreFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_browsercore_free(ptr, 0);
    }
    /**
     * @returns {Float32Array}
     */
    audio() {
        const ret = wasm.browsercore_audio(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    audio_generation() {
        const ret = wasm.browsercore_audio_generation(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    audio_hz() {
        const ret = wasm.browsercore_audio_hz(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Uint8Array}
     */
    battery() {
        const ret = wasm.browsercore_battery(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @param {number} addr
     * @returns {number}
     */
    care_probe(addr) {
        const ret = wasm.browsercore_care_probe(this.__wbg_ptr, addr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    care_profile() {
        const ret = wasm.browsercore_care_profile(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {string}
     */
    care_signals() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.browsercore_care_signals(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {boolean}
     */
    deep_sleep() {
        const ret = wasm.browsercore_deep_sleep(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {number | undefined}
     */
    device_key() {
        const ret = wasm.browsercore_device_key(this.__wbg_ptr);
        return ret === Number.MAX_SAFE_INTEGER ? undefined : ret;
    }
    /**
     * @returns {bigint}
     */
    execution_cycles() {
        const ret = wasm.browsercore_execution_cycles(this.__wbg_ptr);
        return BigInt.asUintN(64, ret);
    }
    /**
     * @returns {Uint8Array}
     */
    frame({ composeCameraText = false, composeCameraGuide = false } = {}) {
        wasm.pix_sprite_begin?.();
        const ret = wasm.browsercore_frame(this.__wbg_ptr);
        const pixels = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        const vram = wasm.pix_sprite_vram?.(), sram = wasm.pix_sprite_sram?.();
        const bytes = getUint8ArrayMemory0();
        if (vram && sram && vram + 0x6400 <= bytes.length && sram + 0x20000 <= bytes.length) {
            const w = this.width(), h = this.height();
            const table = bytes.subarray(vram + 0x5800, vram + 0x6400);
            const expanded = wasm.pix_graphics_storage?.() === 0x40000 && bytes.length >= sram + 0x40000;
            const tiles = bytes.subarray(sram + 0x18000, sram + (expanded ? 0x40000 : 0x20000));
            const palette = bytes.subarray(vram + 0x3800, vram + 0x3a00);
            if (drawPixCareGrid(pixels, w, h, table, tiles, palette)) return pixels;
            if (drawPixSleepingCareNotice(pixels, w, h, table, tiles, palette)) return pixels;
            if (drawPixSettingsSheet(pixels, w, h, table, tiles, palette)) return pixels;
            if (drawPixConnectWait(pixels, w, h, table, tiles, palette)) return pixels;
            if (drawPixQuizChoices(pixels, w, h, table, tiles, palette,
                { replaceTestFeed: composeCameraText, identifyTestFeed: isVirtualPixFrame })) return pixels;
            // Camera permission and a streaming track can remain active after
            // leaving the optical scene. An exact Notebook sheet signature
            // still owns its LCD and must not fall back to striped sprites.
            if (drawPixCollectionPage(pixels, w, h, table, tiles, palette)) return pixels;
            if (!composeCameraText && expanded && drawPixUpperMenu(pixels, w, h, table, tiles, palette)) return pixels;
            if (drawPixSetupScene(pixels, w, h, table, tiles, palette,
                { replaceTestFeed: !composeCameraText && isVirtualPixFrame(pixels, w, h) })) return pixels;
            if (expanded && drawPixHulaHoop(pixels, w, h, table, tiles, palette)) return pixels;
            if (expanded && drawPixCoffeeCup(pixels, w, h, table, tiles, palette)) return pixels;
            const indexedScene = drawPixIndexedPetScene(pixels, w, h, table, tiles, palette);
            if (drawPixCameraViewfinder(pixels, w, h, table, tiles, palette)) return pixels;
            if (composeCameraGuide && drawPixSelfieGuide(pixels, w, h, table, tiles, palette, composeCameraText, isVirtualPixFrame)) return pixels;
            drawPixDiagnosticSprites(pixels, w, h, table, tiles, palette,
                { compositeOverTestImage: indexedScene || composeCameraText || isVirtualPixFrame(pixels, w, h), textOnly: indexedScene });
        }
        return pixels;
    }
    /**
     * @returns {number}
     */
    height() {
        const ret = wasm.browsercore_height(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @param {number} mask
     * @param {number} wheel
     */
    input(mask, wheel) {
        const ret = wasm.browsercore_input(this.__wbg_ptr, mask, wheel);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * @returns {number}
     */
    keyscan_progress() {
        const ret = wasm.browsercore_keyscan_progress(this.__wbg_ptr);
        return ret;
    }
    /**
     * @param {Uint8Array | number[]} rom
     * @returns {boolean}
     */
    keyscan_start(rom) {
        const ptr0 = passArray8ToWasm0(rom, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.browsercore_keyscan_start(this.__wbg_ptr, ptr0, len0);
        return ret !== 0;
    }
    /**
     * -1 means active, -2 means exhausted, and a nonnegative value is the key.
     * @param {number} limit
     * @returns {number}
     */
    keyscan_step(limit) {
        const ret = wasm.browsercore_keyscan_step(this.__wbg_ptr, limit);
        return ret;
    }
    /**
     * @param {number} id
     * @param {Uint8Array | number[]} rom
     * @param {number} key
     * @param {boolean} has_key
     */
    load(id, rom, key, has_key) {
        const val2 = +id;
        const val3 = +key;
        const val4 = +has_key;
        const ptr0 = passArray8ToWasm0(rom, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        let ret;
        wasm.select_pix_sram?.(val2 === 14 || val2 === 15);
        try { ret = wasm.browsercore_load(this.__wbg_ptr, val2, ptr0, len0, val3, val4); }
        finally { wasm.select_pix_sram?.(0); }
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * @param {Uint8Array | number[]} rom
     * @param {number} key
     * @param {boolean} has_key
     */
    load_paradise(rom, key, has_key) {
        const val2 = +key;
        const val3 = +has_key;
        const ptr0 = passArray8ToWasm0(rom, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.browsercore_load_paradise(this.__wbg_ptr, ptr0, len0, val2, val3);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    constructor() {
        const ret = wasm.browsercore_new();
        this.__wbg_ptr = ret;
        BrowserCoreFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * @returns {number}
     */
    // In an awake guest (including live Camera) reject the standby path
    // without serializing its RAM or delaying the physical shutter.
    pixCalendarStandbyHint() {
        const value = wasm.browsercore_pix_calendar_standby_hint?.(this.__wbg_ptr);
        return value === undefined ? undefined : Boolean(value);
    }
    program_counter() {
        const ret = wasm.browsercore_program_counter(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @param {Uint8Array | number[]} b
     */
    restore(b) {
        try { this.restoreRaw(b); }
        catch (reason) {
            if (!wasm.pix_graphics_storage || String(reason) !== 'Pix save-state version, model or memory layout mismatch') throw reason;
            let migrated;
            try { migrated = expandLegacyPixSave(b); } catch { throw reason; }
            if (!migrated) throw reason;
            this.restoreRaw(migrated);
        }
    }
    restoreRaw(b) {
        const ptr0 = passArray8ToWasm0(b, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.browsercore_restore(this.__wbg_ptr, ptr0, len0);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * @returns {number}
     */
    rtc_seconds() {
        const ret = wasm.browsercore_rtc_seconds(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Uint8Array}
     */
    save() {
        const ret = wasm.browsercore_save(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @param {string} name
     */
    set_rom_name(name) {
        const ptr0 = passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        wasm.browsercore_set_rom_name(this.__wbg_ptr, ptr0, len0);
    }
    /**
     * @returns {boolean}
     */
    sound_gate() {
        const ret = wasm.browsercore_sound_gate(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @param {number} us
     */
    tick(us) {
        const ret = wasm.browsercore_tick(this.__wbg_ptr, us);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * @returns {number}
     */
    width() {
        const ret = wasm.browsercore_width(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) BrowserCore.prototype[Symbol.dispose] = BrowserCore.prototype.free;

/**
 * @param {Uint8Array | number[]} rom
 * @returns {Uint8Array}
 */
export function rom_sha256(rom) {
    const ptr0 = passArray8ToWasm0(rom, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rom_sha256(ptr0, len0);
    var v2 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v2;
}
function __wbg_get_imports() {
    const import0 = {
        __proto__: null,
        __wbg___wbindgen_throw_4c88d8bf264fd984: function(arg0, arg1) {
            throw new Error(getStringFromWasm0(arg0, arg1));
        },
        __wbindgen_generic_0000000000000001: function(arg0, arg1) {
            // Cast intrinsic for `Ref(String) -> Externref`.
            const ret = getStringFromWasm0(arg0, arg1);
            return ret;
        },
        __wbindgen_init_externref_table: function() {
            const table = wasm.__wbindgen_externrefs;
            table.set(0, undefined);
            table.set(1024, undefined);
            table.set(1025, null);
            table.set(1026, true);
            table.set(1027, false);
        },
    };
    return {
        __proto__: null,
        "./pocketpet_wasm_bg.js": import0,
    };
}

const BrowserCoreFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_browsercore_free(ptr, 1));

function getArrayF32FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getFloat32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}

function getArrayU8FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint8ArrayMemory0().subarray(ptr / 1, ptr / 1 + len);
}

let cachedFloat32ArrayMemory0 = null;
function getFloat32ArrayMemory0() {
    if (cachedFloat32ArrayMemory0 === null || cachedFloat32ArrayMemory0.byteLength === 0) {
        cachedFloat32ArrayMemory0 = new Float32Array(wasm.memory.buffer);
    }
    return cachedFloat32ArrayMemory0;
}

function getStringFromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return decodeText(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}

let cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
    if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
        cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
    }
    return cachedUint8ArrayMemory0;
}

function passArray8ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 1, 1) >>> 0;
    getUint8ArrayMemory0().set(arg, ptr / 1);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passStringToWasm0(arg, malloc, realloc) {
    if (realloc === undefined) {
        const buf = cachedTextEncoder.encode(arg);
        const ptr = malloc(buf.length, 1) >>> 0;
        getUint8ArrayMemory0().subarray(ptr, ptr + buf.length).set(buf);
        WASM_VECTOR_LEN = buf.length;
        return ptr;
    }

    let len = arg.length;
    let ptr = malloc(len, 1) >>> 0;

    const mem = getUint8ArrayMemory0();

    let offset = 0;

    for (; offset < len; offset++) {
        const code = arg.charCodeAt(offset);
        if (code > 0x7F) break;
        mem[ptr + offset] = code;
    }
    if (offset !== len) {
        if (offset !== 0) {
            arg = arg.slice(offset);
        }
        ptr = realloc(ptr, len, len = offset + arg.length * 3, 1) >>> 0;
        const view = getUint8ArrayMemory0().subarray(ptr + offset, ptr + len);
        const ret = cachedTextEncoder.encodeInto(arg, view);

        offset += ret.written;
        ptr = realloc(ptr, len, offset, 1) >>> 0;
    }

    WASM_VECTOR_LEN = offset;
    return ptr;
}

function takeFromExternrefTable0(idx) {
    const value = wasm.__wbindgen_externrefs.get(idx);
    wasm.__externref_table_dealloc(idx);
    return value;
}

let cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
cachedTextDecoder.decode();
const MAX_SAFARI_DECODE_BYTES = 2146435072;
let numBytesDecoded = 0;
function decodeText(bytes) {
    numBytesDecoded += bytes.length;
    if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
        cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
        cachedTextDecoder.decode();
        numBytesDecoded = bytes.length;
    }
    return cachedTextDecoder.decode(bytes);
}

const cachedTextEncoder = new TextEncoder();

if (!('encodeInto' in cachedTextEncoder)) {
    cachedTextEncoder.encodeInto = function (arg, view) {
        const buf = cachedTextEncoder.encode(arg);
        view.set(buf);
        return {
            read: arg.length,
            written: buf.length
        };
    };
}

let WASM_VECTOR_LEN = 0;

let wasmModule, wasmInstance, wasm;
export const pixCameraExports = () => wasm;
function __wbg_finalize_init(instance, module) {
    wasmInstance = instance;
    wasm = instance.exports;
    wasmModule = module;
    cachedFloat32ArrayMemory0 = null;
    cachedUint8ArrayMemory0 = null;
    wasm.__wbindgen_start();
    return wasm;
}

async function __wbg_load(module, imports) {
    if (typeof Response === 'function' && module instanceof Response) {
        if (!module.ok) {
            throw new Error(`failed to fetch Wasm: ${module.status} ${module.statusText} fetching '${module.url}'`);
        }

        if (typeof WebAssembly.instantiateStreaming === 'function') {
            try {
                return await WebAssembly.instantiateStreaming(module, imports);
            } catch (e) {
                const validResponse = expectedResponseType(module.type);

                if (validResponse && module.headers.get('Content-Type') !== 'application/wasm') {
                    console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);

                } else { throw e; }
            }
        }

        const bytes = await module.arrayBuffer();
        return await WebAssembly.instantiate(bytes, imports);
    } else {
        const instance = await WebAssembly.instantiate(module, imports);

        if (instance instanceof WebAssembly.Instance) {
            return { instance, module };
        } else {
            return instance;
        }
    }

    function expectedResponseType(type) {
        switch (type) {
            case 'basic': case 'cors': case 'default': return true;
        }
        return false;
    }
}

function initSync(module) {
    if (wasm !== undefined) return wasm;


    if (module !== undefined) {
        if (Object.getPrototypeOf(module) === Object.prototype) {
            ({module} = module)
        } else {
            console.warn('using deprecated parameters for `initSync()`; pass a single object instead')
        }
    }

    const imports = __wbg_get_imports();
    if (!(module instanceof WebAssembly.Module)) {
        module = new WebAssembly.Module(module);
    }
    const instance = new WebAssembly.Instance(module, imports);
    return __wbg_finalize_init(instance, module);
}

let __wbg_init_promise;
async function __wbg_init(module_or_path) {
    if (wasm !== undefined) return wasm;
    if (__wbg_init_promise === undefined) {
        __wbg_init_promise = __wbg_init_once(module_or_path);
        __wbg_init_promise.catch(() => { __wbg_init_promise = undefined; });
    }
    return __wbg_init_promise;
}

async function __wbg_init_once(module_or_path) {

    if (module_or_path !== undefined) {
        if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
            ({module_or_path} = module_or_path)
        } else {
            console.warn('using deprecated parameters for the initialization function; pass a single object instead')
        }
    }

    if (module_or_path === undefined) {
        module_or_path = new URL('pocketpet_wasm_bg.wasm', import.meta.url);
    }
    const imports = __wbg_get_imports();

    if (typeof module_or_path === 'string' || (typeof Request === 'function' && module_or_path instanceof Request) || (typeof URL === 'function' && module_or_path instanceof URL)) {
        module_or_path = fetch(module_or_path);
    }

    const { instance, module } = await __wbg_load(await module_or_path, imports);

    return __wbg_finalize_init(instance, module);
}

export { initSync, __wbg_init as default };
