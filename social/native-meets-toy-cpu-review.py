"""Fixed generated actual ARM T18 toy UART pair. No stock/Station/BLE/RF."""
import ctypes as C,hashlib,os,pathlib,runpy,struct,subprocess,tempfile,tarfile
HERE=pathlib.Path(__file__).resolve().parent
h=runpy.run_path(str(HERE/'native-meets-mmio-review.py'))
ROOT,ARCHIVE,capture,same_quiet_native=[h[k] for k in ('ROOT','ARCHIVE','capture','same_quiet_native')]
PACKETS=(bytes((0xa5,0x3c,0x81,0x6e)),bytes((0x47,0xd2,0x95,0xb0)))
def generated():
    rom=bytearray(0x800000);code=[];literals=[];start=0x48
    def load(r,v):literals.append((len(code),r,v));code.append(0)
    def wr(a,v):load(0,a);load(1,v);code.append(0xe5801000)
    def branch(cond,target):
        delta=target-(len(code)+2);code.append((cond<<28)|0x0a000000|(delta&0xffffff))
    def patch(i,target):code[i]=(code[i]&0xff000000)|((target-i-2)&0xffffff)
    load(3,0xf8000100);load(5,0xc0000020)
    wait=len(code);code.extend((0xe5952000,0xe3120020));branch(0,wait)
    # Read lane from physical guest button B while A is pressed.
    code.extend((0xe3120040,0x1a000000));lane1=len(code)-1
    wr(0xc0060008,0x2000);wr(0xc006000c,0x40)
    for x in PACKETS[0]:wr(0xc0060000,x)
    code.append(0xea000000);end0=len(code)-1
    patch(lane1,len(code))
    wr(0xc0060008,0x2000);wr(0xc006000c,0x40)
    for x in PACKETS[1]:wr(0xc0060000,x)
    patch(end0,len(code))
    load(5,0xc0060010);load(6,0xc0060000)
    for i in range(4):
        poll=len(code);code.extend((0xe5952000,0xe3120010));branch(1,poll)
        code.extend((0xe5962000,0xe5832000|4*i))
    terminal=0x20000000+start+len(code)*4;code.append(0xeafffffe)
    for i,r,v in literals:
        off=(len(code)-i-2)*4;assert 0<=off<4096
        code[i]=0xe59f0000|(r<<12)|off;code.append(v)
    struct.pack_into('<'+'I'*len(code),rom,start,*code)
    return bytes(rom),terminal
ROM,TERMINAL=generated()
def source_tree(tmp):
    with tarfile.open(ARCHIVE,'r:gz') as archive:
        for m in archive.getmembers():
            if m.isfile() and (m.name.startswith('runtime-src/third_party/t18/') or m.name=='runtime-src/native/web_t18.c'):
                p=tmp/m.name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(archive.extractfile(m).read())
    src=tmp/'runtime-src';core=src/'third_party/t18';web=src/'native/web_t18.c'
    with (core/'t18soc.c').open('a') as f:
        f.write('\n'+(HERE/'native-meets-checkpoint-soc.inc').read_text()+'\n'+(HERE/'native-meets-toy-cpu-soc.inc').read_text())
    with web.open('a') as f:
        f.write('\n#define D2_T18_TOY_FIXED_PREFIX { '+','.join(hex(x) for x in ROM.rstrip(b'\0'))+' }\n')
        f.write('#define D2_T18_TOY_TERMINAL_PC '+hex(TERMINAL)+'u\n')
        f.write('extern int tg18_d2_checkpoint_native_header(tg18_t *, const uint8_t *, unsigned);\n')
        f.write((HERE/'native-meets-toy-cpu-web.inc').read_text())
    return [str(core/'t18cpu.c'),str(core/'t18soc.c'),str(web)]
def open_guest(path,lane):
    g=C.CDLL(str(path),mode=C.RTLD_LOCAL)
    for name,args,ret in [('open',[C.c_void_p,C.c_uint32,C.c_uint32],C.c_int),('start',[],C.c_int),('tick',[C.c_uint32],C.c_int),('cycles',[],C.c_uint64),('tx_deadline',[],C.c_uint64),('byte_cycles',[],C.c_uint64),('rx_cycle',[C.c_uint32],C.c_uint64),('txn',[],C.c_uint32),('waiting',[],C.c_uint32),('consumed',[],C.c_uint32),('native_rx_count',[],C.c_uint32),('take',[C.c_void_p,C.c_uint32],C.c_int),('offer',[C.c_void_p,C.c_uint32],C.c_int),('checkpoint_size',[],C.c_uint32),('capture',[C.c_void_p,C.c_uint32],C.c_int),('restore',[C.c_void_p,C.c_uint32],C.c_int)]:
        fn=getattr(g,'pp_d2_toy_'+name);fn.argtypes=args;fn.restype=ret
    g.pp_web_on_save_size.restype=C.c_uint32
    for name in ('save','frame'):
        fn=getattr(g,'pp_web_on_'+name);fn.argtypes=[C.c_void_p];fn.restype=None
    assert g.pp_d2_toy_open(C.create_string_buffer(ROM),len(ROM),lane)==1;g._toy_lane=lane;return g
def checkpoint(g):
    n=g.pp_d2_toy_checkpoint_size();assert n>0
    out=C.create_string_buffer(n);assert g.pp_d2_toy_capture(out,n)==1
    return out.raw,hashlib.sha256(out.raw).digest(),g._toy_lane
def restore(g,token):
    raw,digest,lane=token;assert lane==g._toy_lane and hashlib.sha256(raw).digest()==digest
    assert g.pp_d2_toy_restore(C.create_string_buffer(raw),len(raw))==1
def take(g):
    out=C.create_string_buffer(4)
    return out.raw if g.pp_d2_toy_take(out,4) else None
def offer(g,v):return g.pp_d2_toy_offer(C.create_string_buffer(v),len(v))
def words(g):
    raw=capture(g)[0];return struct.unpack_from('<4I',raw,len(raw)-0x800000-0x20000+0x100)
def exchange(a,b,partial=False):
    frozen_b=b.pp_d2_toy_cycles()
    assert a.pp_d2_toy_start()==1 and b.pp_d2_toy_cycles()==frozen_b
    frozen_a=a.pp_d2_toy_cycles()
    assert b.pp_d2_toy_start()==1 and a.pp_d2_toy_cycles()==frozen_a
    for g in (a,b):assert g.pp_d2_toy_txn()==4 and take(g) is None and g.pp_d2_toy_checkpoint_size()==0
    assert abs(a.pp_d2_toy_cycles()-b.pp_d2_toy_cycles())<=32
    ready=[None,None]
    for i in range(20):
        for lane,g in enumerate((a,b)):
            if ready[lane] is not None:
                assert g.pp_d2_toy_cycles()==ready[lane]
                continue
            if g.pp_d2_toy_cycles()<g.pp_d2_toy_tx_deadline():assert g.pp_d2_toy_tick(20)==1
            if g.pp_d2_toy_cycles()>=g.pp_d2_toy_tx_deadline():ready[lane]=g.pp_d2_toy_cycles()
        if all(x is not None for x in ready):break
    else:raise AssertionError('TX deadline')
    # Both native TX-complete barriers explicitly reached; neither CPU
    # advances during host batch handoff. Then only native scheduler can RX.
    assert take(a)==PACKETS[0] and take(b)==PACKETS[1] and take(a) is None
    assert [g.pp_d2_toy_cycles() for g in (a,b)]==ready
    assert offer(a,PACKETS[0])==0 and offer(b,PACKETS[1][:-1])==0
    assert offer(a,PACKETS[1])==offer(b,PACKETS[0])==1 and [g.pp_d2_toy_cycles() for g in (a,b)]==ready
    assert offer(a,PACKETS[1])==offer(b,PACKETS[0])==0
    for g in (a,b):assert g.pp_d2_toy_waiting()==4 and g.pp_d2_toy_checkpoint_size()==0 and g.pp_d2_toy_tick(1)==1
    assert all(0<g.pp_d2_toy_consumed()<4 and g.pp_d2_toy_checkpoint_size()==0 for g in (a,b))
    if partial:return
    for i in range(30):
        for g in (a,b):assert g.pp_d2_toy_tick(20)==1
        if all(g.pp_d2_toy_checkpoint_size()>0 and words(g)==tuple(PACKETS[1-lane]) for lane,g in enumerate((a,b))):break
    else:raise AssertionError('native RX')
    observations=[]
    for lane,g in enumerate((a,b)):
        ticks=[g.pp_d2_toy_rx_cycle(i) for i in range(4)];pace=g.pp_d2_toy_byte_cycles()
        assert all(b-a>=pace for a,b in zip(ticks,ticks[1:])),(ticks,pace)
        assert g.pp_d2_toy_native_rx_count()==g.pp_d2_toy_waiting()==0 and g.pp_d2_toy_consumed()==4
        assert struct.unpack_from('<I',capture(g)[0],12+15*4)[0]==TERMINAL
        observations.append((ready[lane],g.pp_d2_toy_tx_deadline(),ticks,pace,g.pp_d2_toy_cycles()))
    return observations
def main():
    with tempfile.TemporaryDirectory() as d:
        tmp=pathlib.Path(d);src=source_tree(tmp);lib=tmp/'toy.so'
        subprocess.run([os.environ.get('CC','cc'),'-DT18_HOLE_IX','-DT18_LINK','-O2','-fPIC','-shared','-Wl,--no-undefined',*src,'-o',str(lib)],check=True)
        def fresh(name,lane):
            out=tmp/(name+'.so');out.write_bytes(lib.read_bytes());return open_guest(out,lane)
        a,b=fresh('a',0),fresh('b',1)
        for g in (a,b):assert g.pp_d2_toy_tick(50)==1
        bases=[checkpoint(g) for g in (a,b)];base_states=[capture(g) for g in (a,b)]
        observations=exchange(a,b);terminal=[checkpoint(g) for g in (a,b)];terminal_states=[capture(g) for g in (a,b)]
        for lane in (0,1):
            rolled=fresh('rollback'+str(lane),lane)
            try:restore(rolled,bases[1-lane])
            except AssertionError:pass
            else:raise AssertionError('foreign lane token')
            restore(rolled,bases[lane]);same_quiet_native(capture(rolled),base_states[lane])
            retained=fresh('retained'+str(lane),lane);restore(retained,terminal[lane]);same_quiet_native(capture(retained),terminal_states[lane])
            wrong=fresh('raw-wrong'+str(lane),lane);raw=terminal[1-lane][0];before=capture(wrong)
            assert wrong.pp_d2_toy_restore(C.create_string_buffer(raw),len(raw))==0 and capture(wrong)==before
        c,d=fresh('cancel-a',0),fresh('cancel-b',1)
        for g in (c,d):assert g.pp_d2_toy_tick(50)==1
        exchange(c,d,partial=True)
        for lane in (0,1):
            g=fresh('cancel-reset'+str(lane),lane);restore(g,bases[lane]);same_quiet_native(capture(g),base_states[lane])
        assert [checkpoint(g) for g in (a,b)]==terminal
        print('SYNTHETIC TEST ONLY: actual ARM native T18_LINK toy UART distinct four-byte native peer packets',observations,'exact quiet CPU/SRAM/flash/LCD baseline and terminal canonical, pending cancel refused and fresh rollback. No Station/RF/stock.',flush=True)
if __name__=='__main__':main()
