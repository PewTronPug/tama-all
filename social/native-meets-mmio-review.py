"""Independent fixed generated ARM T18 toy IrDA/SPI register witness.
No stock image, incoming byte injection, Station or Bluetooth receiver.
Build pinned observer and a separately compiled uninstrumented source.
Actual native CPU stores distinct values in SRAM; fresh native restore
checks baseline, terminal and displaced state. No application save.
"""
import ctypes as C, hashlib, pathlib, struct, subprocess, sys, tempfile, tarfile, os
from collections import Counter
ROOT=pathlib.Path(sys.argv[1]).resolve()
ARCHIVE=ROOT/'pkg/pocketpet-v53-corresponding-source.tar.gz'
assert hashlib.sha256(ARCHIVE.read_bytes()).hexdigest()=='c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b'
class Row(C.Structure):
 _fields_=[('cycle',C.c_uint64),('address',C.c_uint32),('write',C.c_uint32),('width',C.c_uint32)]
def generated():
 rom=bytearray(0x800000)
 code=[];lit=[];start=0x48
 def load(r,v):
  lit.append((len(code),r,v));code.append(0)
 def write(a,v):
  load(0,a);load(1,v);code.append(0xe5801000)
 def read(a,offset):
  load(0,a);code.extend((0xe5902000,0xe5832000|offset))
 load(3,0xf8000100)
 # UART: no inbound source, one native TX changes busy status, RX remains zero.
 read(0xc0060010,0);write(0xc0060008,0x2000);write(0xc006000c,0x40);write(0xc0060000,0xa5)
 read(0xc0060010,4);read(0xc0060000,8)
 # Distinct original optional radio SPI absent in shipped flags: a native
 # write produces the explicit zero stub response, FIFO occupancy changes.
 read(0xc008000c,12);write(0xc0080008,0x6b)
 # Native CPU delay deliberately creates an unread SPI FIFO checkpoint.
 code.extend((0xe3a04c10,0xe2544001,0x1afffffd))
 read(0xc008000c,16)
 read(0xc0080014,20);read(0xc0080010,24);read(0xc008000c,28);read(0xc0080014,32)
 # Wait via a finite native loop, then check IrDA TX idle and empty RX.
 code.extend((0xe3a04c10,0xe2544001,0x1afffffd)) # mov r4,#0x1000; subs; bne
 read(0xc0060010,36);read(0xc0060000,40)
 terminal=0x20000000+start+len(code)*4;code.append(0xeafffffe)
 for i,r,v in lit:
  off=(len(code)-i-2)*4
  assert 0<=off<4096
  code[i]=0xe59f0000|(r<<12)|off;code.append(v)
 struct.pack_into('<'+'I'*len(code),rom,start,*code)
 return bytes(rom),terminal
ROM,TERMINAL=generated()
def open_guest(path, firmware=ROM):
 lib=C.CDLL(str(path),mode=C.RTLD_LOCAL)
 for name,args in [('open',[C.c_void_p,C.c_uint32]),('run',[C.c_uint32]),('buttons',[C.c_uint32]),('save',[C.c_void_p]),('frame',[C.c_void_p]),('restore',[C.c_void_p,C.c_uint32])]:
  fn=getattr(lib,'pp_web_on_'+name);fn.argtypes=args
  fn.restype=C.c_int if name in ('open','restore') else None
 lib.pp_web_on_save_size.restype=C.c_uint32
 raw=C.create_string_buffer(firmware)
 assert lib.pp_web_on_open(raw,len(firmware))==1
 lib.pp_web_on_buttons(0)
 return lib
def capture(g):
 size=g.pp_web_on_save_size();state=C.create_string_buffer(size);frame=C.create_string_buffer(128*128*4)
 g.pp_web_on_save(state);g.pp_web_on_frame(frame)
 return state.raw,frame.raw
def capture_quiet(g):
 # Deliberately not used for the reproducer raw pending save.
 # Diagnostic acceptance never certifies an unread SPI FIFO.
 if g.pp_d2_generated_spi_pending()!=0:raise ValueError("Pending native SPI FIFO: cannot certify checkpoint")
 return capture(g)
def restore(g,state):
 raw=C.create_string_buffer(state)
 assert g.pp_web_on_restore(raw,len(state))==1
def trace_start(g):
 g.pp_station_trace_begin.restype=None
 g.pp_station_trace_end.restype=C.c_uint32
 g.pp_station_trace_get.argtypes=[C.c_uint32,C.POINTER(Row)]
 g.pp_station_trace_get.restype=C.c_int
 g.pp_station_trace_begin()
def trace_end(g):
 n=g.pp_station_trace_end();assert 0<n<8192,n
 out=[]
 for i in range(n):
  r=Row();assert g.pp_station_trace_get(i,C.byref(r))==1
  out.append((r.cycle,r.address,r.write,r.width))
 return out
def same_quiet_native(restored,original):
 x,xf=restored;y,yf=original
 assert xf==yf and x!=y and len(x)==len(y)
 regs=708;nreg=2756
 def table(raw):
  entries=[struct.unpack_from('<II',raw,regs+i*8) for i in range(256)]
  return {a:v for a,v in entries if a!=1}
 old,new=table(y),table(x)
 extra={0xd0100030:0,0xd0100034:0,0xd0100038:0,0xd03001fc:0}
 assert not (old.keys()&extra.keys()) and new==old|extra,(old,new)
 assert struct.unpack_from('<I',x,nreg)[0]-struct.unpack_from('<I',y,nreg)[0]==4
 assert x[:regs]==y[:regs] and x[nreg+4:]==y[nreg+4:]
 changes=[i for i,(v,w) in enumerate(zip(x,y)) if v!=w]
 assert len(changes)==14,changes
 return changes
if __name__=='__main__':
 with tempfile.TemporaryDirectory() as d:
  tmp=pathlib.Path(d)
  observer=tmp/'observer.so'
  subprocess.run([sys.executable,'-B',str(ROOT/'dev-harness/meets-station-native-observer.py'),str(observer)],check=True)
  with tarfile.open(ARCHIVE,'r:gz') as archive:
   for m in archive.getmembers():
    if m.isfile() and (m.name.startswith('runtime-src/third_party/t18/') or m.name=='runtime-src/native/web_t18.c'):
     path=tmp/m.name;path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(archive.extractfile(m).read())
  src=tmp/'runtime-src';core=src/'third_party/t18';control=tmp/'control.so'
  # Two local-only read-only accessors for the fixed generated test. The
  # archive stays unchanged. No production symbols, native data writes,
  # arbitrary inputs, wire bridge or stock diagnostic API are shipped.
  with (core/'t18soc.c').open('a') as f:
   f.write('\nint tg18_d2_generated_spi_pending(tg18_t *t){return t ? t->spi_rxn : -1;}\n')
  with (src/'native/web_t18.c').open('a') as f:
   f.write('\nextern int tg18_d2_generated_spi_pending(tg18_t *);\nint pp_d2_generated_spi_pending(void){return tg18_d2_generated_spi_pending(m);}\n')
  subprocess.run([os.environ.get('CC','cc'),'-DT18_HOLE_IX','-O2','-fPIC','-shared','-Wl,--no-undefined',str(core/'t18cpu.c'),str(core/'t18soc.c'),str(src/'native/web_t18.c'),'-o',str(control)],check=True)
  # Separate DSO paths keep the original global guest pointers independent.
  a,b=open_guest(observer),open_guest(control)
  baseline=capture(a);assert baseline==capture_quiet(b)
  trace_start(a);a.pp_web_on_run(5000);b.pp_web_on_run(5000);rows=trace_end(a)
  terminal=capture(a);assert terminal==capture_quiet(b)
  s=terminal[0];native_pc=struct.unpack_from('<I',s,12+15*4)[0]
  data=struct.unpack_from('<11I',s,len(s)-0x800000-0x20000+0x100)
  print('native pc',hex(native_pc),'expected',hex(TERMINAL),'SRAM',[hex(x) for x in data],flush=True)
  assert data==(0x40d0,0x4010,0,0,1,4,0,0,0,0x40d0,0),data
  assert native_pc==TERMINAL,native_pc
  assert s[-0x800000:]==baseline[0][-0x800000:]==ROM
  assert sorted(set(x[1]&0xffff0000 for x in rows))==[0xc0060000,0xc0080000]
  assert all(x[3]==4 for x in rows) and all(a[0]<=b[0] for a,b in zip(rows,rows[1:]))
  # Fresh native state sees four documented lazily inserted zero-valued
  # registers from intc_update() and DMA status clear in tg18_load_state().
  # Do not normalize arbitrary state bytes: check exact ABI table positions,
  # count change, known inserted address set, and all other bytes including LCD.
  fresh_path=tmp/'fresh.so';fresh_path.write_bytes(control.read_bytes());fresh=open_guest(fresh_path);restore(fresh,terminal[0])
  rolled_path=tmp/'rolled.so';rolled_path.write_bytes(control.read_bytes());rolled=open_guest(rolled_path);restore(rolled,baseline[0])
  term_diff=same_quiet_native(capture_quiet(fresh),terminal);base_diff=same_quiet_native(capture_quiet(rolled),baseline)
  assert capture(a)==terminal
  # A real omitted native SPI queue is not covered by this quiet equivalence.
  # The actual ARM executes the write then waits; fresh restore has no FIFO.
  pending_path=tmp/'pending.so';pending_path.write_bytes(control.read_bytes());pending=open_guest(pending_path)
  pending.pp_web_on_run(100)
  assert pending.pp_d2_generated_spi_pending()==1
  witness_before=capture(pending);prior_digest=hashlib.sha256(baseline[0]).digest()
  try:capture_quiet(pending)
  except ValueError as err:assert str(err)=='Pending native SPI FIFO: cannot certify checkpoint'
  else:raise AssertionError('Pending SPI passed diagnostic acceptance')
  mid=capture(pending)  # Intentional legacy raw checkpoint to reproduce defect.
  assert mid==witness_before and hashlib.sha256(baseline[0]).digest()==prior_digest
  offset=len(mid[0])-0x800000-0x20000+0x100
  assert struct.unpack_from('<4I',mid[0],offset)==(0x40d0,0x4010,0,0)
  assert struct.unpack_from('<I',mid[0],offset+16)[0]==0
  resumed_path=tmp/'resumed.so';resumed_path.write_bytes(control.read_bytes());resumed=open_guest(resumed_path);restore(resumed,mid[0]);assert resumed.pp_d2_generated_spi_pending()==0
  pending.pp_web_on_run(5000);resumed.pp_web_on_run(5000);left,right=capture_quiet(pending),capture_quiet(resumed)
  original_words=struct.unpack_from('<11I',left[0],offset);resume_words=struct.unpack_from('<11I',right[0],offset)
  assert original_words==data,(original_words,data)
  assert resume_words==data[:4]+(0,0)+data[6:],(resume_words,data)
  assert left[0][-0x800000:]==right[0][-0x800000:]==ROM
  print('SYNTHETIC TEST ONLY: 14 known raw byte differences for quiet native restore; exact CPU/SRAM/flash/LCD and documented zero-entry semantic equivalence; pending native SPI write -> restored FIFO LOST, original occupancy/ready=1/4 vs restored 0/0. No Station or retail acceptance. Events:',len(rows),'groups:',dict(Counter((hex(x[1]),'W' if x[2] else 'R') for x in rows)),flush=True)
