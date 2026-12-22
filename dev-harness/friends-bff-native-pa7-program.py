"""Fixed generated 6502 receive reference, not stock BFF firmware."""
import pathlib,sys,hashlib
code=[];labels={};patch=[];BASE=0xc000
emit=lambda *v:code.extend(v)
def label(name):labels[name]=len(code)
def branch(op,dst):emit(op,0);patch.append(('rel',len(code)-1,dst))
def jump(dst):emit(0x4c,0,0);patch.append(('abs',len(code)-2,dst))
def read_pa7():emit(0xad,0x12,0x30,0x29,0x80)
emit(0x78,0xa9,0,0x8d,0x11,0x30,0xa0,0) # SEI; input direction; LDY0
label('byte');emit(0xa9,0,0x85,0x80,0xa9,8,0x85,0x81)
label('start_low');read_pa7();branch(0xd0,'start_low')
label('start_high');read_pa7();branch(0xf0,'start_high')
label('bit');emit(0xa2,0)
label('measure');emit(0xe8,0xea,0xea);read_pa7();branch(0xd0,'measure')
emit(0xe0,115,0x26,0x80) # CPX #115; ROL record byte
label('pulse_end');read_pa7();branch(0xf0,'pulse_end');emit(0xc6,0x81);branch(0xd0,'bit')
emit(0xa5,0x80,0x99,0x90,0x00,0xc8,0xc0,28);branch(0xd0,'byte')
# Both reference headers and the modulo-256 additive checksums excluding F0.
emit(0xa5,0x90,0xc9,0xf0);branch(0xd0,'rejected');emit(0xa5,0xa3,0xc9,0xf0);branch(0xd0,'rejected')
emit(0xa9,0,0xa2,1);label('sum1');emit(0x18,0x75,0x90,0xe8,0xe0,18);branch(0xd0,'sum1');emit(0xc5,0xa2);branch(0xd0,'rejected')
emit(0xa9,0,0xa2,20);label('sum2');emit(0x18,0x75,0x90,0xe8,0xe0,27);branch(0xd0,'sum2');emit(0xc5,0xab);branch(0xd0,'rejected')
emit(0xa9,0xa1);branch(0xd0,'finish');label('rejected');emit(0xa9,0xe1)
label('finish');emit(0x85,0x82);label('terminal');jump('terminal')
for typ,at,dst in patch:
 pos=labels[dst]
 if typ=='rel':
  delta=pos-at-1;assert -128<=delta<=127;code[at]=delta&255
 else:
  addr=BASE+pos;code[at]=addr&255;code[at+1]=addr>>8
rom=bytearray(786432);rom[0x4000:]=bytes([0xea])*(len(rom)-0x4000);rom[0x4000:0x4000+len(code)]=bytes(code);rom[0x7ffc:0x7ffe]=bytes([0,0xc0]);sha=hashlib.sha256(rom).digest()
pathlib.Path(sys.argv[1]).write_text('static const unsigned char bff_program[] = {'+','.join(hex(v) for v in code)+'};\nstatic const unsigned char bff_identity[] = {'+','.join(hex(v) for v in sha)+'};\n#define BFF_TERMINAL '+hex(BASE+labels['terminal'])+'u\n#define BFF_WAIT_START '+hex(BASE+labels['start_low'])+'u\n#define BFF_WAIT_END '+hex(BASE+labels['start_high'])+'u\n')
