"""Fixed generated u'nSP Smart CPU program. No retail firmware or card bytes."""
import sys
START=0x9100; RAM=0x800
def build(cancel):
 c=[];at=RAM
 def imm(r,x):c.extend((0x9000|(r<<9)|(4<<6)|(1<<3)|r,x))
 def read(r,a):c.extend((0x9000|(r<<9)|(4<<6)|(2<<3)|r,a))
 def store(r,a):c.extend((0xd000|(r<<9)|(4<<6)|(2<<3)|r,a))
 def write(a,x):imm(1,x);store(1,a)
 def branch(cond,target):
  rel=target-(len(c)+1);assert abs(rel)<=63
  c.append((cond<<12)|(7<<9)|((rel<0)<<6)|abs(rel))
 def spi(b,retain=False):
  nonlocal at
  write(0x7942,b)
  wait=len(c);read(2,0x7943);branch(5,wait)
  read(3,0x7944)
  if retain:store(3,at);at+=1
 def cmd(b,n=0):
  write(0x7871,0)
  for v in b:spi(v)
  for _ in range(n):spi(0,True)
  write(0x7871,0x1000)
 def status():cmd([0x05],1)
 def pair():cmd([0x03,0,0x0f,0xff],2)
 write(0x7871,0x1000)
 idle=len(c);read(2,0x7868);c.append(0xb000|(2<<9)|(1<<6)|4);branch(4,idle)
 if cancel:
  write(0x7871,0);write(0x7942,0x03)
 else:
  status();pair()
  cmd([0x02,0,0x0f,0xff,0x3c,0xa5]);pair() # no WEL: native model ignores
  cmd([6]);status();cmd([0x02,0,0x0f,0xff,0x3c,0xa5]);status();pair()
  cmd([6]);cmd([0x12,0,0,0x0f,0xff,0xf0,0x0f]);cmd([0x13,0,0,0x0f,0xff],2)
  cmd([6]);cmd([0x20,0,0x0f,0xff]);status();pair();cmd([0x03,0,0,0],1)
 branch(14,len(c))
 return c
with open(sys.argv[1],'w') as f:
 for mode in (0,1):
  code=build(mode);f.write('static const uint16_t smart_mut_code_%d[]={%s};\n'%(mode,','.join(hex(x) for x in code)))
