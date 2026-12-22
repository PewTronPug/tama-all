"""Fixed generated Friends PB3 carrier output; never loads stock firmware."""
import pathlib,sys,hashlib
# Native 6502 instruction clocks as in original t7_cpu.c; 4 MHz.
C=[]; labels={}; fix=[]; BASE=0xc000
def emit(*b): C.extend(b)
def label(n): labels[n]=len(C)
def jsr(n): emit(0x20,0,0);fix.append((len(C)-2,n,False))
def jump(n): emit(0x4c,0,0);fix.append((len(C)-2,n,False))
def bne(n): emit(0xd0,0);fix.append((len(C)-1,n,True))
def setpb(v):emit(0xa9,v,0x8d,0x16,0x30)
def nops(n):emit(*([0xea]*n))
# GPIO direction bits 0–4; PB0–2 low (EEPROM off), PB4 high (SPI idle).
emit(0x78);setpb(0x10);emit(0xa9,0x1f,0x8d,0x15,0x30)
first=[240,1,15,1,1,15,11,0,6,128,2,8,1,8,26,26,26,26,45]
second=[240,7,5,1,7,15,8,6,49]
for lane,packet in enumerate((first,second)):
 if lane: jsr('gap')
 for byte in packet:
  jsr('burst540')
  for bit in range(7,-1,-1):
   jsr('gap650' if byte&(1<<bit) else 'gap270');jsr('burst150')
  jsr('gap210')
# Last marker (no host injection). Native RAM terminal then idle.
emit(0xa9,0xa1,0x85,0x82);label('terminal');jump('terminal')
# Square carrier at 4MHz at 16 cycles per high/low half-period (125 kHz).
# Each burst starts high, finishes low. 67 cycles = 536us; 19 = 152us.
for name,n in [('burst540',67),('burst150',19)]:
 label(name);emit(0xa2,n);label(name+'loop');setpb(0x18);nops(5);setpb(0x10);emit(0xca);nops(3);bne(name+'loop');emit(0x60)
# 6502 delay loop count * 4 + 2 cycles. Compensate call + return, last
# carrier low half, next routine entry and GPIO write. Durations
# deliberately validated from executed native instruction trace.
for name,us in [('gap270',270),('gap650',650),('gap210',210)]:
 label(name)
 count=(us*4-40)//4
 while count:
  block=min(count,255);emit(0xa2,block);ln=name+str(count);label(ln);emit(0xca);bne(ln);count-=block
 emit(0x60)
label('gap')
# Nominal 100ms scripted reference gap. 100 repetitions of 4000 clocks.
emit(0xa0,100);label('gapouter')
for k in range(4):
 emit(0xa2,249);label('gapinner'+str(k));emit(0xca);bne('gapinner'+str(k))
emit(0x88);bne('gapouter');emit(0x60)
for at,name,relative in fix:
 dst=labels[name]
 if relative:
  delta=dst-at-1;assert -128<=delta<=127;C[at]=delta&255
 else:
  addr=BASE+dst;C[at]=addr&255;C[at+1]=addr>>8
assert len(C)<0x3ffc
rom=bytearray(786432);rom[0x4000:]=bytes([0xea])*(len(rom)-0x4000);rom[0x4000:0x4000+len(C)]=bytes(C);rom[0x7ffc:0x7ffe]=bytes([0,0xc0])
pathlib.Path(sys.argv[1]).write_text('static const unsigned char pb3_program[]={'+','.join(hex(b) for b in C)+'};\nstatic const unsigned char pb3_identity[]={'+','.join(hex(b) for b in hashlib.sha256(rom).digest())+'};\n#define PB3_TERMINAL '+hex(BASE+labels['terminal'])+'u\n')
