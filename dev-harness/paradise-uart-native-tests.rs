// Synthetic tests against each unmodified source archive's UartController.
// No firmware, game sessions, transport, or protocol inference.
use super::uart::{UartController, UART_FIFO_DEPTH};
const HZ: u32 = 96_000_000;
const DATA: u32 = 0x00;
const IER: u32 = 0x04;
const FCR: u32 = 0x08;
const CTRL: u32 = 0x30;

#[test]
fn tx_exact_cycle_and_backpressure_boundary() {
    let mut u = UartController::new();
    assert_eq!(u.baud_rate(HZ), 461_538);
    u.write_reg(IER, 0x02);
    assert!(u.irq_pending);
    for i in 0..UART_FIFO_DEPTH { u.write_reg(DATA, 0x80 + i as u32); }
    assert!(!u.irq_pending);
    assert_ne!(u.lsr() & (1 << 10), 0);
    u.write_reg(DATA, 0xee);
    assert_eq!(u.tx_perdus, 1);
    u.tick(2080, HZ);
    assert_eq!(u.drain_hote(), []);
    u.tick(1, HZ);
    assert_eq!(u.drain_hote(), [0x80]);
    assert!(u.irq_pending);
    assert_eq!(u.iir() & 0xf, 2);
    u.tick(40_000, HZ);
    assert_eq!(u.drain_hote(), (0x81..=0x8f).collect::<Vec<_>>());
    assert_ne!(u.lsr() & (1 << 6), 0);
}

#[test]
fn rx_enable_fifo_trigger_and_host_order() {
    let mut u = UartController::new();
    u.write_reg(IER, 1);
    u.write_reg(FCR, 0x41); // IRQ threshold 4.
    u.write_reg(CTRL, 0x81); // TX on, RX off.
    u.inject_rx_bytes(&[0x33, 0x10, 0x5a, 0xd1]);
    u.tick(20_000, HZ);
    assert_eq!(u.rx_fifo.len(), 0);
    assert_eq!(u.rx_in.len(), 4);
    u.write_reg(CTRL, 0xc1);
    assert!(!u.irq_pending);
    u.tick(0, HZ); // Archive intentionally host-paces RX rather than a baud delay.
    assert_eq!(u.iir() & 0xf, 4);
    assert!(u.irq_pending);
    assert_eq!(u.read_reg(DATA), 0x33);
    assert!(!u.irq_pending);
    for expected in [0x10, 0x5a, 0xd1] { assert_eq!(u.read_reg(DATA), expected); }
    assert_eq!(u.lsr() & 1, 0);
}

#[test]
fn guest_fifo_reset_preserves_line_and_explicit_detach_drains() {
    let mut u = UartController::new();
    u.write_reg(IER, 1);
    u.inject_rx_bytes(&(0x20..=0x32).collect::<Vec<_>>());
    u.write_reg(DATA, 0xe4);
    u.tick(2081, HZ);
    assert!(u.irq_pending);
    assert_eq!(u.rx_fifo.len(), UART_FIFO_DEPTH);
    u.write_reg(DATA, 0xe5);
    u.write_reg(FCR, 7);
    assert!(!u.irq_pending);
    assert_eq!(u.rx_jetes, UART_FIFO_DEPTH as u64);
    assert!(u.rx_fifo.is_empty() && u.tx_fifo.is_empty());
    assert_eq!(u.rx_in.len(), 3);
    assert_eq!(u.tx_out.len(), 1);
    u.tick(0, HZ);
    assert_eq!(u.read_reg(DATA), 0x30);
    u.write_reg(DATA, 0xe6);
    u.inject_rx_bytes(&[0x2e]);
    u.reinitialiser();
    assert!(u.rx_fifo.is_empty() && u.tx_fifo.is_empty());
    assert_eq!(u.tx_out.len(), 1);
    assert_eq!(u.rx_in.front(), Some(&0x2e));
    u.tick(0, HZ);
    assert_eq!(u.read_reg(DATA), 0x2e);
    u.remettre_sortie(&[0x61, 0x62]);
    assert_eq!(u.drain_hote(), [0x61, 0x62, 0xe4]);
    u.inject_rx_bytes(&[0x6d, 0x71]);
    u.tick(0, HZ);
    u.inject_rx_bytes(&[0x77]);
    u.vider_la_ligne();
    u.tick(0, HZ);
    assert!(u.rx_in.is_empty() && u.rx_fifo.is_empty() && u.drain_hote().is_empty());
}
