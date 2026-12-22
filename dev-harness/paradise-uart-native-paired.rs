// Local generated peripheral exchange only. Compiles the separate corresponding
// archives as separate Rust types; no guest, cables, networking, or real frames.
use crate::{my_lab::uart::UartController as MyLab, paradise::uart::UartController as Paradise};
const CLOCK: u32 = 96_000_000;
const DATA: u32 = 0;
const IRQ: u32 = 4;
const CTRL: u32 = 0x30;

#[test]
fn two_original_uart_types_exchange_generated_bytes_with_bounded_local_host() {
    let mut a=Paradise::new();
    let mut b=MyLab::new();
    let from_a: Vec<u8>=(0..37).map(|i|0xc0 ^ (i*3)).collect();
    let from_b: Vec<u8>=(0..29).map(|i|0x30 ^ (i*5)).collect();
    let (mut got_a,mut got_b)=(Vec::new(),Vec::new());
    a.write_reg(IRQ,1);b.write_reg(IRQ,1);
    let (mut ai,mut bi)=(0,0);
    // One full cycle window gates TX. The local host queues only what will
    // fit the peer FIFO; its next tick injects RX immediately (not baud-paced).
    while ai<from_a.len() || bi<from_b.len(){
        let an=(from_a.len()-ai).min(16);
        let bn=(from_b.len()-bi).min(16);
        for &v in &from_a[ai..ai+an]{a.write_reg(DATA,u32::from(v));}
        for &v in &from_b[bi..bi+bn]{b.write_reg(DATA,u32::from(v));}
        a.tick(2080,CLOCK);b.tick(2080,CLOCK);
        assert!(a.drain_hote().is_empty()&&b.drain_hote().is_empty());
        a.tick(40_000,CLOCK);b.tick(40_000,CLOCK);
        let egress_a=a.drain_hote();let egress_b=b.drain_hote();
        assert_eq!(egress_a.len(),an);assert_eq!(egress_b.len(),bn);
        a.inject_rx_bytes(&egress_b);b.inject_rx_bytes(&egress_a);
        assert!(!a.irq_pending&&!b.irq_pending);
        a.tick(0,CLOCK);b.tick(0,CLOCK);
        assert_eq!(a.rx_fifo.len(),bn);assert_eq!(b.rx_fifo.len(),an);
        assert_eq!(a.irq_pending,bn>0);assert_eq!(b.irq_pending,an>0);
        got_a.extend((0..bn).map(|_|a.read_reg(DATA) as u8));
        got_b.extend((0..an).map(|_|b.read_reg(DATA) as u8));
        ai+=an;bi+=bn;
    }
    assert_eq!(got_a,from_b);assert_eq!(got_b,from_a);
    assert_eq!((a.tx_perdus,b.tx_perdus,a.rx_jetes,b.rx_jetes),(0,0,0,0));
    a.write_reg(CTRL,0);b.write_reg(CTRL,0);
    a.vider_la_ligne();b.vider_la_ligne();
    a.reinitialiser();b.reinitialiser();
    a.tick(0,CLOCK);b.tick(0,CLOCK);
    assert_eq!((a.lsr()&1,b.lsr()&1),(0,0));
    assert!(!a.irq_pending&&!b.irq_pending);
}
