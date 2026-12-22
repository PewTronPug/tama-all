"""Fixed generated S1C33 program for the synthetic-only mutable Pierce lab."""
import hashlib,struct,sys
ROM=0x800000; START=0x400; RAM=0x800
def build(mode):
 c=[]
 def emit(*ops):c.extend(ops)
 def imm(r,x):emit(0xc000|((x>>19)&0x1fff),0xc000|((x>>6)&0x1fff),0x6c00|((x&63)<<4)|r)
 def store(a,r):emit(0x3400|(a<<4)|r)
 def load(a,r):emit(0x2400|(a<<4)|r)
 def sel(x):imm(5,x);store(1,5)
 def tx(b):imm(5,b);emit(0x3c25)
 def rx():emit(0x3036,0x3576)
 def cmd(b,n=0):
  sel(0)
  for x in b:tx(x)
  for _ in range(n):tx(0);rx()
  sel(16)
 def status():cmd([5],1)
 def read(a):cmd([3,a>>16,(a>>8)&255,a&255],1)
 def gate(release):
  if release:load(4,6);emit(0x7016,0x18fe)
  load(4,6);emit(0x7016,0x1afe)
 imm(1,0x301900);imm(2,0);store(1,2);emit(0x6c02,0xc008,0x3412,0xc00c,0x3412,0x6c12,0xc01c,0x3412,0xc020,0x3412)
 imm(1,0x30038c);imm(2,0x301704);imm(3,0x301700);imm(4,0x300380);sel(16);gate(False);imm(7,RAM)
 if mode==2:
  cmd([2,0,1,0xff,0]);emit(0x1e00)
 else:
  status();read(0x1ff);read(0x100);read(0x200)
  cmd([6]);status();cmd([2,0,1,0xff,0,0x0f]);status();gate(True)
  status();gate(True)
  status();read(0x1ff);read(0x100);read(0x200)
  cmd([6]);cmd([2,0,1,0xff,0xff]);status();gate(True)
  status();read(0x1ff)
  cmd([6]);cmd([0x20,0,1,0xff]);status();gate(True)
  status();gate(True)
  status();read(0x1ff);read(0xfff);read(0x1000)
  emit(0x1e00)
 b=bytearray(ROM);struct.pack_into('<I',b,0x400000,0x02000400);struct.pack_into('<'+'H'*len(c),b,START,*c)
 return c,hashlib.sha256(b).digest(),0x02000400+2*(len(c)-1)
with open(sys.argv[1],'w') as f:
 for mode in (0,2):
  code,digest,terminal=build(mode)
  f.write('static const uint16_t mutable_code_%d[]={%s};\n'%(mode,','.join(hex(x) for x in code)))
  f.write('static const uint8_t mutable_digest_%d[]={%s};\n'%(mode,','.join(hex(x) for x in digest)))
  f.write('#define MUTABLE_TERMINAL_%d %du\n'%(mode,terminal))
