"""Attach isolated modeled host UART without changing the archived g_pn layout."""
from pathlib import Path
import sys

source, model, base = map(Path, sys.argv[1:])
s = source.read_text()
start=s.index("static struct { uint8_t reg[0x40], q[16]")
end=s.index("#ifdef TC_IRLINK", start)
original=s[start:end].replace("pn_host_byte(", "pn_stock_host_byte(").replace("pn_tick(", "pn_stock_tick(")
chip=model.read_text()
needle="""  lab_pn_cancel();
  g_pn.fifo_n=0;
  g_pn.reg[LAB_COM_IRQ]|=LAB_TX_IRQ;"""
assert chip.count(needle)==1
chip=chip.replace(needle,"""  lab_peer_tx(g_pn.fifo,g_pn.fifo_n);
  lab_pn_cancel();
  g_pn.fifo_n=0;
  g_pn.reg[LAB_COM_IRQ]|=LAB_TX_IRQ;""")
wrapped = """
#define g_pn g_pn_lab
#define pn_host_byte pn_lab_host_byte
#define pn_tick pn_lab_tick
"""+chip+"""
#undef g_pn
#undef pn_host_byte
#undef pn_tick
static void pn_host_byte(Emu *e,uint8_t b){
 if(lab_peer.active)pn_lab_host_byte(e,b);else pn_stock_host_byte(e,b);
}
static void pn_tick(Emu *e){
 if(lab_peer.active)pn_lab_tick(e);else pn_stock_tick(e);
}
"""
source.write_text(s[:start]+original+base.read_text()+"\n"+wrapped+"\n"+s[end:])
