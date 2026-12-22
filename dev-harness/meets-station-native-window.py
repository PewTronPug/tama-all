#!/usr/bin/env python3
"""Controlled paired T18 observer run. Never connects a sender or emits guest bytes."""
import argparse, collections, ctypes as C, hashlib, json, pathlib, struct, subprocess, sys

PIN = {
    "Fairy v057": "a10b5d827123b5959e7af33b177f7324cd00685f6c955c7e6ad95557ca68fa10",
    "Magic v058": "0be297694ea52d39bd96452ce352c1e78ae7db7e9df2035717211f663c0539d2",
}
CAP=8192
class Row(C.Structure):
    _fields_=[("cycle",C.c_uint64),("address",C.c_uint32),("write",C.c_uint32),("width",C.c_uint32)]
def digest(x): return hashlib.sha256(x).hexdigest()
def authorize(p):
    if p.generated:
        if p.rom or p.edition or p.authorized:
            raise ValueError("Generated and stock modes are exclusive.")
        return
    if not p.authorized or not p.rom or p.edition not in PIN:
        raise ValueError("Require an authorized local disposable exact edition.")
    if not p.rom.is_file() or p.rom.stat().st_size!=0x800000:
        raise ValueError("Require exact 8 MiB regular firmware file.")
def image(p):
    authorize(p)
    if not p.generated:
        rom=bytearray(p.rom.read_bytes())
        if len(rom)!=0x800000 or digest(rom)!=PIN[p.edition]:
            raise ValueError("Exact edition fingerprint mismatch.")
        return rom
    rom=bytearray(0x800000)
    # ARM: load two MMIO addresses from literal pool, read, write, repeat.
    struct.pack_into("<7I",rom,0x48,0xe59f000c,0xe59f100c,0xe5902000,
                     0xe5812000,0xeafffffc,0xd0000064,0xc0090010)
    return rom

def arm(p):
    lib=C.CDLL(str(p.library.resolve(strict=True)))
    for f,args in (("open",[C.c_void_p,C.c_uint32]),("run",[C.c_uint32]),
                   ("buttons",[C.c_uint32]),("save",[C.c_void_p]),("frame",[C.c_void_p])):
        getattr(lib,"pp_web_on_"+f).argtypes=args
    lib.pp_web_on_save_size.restype=C.c_uint32
    lib.pp_station_trace_end.restype=C.c_uint32
    lib.pp_station_trace_get.argtypes=[C.c_uint32,C.POINTER(Row)]
    rom=image(p)
    buf=(C.c_ubyte*len(rom)).from_buffer(rom)
    try:
        if lib.pp_web_on_open(buf,len(buf))!=1: raise ValueError("Guest could not open.")
    finally: C.memset(buf,0,len(buf))
    plan=json.loads(p.plan)
    if not isinstance(plan,list) or not 1<=len(plan)<=128 or any(
        not isinstance(r,list) or len(r)!=2 or any(type(i)!=int for i in r) or
        not 0<=r[0]<=7 or not 1<=r[1]<=250000 for r in plan
    ): raise ValueError("Expected [buttonMask, microseconds] bounded plan.")
    rows=[]; sums=collections.Counter(); samples=0
    for i,(buttons,us) in enumerate(plan):
        lib.pp_web_on_buttons(buttons)
        if p.arm=="on" and i==p.capture: lib.pp_station_trace_begin()
        lib.pp_web_on_run(us)
        if p.arm=="on" and i==p.capture:
            n=lib.pp_station_trace_end()
            if n>CAP: raise ValueError("Trace overflow; shrink the selected capture step.")
            last=-1
            for j in range(n):
                q=Row()
                if lib.pp_station_trace_get(j,C.byref(q))!=1 or q.cycle<last:
                    raise ValueError("Invalid ordered native trace.")
                last=q.cycle
                sums["%08x:%s:%d"%(q.address,"W" if q.write else "R",q.width)]+=1
            samples=n
        state=bytearray(lib.pp_web_on_save_size())
        if not 0x800000 < len(state) < 0x1000000: raise ValueError("Native serialization size out of range.")
        lcd=bytearray(128*128*4)
        native=(C.c_ubyte*len(state)).from_buffer(state)
        picture=(C.c_ubyte*len(lcd)).from_buffer(lcd)
        lib.pp_web_on_save(native);lib.pp_web_on_frame(picture)
        rows.append([digest(state),digest(lcd)]);C.memset(native,0,len(state));C.memset(picture,0,len(lcd))
    if not 0<=p.capture<len(plan): raise ValueError("Capture step outside plan.")
    return {"cuts":rows,"samples":samples,"groups":dict(sums)}

def main():
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument("library",type=pathlib.Path)
    a.add_argument("--generated",action="store_true")
    a.add_argument("--authorized",action="store_true")
    a.add_argument("--rom",type=pathlib.Path)
    a.add_argument("--edition",choices=PIN)
    a.add_argument("--plan",default="[[0,16],[0,150],[0,20]]")
    a.add_argument("--capture",default=1,type=int)
    a.add_argument("--arm",choices=["off","on"],help=argparse.SUPPRESS)
    p=a.parse_args()
    authorize(p)
    if p.arm:
        print(json.dumps(arm(p)));return
    x,y=(json.loads(subprocess.check_output([sys.executable,*sys.argv,"--arm",i],timeout=90))
         for i in ("off","on"))
    if x["cuts"]!=y["cuts"] or x["samples"]!=0 or y["samples"]==0:
        raise ValueError("Observer parity failed or selected window had no MMIO.")
    if p.generated:
        assert set(y["groups"])=={"d0000064:R:4","c0090010:W:4"}
        assert abs(y["groups"]["d0000064:R:4"]-y["groups"]["c0090010:W:4"])<=1
    print(json.dumps({"exactChecks":len(x["cuts"]),"nativeEvents":y["samples"],
                      "addressTotals":y["groups"],"stationVerified":False}))
if __name__=="__main__":
    main()
