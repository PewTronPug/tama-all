"""Actual generated T18 SPI FIFO capacity/partial drain checkpoint matrix.
No stock, radio, Bluetooth, Station or production save changes.
"""
import ctypes as C
import hashlib
import os
import pathlib
import runpy
import struct
import subprocess
import tempfile
HERE=pathlib.Path(__file__).resolve().parent
h=runpy.run_path(str(HERE/'native-meets-checkpoint-extension-review.py'))
source_tree,open_candidate,capture,save,restore,same_quiet_native,owned=[h[k] for k in ('source_tree','open_candidate','capture','save','restore','same_quiet_native','owned')]
T=68
def generated_capacity():
    rom=bytearray(0x800000);code=[];literals=[];start=0x48
    def load(r,v):
        literals.append((len(code),r,v));code.append(0)
    def wr(a,v):
        load(0,a);load(1,v);code.append(0xe5801000)
    def rd(a,o):
        load(0,a);code.extend((0xe5902000,0xe5832000|o))
    def wait(pressed):
        target=len(code);code.extend((0xe5952000,0xe3120020)) # ldr r2,[r5], tst #32
        cond=0 if pressed else 1
        delta=target-(len(code)+2);code.append((cond<<28)|0x0a000000|(delta&0xffffff))
    load(3,0xf8000100);load(5,0xc0000020)
    for i in range(17):
        wait(True)
        # Ship flags: zero stub response; ninth write is discarded by full FIFO.
        if i<9:
            wr(0xc0080008,0x40+i);load(2,0x40+i);code.append(0xe5832000|(12*i+8))
        else:
            rd(0xc0080010,12*i+8)
        rd(0xc008000c,12*i);rd(0xc0080014,12*i+4)
        wait(False)
    terminal=0x20000000+start+len(code)*4;code.append(0xeafffffe)
    for i,r,v in literals:
        off=(len(code)-i-2)*4;assert 0<=off<4096
        code[i]=0xe59f0000|(r<<12)|off;code.append(v)
    struct.pack_into('<'+'I'*len(code),rom,start,*code)
    return bytes(rom),terminal
ROM,TERMINAL=generated_capacity();SHA=hashlib.sha256(ROM).digest()
# i9 is first drain (8->7), last i16 is 0.
EXPECTED=[min(i+1,8) if i<9 else 16-i for i in range(17)]
WORDS=[(min(n,7),4 if n else 0,0x40+i if i<9 else 0) for i,n in enumerate(EXPECTED)]
def advance(g):
    for mask in (1,0):
        g.pp_web_on_buttons(mask);g.pp_web_on_run(50)
def read_rows(g):
    b=capture(g)[0];offset=len(b)-0x800000-0x20000+0x100
    return [struct.unpack_from('<III',b,offset+12*i) for i in range(17)]
def main():
    with tempfile.TemporaryDirectory() as d:
        tmp=pathlib.Path(d);src=source_tree(tmp,ROM);lib=tmp/'candidate.so'
        subprocess.run([os.environ.get('CC','cc'),'-DT18_HOLE_IX','-O2','-fPIC','-shared','-Wl,--no-undefined',*src,'-o',str(lib)],check=True)
        def fresh(name):
            path=tmp/(name+'.so');path.write_bytes(lib.read_bytes());return open_candidate(path,ROM)
        a=fresh('original');a.pp_web_on_run(50)
        base=capture(a);baseline=save(a,SHA);assert a.pp_d2_t18_spi_count()==0
        cases=[];legacy_results=[]
        for i,n in enumerate(EXPECTED):
            original_before=capture(a);cp=save(a,SHA);before=a.pp_d2_t18_spi_count()
            b=fresh('restore'+str(i));assert restore(b,cp)=='SYNTHETIC EXTENSION RESTORED'
            assert b.pp_d2_t18_spi_count()==before
            same_quiet_native(capture(b),original_before)
            advance(a);advance(b)
            assert a.pp_d2_t18_spi_count()==b.pp_d2_t18_spi_count()==n
            assert read_rows(a)[:i+1]==read_rows(b)[:i+1]==WORDS[:i+1],(i,read_rows(a)[:i+1],WORDS[:i+1])
            same_quiet_native(capture(b),capture(a))
            cases.append([before,n])
            # Every representable occupancy is legacy-checked once.
            if before not in legacy_results:
                legacy=fresh('legacy'+str(before));old=owned(cp.data[:-T],legacy=True)
                try:restore(legacy,old)
                except ValueError:pass
                else:raise AssertionError('legacy implicit restore')
                assert restore(legacy,old,allow_legacy=True)=='LEGACY — PENDING FIFO UNKNOWN' and legacy.pp_d2_t18_spi_count()==0
                legacy_results.append(before)
        terminal=capture(a);assert read_rows(a)==WORDS and struct.unpack_from('<I',terminal[0],12+15*4)[0]==TERMINAL
        displaced=save(a,SHA);rolled=fresh('rollback');restore(rolled,baseline);same_quiet_native(capture(rolled),base)
        retained=fresh('retained');restore(retained,displaced);same_quiet_native(capture(retained),terminal)
        assert save(a,SHA)==displaced and len(cases)==17 and set(legacy_results)==set(range(9))
        print('SYNTHETIC TEST ONLY: actual native T18 capacity/partial drain continuation',cases,'legacy unknown',legacy_results,'native rows',WORDS,'PC',hex(TERMINAL),'rollback/canonical exact; stock/Station/unlocks false',flush=True)
if __name__=='__main__':main()
