"""Fixed generated actual Smart u'nSP SPU speaker output and checkpoint.
No microphone/RF receiver, acoustic frame, stock media or game acceptance.
"""
import ctypes as C,hashlib,os,pathlib,struct,subprocess,sys,tarfile,tempfile
HERE=pathlib.Path(__file__).resolve().parent
ROOT=pathlib.Path(sys.argv[1]).resolve()
ARCHIVE=ROOT/'smart-local/smart-rtc-engine-source.tar.gz'
assert hashlib.sha256(ARCHIVE.read_bytes()).hexdigest()=='fbff4ebba34bc8f096e1812c2506f17e839f52eb5ad63eacc1179951e0c3eaa1'
SIZE=0x1000000
def source_tree(tmp):
    with tarfile.open(ARCHIVE,'r:gz') as archive:
        for m in archive.getmembers():
            if m.isfile() and (m.name.startswith('structural-0533/') or m.name.startswith('speed-trial-2057/engine-source/')):
                path=tmp/m.name;path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(archive.extractfile(m).read())
    core=tmp/'structural-0533';subprocess.run([sys.executable,'-B',str(HERE/'native-smart-speaker-program.py'),str(core/'d2-speaker-program.inc')],check=True)
    with (core/'web-engine.c').open('a') as f:f.write('\n'+(HERE/'native-smart-speaker-candidate.inc').read_text())
    return core/'web-engine.c',tmp/'speed-trial-2057/engine-source'
def open_guest(path,lane):
    g=C.CDLL(str(path),mode=C.RTLD_LOCAL);g._lane=lane
    for name,args,ret in [('open',[C.c_uint32],C.c_int),('run',[C.c_uint32],C.c_int),('keys',[C.c_uint32],C.c_int),('pending',[],C.c_uint32),('drain',[],C.c_uint32),('pcm',[],C.c_void_p),('cycles',[],C.c_uint64),('status',[],C.c_uint32),('pc',[],C.c_uint32),('terminal',[],C.c_uint32),('card_absent',[],C.c_uint32),('nor_revision',[],C.c_uint32),('nor_phase',[],C.c_uint32),('rtc',[],C.c_uint32),('rtc_slot',[],C.c_void_p),('nor',[],C.c_void_p),('restore',[C.c_uint32],C.c_int),('frame',[],C.c_void_p),('fresh_raw',[],C.c_uint32),('close',[],None)]:
        fn=getattr(g,'d2_speaker_'+name);fn.argtypes=args;fn.restype=ret
    assert g.d2_speaker_open(lane)==1
    return g
def drain(g):
    out=[]
    while n:=g.d2_speaker_drain():
        assert n<=4096;out+=struct.unpack('<'+'h'*n,C.string_at(g.d2_speaker_pcm(),2*n))
    assert g.d2_speaker_pending()==0
    return out
def run(g):
    assert g.d2_speaker_run(100)==1
    return drain(g)
def snap(g):
    n=g.d2_speaker_rtc();assert n and g.d2_speaker_card_absent() and g.d2_speaker_nor_phase()==0
    raw=C.string_at(g.d2_speaker_rtc_slot(),n);p=g.d2_speaker_frame()
    return raw,C.string_at(g.d2_speaker_nor(),SIZE),C.string_at(p,32768) if p else None,g.d2_speaker_cycles(),g._lane
def words(s):
    raw=s[0];assert struct.unpack_from('<I',raw,0)[0]==0x31544352 and struct.unpack_from('<I',raw,24)[0]==0x32545353
    return struct.unpack_from('<4H',raw,32+2*0x800)
def restore(g,s):
    assert g._lane==s[4];C.memmove(g.d2_speaker_rtc_slot(),s[0],len(s[0]));assert g.d2_speaker_restore(len(s[0]))==1
    assert snap(g)==s
def main():
    with tempfile.TemporaryDirectory() as d:
        tmp=pathlib.Path(d);src,inc=source_tree(tmp);lib=tmp/'speaker.so'
        subprocess.run([os.environ.get('CC','cc'),'-O3','-fPIC','-shared','-DSM_FAST','-DSM_NO_MAIN','-I'+str(inc),str(src),'-lm','-o',str(lib)],check=True)
        def fresh(name,lane):
            out=tmp/(name+'.so');out.write_bytes(lib.read_bytes());return open_guest(out,lane)
        outputs=[];states=[]
        for lane in (0,1):
            a=fresh('speaker-'+str(lane),lane)
            initial=run(a);base=snap(a);rev=a.d2_speaker_nor_revision()
            assert all(x==0 for x in initial) and words(base)==(0x7000,0,0,0) and a.d2_speaker_status()==0,(initial,words(base))
            assert a.d2_speaker_keys(16)==1 and a.d2_speaker_run(100)==1
            assert a.d2_speaker_pending()>0 and a.d2_speaker_rtc()==0
            first=drain(a)
            assert a.d2_speaker_status()==1,(first,a.d2_speaker_status())
            assert a.d2_speaker_keys(0)==1;second=run(a);mid=snap(a)
            assert words(mid)==(0x7000,1,0,0) and (any(first) or any(second))
            fresh_mid=fresh('mid-'+str(lane),lane);restore(fresh_mid,mid)
            samples=[];series=[]
            for _ in range(8):
                x,y=run(a),run(fresh_mid);assert x==y and any(x),(x,y)
                samples+=x;series.append(len(x))
            end_active=snap(a);assert snap(fresh_mid)==end_active
            assert min(samples)<0<max(samples)
            for g in (a,fresh_mid):assert g.d2_speaker_keys(16)==1
            stop_a,stop_b=run(a),run(fresh_mid);assert stop_a==stop_b
            for g in (a,fresh_mid):assert g.d2_speaker_keys(0)==1
            x,y=run(a),run(fresh_mid);assert x==y and all(z==0 for z in x) and a.d2_speaker_status()==0
            end=snap(a);assert snap(fresh_mid)==end and words(end)==(0x7000,1,0,0x7000)
            assert base[1]==mid[1]==end[1] and a.d2_speaker_nor_revision()==rev and a.d2_speaker_pc()==a.d2_speaker_terminal()
            rolled=fresh('rolled-'+str(lane),lane);restore(rolled,base)
            retained=fresh('retained-'+str(lane),lane);restore(retained,end)
            assert snap(retained)==end and snap(rolled)==base
            # Pending output canceled in a fresh generated guest; no silent checkpoint.
            cancel=fresh('cancel-'+str(lane),lane);run(cancel);cancel.d2_speaker_keys(16);cancel.d2_speaker_run(100)
            assert cancel.d2_speaker_pending() and cancel.d2_speaker_rtc()==0
            cancel.d2_speaker_close();reset=fresh('reset-'+str(lane),lane);restore(reset,base)
            outputs.append(samples);states.append((base,mid,end))
            print('SYNTHETIC TEST ONLY lane',lane,'native cycles baseline/mid/end',base[3],mid[3],end[3],'PCM samples',len(samples),'counts',series,'range',min(samples),max(samples),'SHA',hashlib.sha256(struct.pack('<'+'h'*len(samples),*samples)).hexdigest(),'CPU RAM',words(end),'PC',hex(a.d2_speaker_pc()),'LCD compared',base[2] is not None and end[2] is not None,flush=True)
        assert outputs[0]!=outputs[1]
        for lane in (0,1):
            for stage,wrong_state in enumerate(states[1-lane]):
                foreign=fresh('foreign-'+str(lane)+'-'+str(stage),lane);wrong=wrong_state[0]
                n=foreign.d2_speaker_fresh_raw();assert n
                exact_before=C.string_at(foreign.d2_speaker_rtc_slot(),n)
                C.memmove(foreign.d2_speaker_rtc_slot(),wrong,len(wrong));assert foreign.d2_speaker_restore(len(wrong))==0 and foreign.d2_speaker_cycles()==0 and foreign.d2_speaker_status()==0
                assert foreign.d2_speaker_fresh_raw()==n and C.string_at(foreign.d2_speaker_rtc_slot(),n)==exact_before
                restore(foreign,states[lane][stage])
        print('Cross-lane direct native RTC baseline/mid/terminal rejection 6/6 exact fresh native state unchanged; correct lane stage restores.',flush=True)
        print('Native original u\'nSP CPU SPU speaker generation and exact fresh continuation 2/2, host PCM queue gate and rollback 2/2, no microphone input or acoustic transfer/stock proof.',flush=True)
if __name__=='__main__':main()
