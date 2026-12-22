"""Fixed generated u'nSP Smart speaker programs; no acoustic code or stock."""
import sys
START=0x9100
def build(lane):
    c=[]
    def imm(r,x):c.extend((0x9000|(r<<9)|(4<<6)|(1<<3)|r,x))
    def read(r,a):c.extend((0x9000|(r<<9)|(4<<6)|(2<<3)|r,a))
    def store(r,a):c.extend((0xd000|(r<<9)|(4<<6)|(2<<3)|r,a))
    def write(a,x):imm(1,x);store(1,a)
    def branch(cond,target):
        rel=target-(len(c)+1);assert abs(rel)<=63
        c.append((cond<<12)|(7<<9)|((rel<0)<<6)|abs(rel))
    def wait(pressed):
        p=len(c);read(2,0x7868);c.append(0xb000|(2<<9)|(1<<6)|4);branch(4 if pressed else 5,p)
    # Different simple generated sample loops. Native SPU reads these words;
    # not a measured retail acoustic frame and not a microphone waveform.
    samples=([0x8000]*4+[0xb000]*4+[0x8000]*4+[0x5000]*4 if lane==0 else
             [0x8000]*6+[0xc000]*6+[0x8000]*6+[0x4000]*6)
    for i,v in enumerate(samples+[0xffff]):write(0x900+i,v)
    write(0x7871,0x1000) # card deselected
    write(0x7b81,0x7f);write(0x7b8d,0x0200) # main volume/interpolation disabled
    write(0x7c00,0x0900);write(0x7c01,0x6000);write(0x7c02,0x0900) # looped 16-bit mode
    write(0x7c03,0x407f);write(0x7c05,0x007f);write(0x7c09,0x8000);write(0x7c0b,0x8000)
    write(0x7e00,2);write(0x7e04,0) # fixed phase rate 0x10000
    read(2,0x79a2);store(2,0x800) # original fixed placeholder, not mic
    wait(True)
    write(0x7b80,1);read(2,0x7b8f);store(2,0x801)
    wait(False);wait(True)
    write(0x7b80,0);read(2,0x7b8f);store(2,0x802)
    read(2,0x79a2);store(2,0x803)
    wait(False)
    terminal=START+len(c);branch(14,len(c))
    return c,terminal
with open(sys.argv[1],'w') as f:
    for lane in (0,1):
        code,pc=build(lane)
        f.write('static const uint16_t d2_speaker_code_%d[]={%s};\n'%(lane,','.join(hex(x) for x in code)))
        f.write('#define D2_SPEAKER_TERMINAL_%d %s\n'%(lane,hex(pc)))
