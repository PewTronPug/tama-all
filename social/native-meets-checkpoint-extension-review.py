"""Private generated T18 optional SPI state extension; native regression.

Usage: python -B social/native-meets-checkpoint-extension-review.py ../tama-phase1-private
Source archive and exact generated ROM fixed. No stock or production write.
"""
import ctypes as C
import hashlib
import os
import pathlib
import runpy
import struct
import subprocess
import tarfile
import tempfile
import zlib
import weakref
from dataclasses import dataclass
HERE=pathlib.Path(__file__).resolve().parent
common=runpy.run_path(str(HERE/'native-meets-mmio-review.py'))
ROOT,ARCHIVE,ROM,TERMINAL=[common[k] for k in ('ROOT','ARCHIVE','ROM','TERMINAL')]
open_guest,capture,same_quiet_native=[common[k] for k in ('open_guest','capture','same_quiet_native')]
ROM_SHA=hashlib.sha256(ROM).digest()
TRAILER=68
@dataclass(frozen=True)
class Owned:
    data: bytes
    sha256: bytes
    legacy: bool=False

def source_tree(tmp, fixed_rom=ROM):
    assert type(fixed_rom) is bytes and len(fixed_rom)==0x800000
    fixed_sha=hashlib.sha256(fixed_rom).digest()
    with tarfile.open(ARCHIVE,'r:gz') as archive:
        for m in archive.getmembers():
            if m.isfile() and (m.name.startswith('runtime-src/third_party/t18/') or m.name=='runtime-src/native/web_t18.c'):
                p=tmp/m.name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(archive.extractfile(m).read())
    src=tmp/'runtime-src';core=src/'third_party/t18';web=src/'native/web_t18.c'
    with (core/'t18soc.c').open('a') as f:
        f.write('\n'+(HERE/'native-meets-checkpoint-soc.inc').read_text())
    with web.open('a') as f:
        f.write('\n#define D2_T18_FIXED_FIRMWARE_SHA { '+','.join(hex(x) for x in fixed_sha)+' }\n')
        f.write('#define D2_T18_FIXED_FIRMWARE_PREFIX { '+','.join(hex(x) for x in fixed_rom.rstrip(b'\0'))+' }\n')
        f.write((HERE/'native-meets-checkpoint-web.inc').read_text())
    return [str(core/'t18cpu.c'),str(core/'t18soc.c'),str(web)]

def open_candidate(path, firmware=ROM):
    g=open_guest(path,firmware)
    for name,args in [('spi_count',[]),('checkpoint_size',[]),('checkpoint_capture',[C.c_void_p,C.c_uint32]),('checkpoint_restore',[C.c_void_p,C.c_uint32,C.c_uint32])]:
        fn=getattr(g,'pp_d2_t18_'+name);fn.argtypes=args;fn.restype=C.c_uint32 if name=='checkpoint_size' else C.c_int
    return g

ISSUED=weakref.WeakValueDictionary()
def owned(data,legacy=False):
    assert type(data) is bytes
    token=Owned(data,hashlib.sha256(data).digest(),legacy)
    ISSUED[id(token)]=token
    return token

def save(g, firmware_sha=ROM_SHA):
    size=g.pp_d2_t18_checkpoint_size()
    assert size==g.pp_web_on_save_size()+TRAILER
    out=C.create_string_buffer(size)
    assert g.pp_d2_t18_checkpoint_capture(out,size)==1
    raw=out.raw
    t=raw[-TRAILER:]
    assert t[:8]==b'D2T18CP1' and struct.unpack_from('<III',t,8)==(1,TRAILER,size-TRAILER)
    assert t[32:64]==firmware_sha and struct.unpack_from('<I',t,64)[0]==zlib.crc32(raw[:-4])
    assert raw[:-TRAILER]==capture(g)[0]  # raw remains untouched
    return owned(raw)

def native_restore(g,data,allow_legacy=0):
    raw=C.create_string_buffer(data)
    return g.pp_d2_t18_checkpoint_restore(raw,len(data),allow_legacy)

def restore(g,token,allow_legacy=False):
    # Integrity check and explicit old-state caveat before invoking C.
    # Only locally captured immutable bytes use this wrapper.
    if type(token) is not Owned or ISSUED.get(id(token)) is not token or type(token.data) is not bytes or type(token.sha256) is not bytes or hashlib.sha256(token.data).digest()!=token.sha256:
        raise ValueError('Unowned or corrupt generated checkpoint')
    if token.legacy and not allow_legacy:
        raise ValueError('Legacy checkpoint has no pending FIFO guarantee')
    if token.legacy!=(len(token.data)==g.pp_web_on_save_size()):
        raise ValueError('Legacy state kind mismatch')
    status=native_restore(g,token.data,int(allow_legacy))
    if status!= (2 if token.legacy else 1):raise ValueError('Generated checkpoint refused')
    return 'LEGACY — PENDING FIFO UNKNOWN' if status==2 else 'SYNTHETIC EXTENSION RESTORED'

def recalc_edit(raw,offset,value):
    mutable=bytearray(raw);mutable[offset:offset+len(value)]=value;struct.pack_into('<I',mutable,len(mutable)-4,zlib.crc32(mutable[:-4]));return bytes(mutable)

def expected_words(g):
    raw=capture(g)[0];offset=len(raw)-0x800000-0x20000+0x100
    return struct.unpack_from('<11I',raw,offset)

def main():
    with tempfile.TemporaryDirectory() as d:
        tmp=pathlib.Path(d);sources=source_tree(tmp);lib=tmp/'candidate.so'
        subprocess.run([os.environ.get('CC','cc'),'-DT18_HOLE_IX','-O2','-fPIC','-shared','-Wl,--no-undefined',*sources,'-o',str(lib)],check=True)
        def fresh(name):
            dst=tmp/(name+'.so');dst.write_bytes(lib.read_bytes());return open_candidate(dst)
        a=fresh('a');base_state=capture(a);base=save(a)
        assert a.pp_d2_t18_spi_count()==0
        a.pp_web_on_run(100);pending_state=capture(a);pending=save(a)
        assert a.pp_d2_t18_spi_count()==1 and struct.unpack_from('<I',pending.data,-TRAILER+20)[0]==1
        assert pending.data[-TRAILER+24:-TRAILER+32]==bytes(8)
        target=fresh('target')
        assert restore(target,pending)=='SYNTHETIC EXTENSION RESTORED'
        assert target.pp_d2_t18_spi_count()==1
        same_quiet_native(capture(target),pending_state) # no arbitrary normalize
        # Malformed candidate attempts must preserve active pending state
        # and owned baseline. Most are structurally invalid even with new CRC.
        snapshot=save(target);base_sha=base.sha256
        r=len(pending.data)-TRAILER
        invalid=[
            (pending.data[:-1],0),(pending.data+b'\0',0),
            (recalc_edit(pending.data,r,b'BADMAGIC'),0),
            (recalc_edit(pending.data,r+8,struct.pack('<I',2)),0),
            (recalc_edit(pending.data,r+12,struct.pack('<I',67)),0),
            (recalc_edit(pending.data,r+16,struct.pack('<I',r+1)),0),
            (recalc_edit(pending.data,r+20,struct.pack('<I',9)),0),
            (recalc_edit(pending.data,r+25,b'\x7f'),0), # unused FIFO tail
            (recalc_edit(pending.data,r+32,bytes([ROM_SHA[0]^1])),0),
            (recalc_edit(pending.data,0,b'\0\0\0\0'),0),
            (recalc_edit(pending.data,4,struct.pack('<I',2)),0),
            (recalc_edit(pending.data,8,struct.pack('<I',0)),0),
            (recalc_edit(pending.data,r-1,b'\xff'),0), # foreign generated flash
            (pending.data[:-1]+bytes([pending.data[-1]^1]),0),
            (pending.data,2),
            (base.data[:-TRAILER],0), # implicit legacy refused
            (base.data[:-TRAILER],1), # legacy cannot overwrite active native FIFO
        ]
        for i,(bad,opt) in enumerate(invalid):
            assert native_restore(target,bad,opt)==0,(i,'accepted')
            assert save(target)==snapshot and target.pp_d2_t18_spi_count()==1 and base.sha256==base_sha
        # Full recomputed CRC on altered SRAM is not authentication.
        # The host still requires owned bytes and exact original SHA identity.
        altered=recalc_edit(pending.data,r-0x800000-0x20000+0x100,b'\x77')
        for token in (Owned(altered,pending.sha256),Owned(altered,hashlib.sha256(altered).digest()),Owned(pending.data,pending.sha256,True)):
            try:restore(target,token)
            except ValueError:pass
            else:raise AssertionError('Unbound host restore accepted')
            assert save(target)==snapshot
        # Exact native continuation: unread original FIFO survives and the
        # original CPU independently consumes it after restore.
        a.pp_web_on_run(5000);target.pp_web_on_run(5000)
        expected=(0x40d0,0x4010,0,0,1,4,0,0,0,0x40d0,0)
        assert expected_words(a)==expected_words(target)==expected
        assert a.pp_d2_t18_spi_count()==target.pp_d2_t18_spi_count()==0
        src_terminal,restored_terminal=capture(a),capture(target)
        same_quiet_native(restored_terminal,src_terminal)
        terminal=save(a);displaced=save(target)
        assert struct.unpack_from('<I',src_terminal[0],12+15*4)[0]==TERMINAL
        # Fresh baseline, displaced and terminal retained, no cross-image.
        rolled=fresh('rolled');assert restore(rolled,base)=='SYNTHETIC EXTENSION RESTORED'
        same_quiet_native(capture(rolled),base_state)
        retained=fresh('retained');assert restore(retained,terminal)=='SYNTHETIC EXTENSION RESTORED'
        same_quiet_native(capture(retained),src_terminal)
        assert save(target)==displaced and hashlib.sha256(base.data).digest()==base_sha
        # Actual legacy reader stays available only with an explicit caveat.
        legacy=fresh('legacy')
        old=owned(pending.data[:-TRAILER],legacy=True)
        try:restore(legacy,old)
        except ValueError:pass
        else:raise AssertionError('legacy implicit approval')
        assert restore(legacy,old,allow_legacy=True)=='LEGACY — PENDING FIFO UNKNOWN'
        assert legacy.pp_d2_t18_spi_count()==0
        legacy.pp_web_on_run(5000)
        assert expected_words(legacy)==expected[:4]+(0,0)+expected[6:]
        # Original generic open may accept another 8 MiB image, but this
        # private candidate must refuse to label or restore it.
        wrong=fresh('wrong');different=bytearray(ROM);different[-1]=1
        assert wrong.pp_web_on_open(C.create_string_buffer(bytes(different)),len(different))==1
        before_wrong=capture(wrong);out=C.create_string_buffer(len(pending.data))
        assert wrong.pp_d2_t18_checkpoint_size()==0 and wrong.pp_d2_t18_checkpoint_capture(out,len(pending.data))==0
        assert native_restore(wrong,pending.data)==0 and capture(wrong)==before_wrong
        print('SYNTHETIC TEST ONLY: actual T18 native optional extension preserved pending SPI occupancy1/ready4/read0 through independent fresh native ARM continuation; CPU/SRAM/full flash/LCD exact except documented zero-register table insertion, baseline/displaced retained; 17/17 native malformed/revision/legacy rejection and 1/1 foreign ROM admission and 3/3 host issued-token/SHA/kind checks; explicit legacy restore still lacks FIFO. Stock/Station/unlocks: false.',flush=True)
if __name__=='__main__':
    main()
