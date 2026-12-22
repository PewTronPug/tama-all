import ctypes as C
import pathlib
import subprocess
import tempfile

here=pathlib.Path(__file__).resolve().parent
class Row(C.Structure):
    _fields_=[("cycle", C.c_uint64), ("address", C.c_uint32),
              ("write", C.c_uint32), ("width", C.c_uint32)]

with tempfile.TemporaryDirectory() as tmp:
    out=pathlib.Path(tmp)/"observer.so"
    subprocess.run(["python3",str(here/"meets-station-native-observer.py"),str(out),"--test-hooks"],check=True)
    lib=C.CDLL(str(out))
    lib.pp_station_trace_end.restype=C.c_uint32
    lib.pp_station_trace_generated.argtypes=[C.c_uint]
    lib.pp_station_trace_get.argtypes=[C.c_uint32,C.POINTER(Row)]
    row=Row()
    lib.pp_station_trace_generated(1)
    assert lib.pp_station_trace_end()==0
    lib.pp_station_trace_begin()
    lib.pp_station_trace_generated(4096)
    assert lib.pp_station_trace_get(0,C.byref(row))==0
    assert lib.pp_station_trace_end()==8192
    for i in range(8192):
        assert lib.pp_station_trace_get(i,C.byref(row))==1
        assert (row.cycle,row.address,row.write,row.width)==(
            42+i//2, (0xD0000064,0xC0090010)[i%2],i%2,4)
    assert lib.pp_station_trace_get(8192,C.byref(row))==0
    lib.pp_station_trace_begin()
    lib.pp_station_trace_generated(4097)
    assert lib.pp_station_trace_end()==0xffffffff
    assert lib.pp_station_trace_get(0,C.byref(row))==0
    lib.pp_station_trace_begin()
    lib.pp_station_trace_generated(1)
    assert lib.pp_station_trace_end()==2
    assert lib.pp_station_trace_get(0,C.byref(row))==1 and row.cycle==42
print("8192 native MMIO read/write rows exact; disabled, active, index, overflow and fresh-capture checks passed")
