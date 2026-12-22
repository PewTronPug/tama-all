"""Fixed generated original Tama-Go 6502 figure -> I2C EEPROM fixture."""
import hashlib,sys
BASE=0xc000;RAM=0x80;MARK=0x90;SUM=0x91;ACK=0x92;ID=0x93;READ=0xa0;TMP=0xc0
def record(t):
 b=[0x54,0x37,0x46,0x31,t,0x10,0x82,0x33,0x94,0x75,0x16,0xb7,0x58,0xd9,0x3a]
 return b+[sum(b)&255]
def build(t,variant):
 c=[];labels={};patch=[];counter=0
 def emit(*a):c.extend(a)
 def ab(op,a):emit(op,a&255,a>>8)
 def imm(a):emit(0xa9,a)
 def read(a):ab(0xad,a)
 def store(a):ab(0x8d,a)
 def write(a,b):imm(b);store(a)
 def ld(a):emit(0xa5,a)
 def st(a):emit(0x85,a)
 def mark(x):imm(x);st(MARK)
 def label(s):labels[s]=len(c)
 def branch(op,s):emit(op,0);patch.append((len(c)-1,s,'rel'))
 def jmp(s):emit(0x4c,0,0);patch.append((len(c)-2,s,'abs'))
 def jsr(s):emit(0x20,0,0);patch.append((len(c)-2,s,'abs'))
 def terminal():emit(0x4c,(BASE+len(c))&255,(BASE+len(c))>>8)
 def fail_unless_equal(x):
  nonlocal counter
  s='ok'+str(counter);counter+=1
  branch(0xf0,s);mark(x);terminal();label(s)
 def spi(b,store_at=None):
  write(0x30b3,b);read(0x30b6)
  if store_at is not None:st(store_at)
 def wait_button(bit,name):
  label(name);read(0x3012);emit(0x29,bit);branch(0xd0,name)
 def send_const(x):imm(x);jsr('sendbyte')
 def bus_start():
  write(0x3015,7);write(0x3016,0x14);write(0x3016,0x15);write(0x3016,0x17);write(0x3016,0x16);write(0x3016,0x14)
 def bus_restart():
  write(0x3015,7);write(0x3016,0x15);write(0x3016,0x17);write(0x3016,0x16);write(0x3016,0x14)
 def bus_stop():
  write(0x3016,0x14);write(0x3015,7);write(0x3016,0x16);write(0x3016,0x17);write(0x3016,0x10)
 def write_half(start):
  bus_start();send_const(0xa0);send_const((0x1f8+start)>>8);send_const((0x1f8+start)&255)
  for i in range(start,start+8):ld(RAM+i);jsr('sendbyte')
 emit(0x78,0xa2,0xff,0x9a);write(0x3015,7);write(0x3016,0x10);write(0x3011,0x10);write(0x3012,0)
 label('presence');read(0x3012);emit(0x29,0x60);branch(0xf0,'presence');st(ID);emit(0xc9,t<<5);fail_unless_equal(0xe2)
 write(0x3012,0x10)
 if variant==3:
  write(0x3016,0);spi(3);spi(0);spi(0x0f);spi(0xf8);write(0x30b3,0);write(0x3016,0x10);terminal()
 else:
  write(0x3016,0);spi(3);spi(0);spi(0x0f);spi(0xf8)
  for i in range(16):spi(0,RAM+i)
  write(0x3016,0x10);write(0x3012,0)
  imm(0)
  for i in range(15):emit(0x18,0x65,RAM+i)
  st(SUM);emit(0xc5,RAM+15);fail_unless_equal(0xe1)
  for i,b in enumerate(record(t)):ld(RAM+i);emit(0xc9,b);fail_unless_equal(0xe3)
  mark(0xa1)
  label('ejected');read(0x3012);emit(0x29,0x60);branch(0xd0,'ejected')
  wait_button(2,'approve')
  write_half(0)
  if variant==4:
   mark(0xb2);terminal()
  else:
   bus_stop();mark(0xb1)
   wait_button(4,'continue')
   write_half(8);bus_stop()
   # Actual EEPROM random/sequential read of both written pages.
   bus_start();send_const(0xa0);send_const(1);send_const(0xf8)
   bus_restart();send_const(0xa1);write(0x3015,6);write(0x3016,0x15)
   for i in range(16):
    jsr('readbyte');st(READ+i)
    if i!=15:
     write(0x3016,0x14);write(0x3015,7);write(0x3016,0x16);write(0x3016,0x14);write(0x3015,6);write(0x3016,0x15)
    else:write(0x3016,0x17);write(0x3016,0x15)
   bus_stop();mark(0xa2);terminal()
 # Actual native software I2C subroutines; no host EEPROM byte calls.
 label('sendbyte');st(TMP);emit(0xa2,8)
 label('sendbit');emit(0x06,TMP);imm(0x14);branch(0x90,'sendzero');emit(0x09,1)
 label('sendzero');store(0x3016);emit(0x09,2);store(0x3016);emit(0x29,0xfd);store(0x3016);emit(0xca);branch(0xd0,'sendbit')
 write(0x3015,6);write(0x3016,0x17);read(0x3016);emit(0x29,1);fail_unless_equal(0xe4)
 emit(0xe6,ACK);write(0x3016,0x15);write(0x3015,7);emit(0x60)
 label('readbyte');imm(0);st(TMP);emit(0xa2,8)
 label('readbit');write(0x3016,0x17);read(0x3016);emit(0x29,1,0x4a,0x26,TMP);write(0x3016,0x15);emit(0xca);branch(0xd0,'readbit');ld(TMP);emit(0x60)
 for at,name,kind in patch:
  target=labels[name]
  if kind=='rel':
   rel=target-at-1;assert -128<=rel<128,(name,rel);c[at]=rel&255
  else:c[at]=(BASE+target)&255;c[at+1]=(BASE+target)>>8
 assert len(c)<0x3ffc
 return c
with open(sys.argv[1],'w') as f:
 for t in (1,2,3):
  b=record(t);f.write('static const uint8_t gen_record_%d[]={%s};\n'%(t,','.join(map(str,b))))
  for variant in (0,3,4):
   c=build(t,variant);rom=bytearray([0xea])*655360;rom[:len(c)]=bytes(c);rom[0x3ffc:0x3ffe]=BASE.to_bytes(2,'little')
   f.write('static const uint8_t gen_code_%d_%d[]={%s};\n'%(t,variant,','.join(map(str,c))))
   f.write('static const uint8_t gen_hash_%d_%d[]={%s};\n'%(t,variant,','.join(map(str,hashlib.sha256(rom).digest()))))
