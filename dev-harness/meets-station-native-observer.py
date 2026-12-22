#!/usr/bin/env python3
"""Build an isolated, receive-observation-only Meets/On diagnostic from pinned shipped source."""
import argparse, hashlib, os, pathlib, subprocess, tarfile, tempfile

PIN = "c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b"
C = r'''
/* Out-of-band diagnostic state: not part of the guest or its serialization. */
#define ST_CAP 8192u
struct st_event { uint64_t cycle; uint32_t address, write, width; };
static struct st_event st_events[ST_CAP];
static uint32_t st_used, st_overflow, st_active;
void pp_station_trace_begin(void) { st_used=0; st_overflow=0; st_active=1; }
uint32_t pp_station_trace_end(void) { st_active=0; return st_overflow ? UINT32_MAX : st_used; }
int pp_station_trace_get(uint32_t i, struct st_event *out) {
    if (st_active || st_overflow || i>=st_used || !out) return 0;
    *out=st_events[i]; return 1;
}
static void st_trace(tg18_t *t, uint32_t address, uint32_t write, uint32_t width) {
    if(!st_active || st_overflow) return;
    if(st_used==ST_CAP) { st_overflow=1; return; }
    st_events[st_used++]=(struct st_event){t->cpu.cycles,address,write,width};
}
'''
QA = r'''
void pp_station_trace_generated(unsigned n) {
    static tg18_t t;
    for(unsigned i=0; i<n; ++i) {
        t.cpu.cycles=42u+i;
        (void)io_rd(&t,0xD0000064u,4);
        io_wr(&t,0xC0090010u,0,4);
    }
}
'''
def replace_once(s, old, new):
    if s.count(old) != 1:
        raise ValueError("native source anchor mismatch")
    return s.replace(old, new)

def build(output, qa=False):
    archive = pathlib.Path(__file__).resolve().parents[1]/"pkg/pocketpet-v53-corresponding-source.tar.gz"
    if hashlib.sha256(archive.read_bytes()).hexdigest() != PIN:
        raise ValueError("Unexpected T18 archive")
    with tempfile.TemporaryDirectory(prefix="station-observer-") as t:
        here=pathlib.Path(t)
        with tarfile.open(archive, "r:gz") as f:
            for m in f.getmembers():
                if m.isfile() and (m.name.startswith("runtime-src/third_party/t18/") or m.name=="runtime-src/native/web_t18.c"):
                    p=here/m.name
                    p.parent.mkdir(parents=True,exist_ok=True)
                    p.write_bytes(f.extractfile(m).read())
        core=here/"runtime-src/third_party/t18"
        soc=core/"t18soc.c"
        s=soc.read_text()
        s=replace_once(s,"static uint32_t io_rd(void *ctx, uint32_t a, int size) {",C+"\nstatic uint32_t io_rd(void *ctx, uint32_t a, int size) {")
        s=replace_once(s,"    IOTR('r', a, R(a & ~3u));","    st_trace(t,a,0,size);\n    IOTR('r', a, R(a & ~3u));")
        s=replace_once(s,"    uint32_t *p = reg(t, a & ~3u);","    st_trace(t,a,1,size);\n    uint32_t *p = reg(t, a & ~3u);")
        soc.write_text(s+(QA if qa else ""))
        subprocess.run([os.environ.get("CC","cc"),"-DT18_HOLE_IX","-O2","-fPIC","-shared","-Wl,--no-undefined",
                        str(core/"t18cpu.c"),str(soc),str(here/"runtime-src/native/web_t18.c"),"-o",str(output)],check=True)

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("output",type=pathlib.Path)
    p.add_argument("--test-hooks",action="store_true")
    args=p.parse_args()
    if args.output.exists():
        p.error("Refusing to overwrite output")
    build(args.output.resolve(),args.test_hooks)
