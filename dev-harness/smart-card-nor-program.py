"""Generated u'nSP finite card-read, native validation and internal NOR program.
No real card content, ownership/use counters or firmware."""
import sys
RAM=0x800
RECORD=[0x53,0x4d,0x44,0x31,0x10,0x00,0x7a,0x91,0x42,0xc5,0x36,0x68,0xaa,0x5c]
sum_value=sum(RECORD)
RECORD.extend((sum_value>>8,sum_value&255))
def build(mode):
 c=[]
 def imm(r,x):c.extend((0x9000|(r<<9)|(4<<6)|(1<<3)|r,x))
 def read(r,a):c.extend((0x9000|(r<<9)|(4<<6)|(2<<3)|r,a))
 def store(r,a):c.extend((0xd000|(r<<9)|(4<<6)|(2<<3)|r,a))
 def write(a,x):imm(1,x);store(1,a)
 def add(r,s):c.append((r<<9)|(4<<6)|s)
 def cmp(r,s):c.append(0x4000|(r<<9)|(4<<6)|s)
 def cmp_imm(r,x):c.extend((0x4000|(r<<9)|(4<<6)|(1<<3)|r,x))
 def branch(cond,target):
  rel=target-(len(c)+1);assert abs(rel)<=63
  c.append((cond<<12)|(7<<9)|((rel<0)<<6)|abs(rel))
 def terminal():branch(14,len(c))
 def fail_if_unequal(marker):
  pos=len(c);branch(5,pos+6);write(0x842,marker);terminal()
 def spi(b,retain=None):
  write(0x7942,b)
  wait=len(c);read(2,0x7943);branch(5,wait);read(3,0x7944)
  if retain is not None:store(3,retain)
 def cmd(b,addr=None,n=0):
  write(0x7871,0)
  for x in b:spi(x)
  for i in range(n):spi(0,addr+i)
  write(0x7871,0x1000)
 def home_wait(pressed):
  w=len(c);read(2,0x7868);c.append(0xb000|(2<<9)|(1<<6)|4);branch(4 if pressed else 5,w)
 def nor_write(start,count,clear=True):
  write(0x7b41,6);write(0x7b43,0x6000+start);write(0x7b44,0);write(0x7b41,2)
  for i in range(start,start+count):read(3,RAM+i);store(3,0x7b45)
  if clear:
   write(0x7b41,4)
   for i in range(start//2,(start+count)//2):read(3,0xc000+i);store(3,0x850+i)
 write(0x7871,0x1000);home_wait(True)
 if mode==3 or mode==5:
  write(0x7871,0);write(0x7942,0x03 if mode==3 else 0x06);terminal();return c
 # Read JEDEC and same record twice using 3-/4-byte address commands.
 cmd([0x9f],0x810,3)
 cmd([0x03,0,0x0f,0xf8],RAM,16)
 cmd([0x13,0,0,0x0f,0xf9 if mode==6 else 0xf8],0x820,16)
 # Actual additive sum of first 14 bytes, reconstruct transmitted high/low.
 imm(4,0)
 for i in range(14):read(3,RAM+i);add(4,3)
 read(5,RAM+14)
 for i in range(8):add(5,5)
 read(3,RAM+15);add(5,3);store(4,0x840);store(5,0x841);cmp(4,5);fail_if_unequal(0xe1)
 # Each native read must match the compiled fixed record independently.
 for at in (RAM,0x820):
  for i,b in enumerate(RECORD):read(3,at+i);cmp_imm(3,b);fail_if_unequal(0xe3)
 write(0x842,0xa1);home_wait(False);home_wait(True)
 # The host must eject the read-only generated card before this approval.
 nor_write(0,8,mode!=4)
 if mode==4:write(0x842,0xb2);terminal();return c
 write(0x842,0xb1);home_wait(False);home_wait(True)
 nor_write(8,8);write(0x842,0xa2);terminal()
 return c
with open(sys.argv[1],'w') as f:
 f.write('static const uint8_t smart_card_nor_record[]={'+','.join(map(str,RECORD))+'};\n')
 for mode in (0,3,4,5,6):
  code=build(mode);f.write('static const uint16_t smart_card_nor_code_%d[]={%s};\n'%(mode,','.join(hex(x) for x in code)))
