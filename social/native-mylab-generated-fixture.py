"""Fixed synthetic My Lab Sonix image, native LCD and APPDATA DMA witness.

Synthetic key 0 and AES field zero are fixture-only; never reads, derives,
or publishes an original device key or any retail firmware.
"""
import struct,sys,pathlib,hashlib
from cryptography.hazmat.primitives.ciphers import Cipher,algorithms,modes
SIZE=0x1000000
PRAM_START=0x80
USER_FLASH=0x1000
PAGE_SOURCE=0x210000
APPDATA=0xdfb000
SRAM=0x18004000
def crc16(b):
    n=0
    for x in b:
        n^=x
        for _ in range(8):n=(n>>1)^(0xa001 if n&1 else 0)
    return n
def appdata_page():
    p=bytearray(4096);struct.pack_into('<I',p,4,7);p[0x80]=0x42
    p[0x90:0x98]=b'GEN-LAB!'
    n=crc16(p[4:]);struct.pack_into('<HH',p,0,n,n^0xffff)
    return bytes(p)
def program():
    code=[];lits=[];branches=[]
    def emit(*ops):code.extend(ops)
    def lit(r,x):lits.append((len(code),r,x));emit(0)
    def branch(op):i=len(code);emit(0);return i,op
    def target(b):branches.append((*b,len(code)))
    def flashcopy(address,read):
        lit(0,0x40022100);lit(1,SRAM);emit(0x6001);lit(1,4096);emit(0x6041)
        lit(1,address);emit(0x60c1,0x2103 if read else 0x2101,0x6081)
    def pixels(a,b):
        lit(0,0x40018000);lit(1,0x4000e01c)
        def gpio(v):emit(0x2200|v,0x6002)
        def byte(v):emit(0x2200|v,0x600a)
        def command(c,data):
            gpio(0);byte(c);gpio(0x20)
            for x in data:byte(x)
        command(0x2a,[0,0,0,1]);command(0x2b,[0,159,0,159])
        command(0x2c,[a>>8,a&255,b>>8,b&255])
    # Read actual native APPDATA before deciding what to paint. Baseline
    # flash page contains zeros; restored exact generated valid page has 0x42.
    flashcopy(APPDATA,True);lit(2,SRAM+0x80);emit(0x6813,0x2b42) # LDR r3,[r2]; CMP #0x42
    restored=branch(0xd000)
    flashcopy(PAGE_SOURCE,True);flashcopy(APPDATA,False)
    pixels(0xf800,0x07e0);end=branch(0xe000)
    target(restored);pixels(0x001f,0xf800)
    target(end);terminal=PRAM_START+len(code)*2;emit(0xe7fe)
    if len(code)%2:emit(0x46c0)
    plain=bytearray(4096)
    struct.pack_into('<4I',plain,0,0x20005000,PRAM_START|1,PRAM_START|1,PRAM_START|1)
    literal_base=PRAM_START+len(code)*2;unique={}
    for at,r,value in lits:
        if value not in unique:
            pos=literal_base+len(unique)*4;unique[value]=pos;struct.pack_into('<I',plain,pos,value)
        pos=unique[value];idx=(pos-((PRAM_START+2*at+4)&~3))//4
        assert 0<=idx<256 and pos-((PRAM_START+2*at+4)&~3)==4*idx
        code[at]=0x4800|(r<<8)|idx
    for at,op,to in branches:
        rel=to-(at+2);assert -128<=rel<=127
        code[at]=op|(rel&(0x7ff if op==0xe000 else 255))
    struct.pack_into('<'+'H'*len(code),plain,PRAM_START,*code)
    return bytes(plain),terminal
def generated_rom():
    rom=bytearray(SIZE)
    rom[:8]=b'SONIXDEV';struct.pack_into('<I',rom,8,1) # encrypted synthetic table
    struct.pack_into('<II',rom,0x10,0x10001000,4096)
    struct.pack_into('<I',rom,0x1f8,0x5a5a0033)
    rom[0x100000:0x10000f]=b'SN_FWIN\0v1.0.00';rom[0x186a40:0x186a48]=b'SONIXDEV'
    m=b'PSID_YD03_MYLAB_CHARA';rom[0x18b7b3:0x18b7b3+len(m)]=m
    page=appdata_page();rom[PAGE_SOURCE:PAGE_SOURCE+4096]=page
    plain,terminal=program()
    # Inverse of the reviewed synthetic Sonix V3 reverse CBC block order.
    # The table AES field is all zero and the fixture device key is exactly 0.
    iv=Cipher(algorithms.AES(bytes(16)),modes.ECB()).encryptor().update(bytes(16))
    enc=Cipher(algorithms.AES(bytes(32)),modes.CBC(iv)).encryptor()
    reversed_plain=b''.join(plain[i:i+16][::-1] for i in range(0,len(plain),16))
    cipher=enc.update(reversed_plain)+enc.finalize()
    rom[USER_FLASH:USER_FLASH+len(cipher)]=b''.join(cipher[i:i+16][::-1] for i in range(0,len(cipher),16))
    return bytes(rom),page,terminal
if __name__=='__main__':
    rom,page,terminal=generated_rom()
    pathlib.Path(sys.argv[1]).write_bytes(rom)
    print('Fixed generated SHA',hashlib.sha256(rom).hexdigest(),'terminal',hex(terminal),'APPDATA CRC',hex(crc16(page[4:])))
