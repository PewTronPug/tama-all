"""Extract only the exact local Link definitions from the pinned source."""
from pathlib import Path
import sys
source=Path(sys.argv[1]).read_text()
def block(text,start):
 i=text.index(start);a=text.index('{',i);depth=1;j=a+1
 while depth:
  if text[j]=='{':depth+=1
  elif text[j]=='}':depth-=1
  j+=1
 return text[i:j]
signatures=['static void push_to(','static int pop_from(','static int npeers_clamped(','void link_set_tx_byte_us(','void link_tx(','int link_rx_at(','int link_rx_pending_at(','int link_rx(','int link_rx_pending(']
out=[]
for name in signatures:
 b=block(source,name)
 if name in ['void link_tx(','int link_rx_at(','int link_rx_pending_at(']:
  branch=block(b,'    if (l->net) {');b=b.replace(branch,'    if (l->net) __builtin_trap();',1)
 out.append(b)
Path(sys.argv[2]).write_text('\n\n'.join(out).replace('clock_us(l)','id_probe_now_us()')+'\n')
