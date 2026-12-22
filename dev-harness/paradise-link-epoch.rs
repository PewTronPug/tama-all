// Disposable generated host for two separate exact archived UART types.
// No game, firmware, save, key, protocol recognition, or stock transport.
use std::cell::RefCell;
use crate::{my_lab::uart::UartController as MyLab, paradise::uart::UartController as Paradise};

const CLOCK:u32=96_000_000;
const DATA:u32=0;
const IER:u32=4;
trait Port {
 fn begin(&mut self);
 fn end(&mut self);
 fn write(&mut self, byte:u8)->bool;
 fn read(&mut self)->i32;
 fn offer(&mut self, byte:u8)->bool;
 fn take(&mut self)->i32;
 fn tick_cycles(&mut self, n:u32);
 fn pending(&self)->bool;
 fn status(&self)->u32;
 #[cfg(link_telemetry)] fn host_stat(&self,which:u32)->u32;
 fn discard_case(&mut self,which:u32)->bool;
 fn host_stat64(&self,which:u32)->u64;
}
macro_rules! port {
 ($device:ty,$capacity:expr)=>{
  impl Port for $device {
   fn begin(&mut self){self.vider_la_ligne();self.reinitialiser();self.write_reg(IER,1);#[cfg(link_telemetry)] {self.link_rx_consumed=0;}}
   fn end(&mut self){self.vider_la_ligne();self.reinitialiser();self.write_reg(IER,0);self.tick(0,CLOCK);}
   fn write(&mut self,b:u8)->bool{
    if self.tx_fifo.len()+self.tx_out.len()>=$capacity{return false;}
    self.write_reg(DATA,u32::from(b));true
   }
   fn read(&mut self)->i32{if self.lsr()&1==0 {-1} else {self.read_reg(DATA) as i32}}
   fn offer(&mut self,b:u8)->bool{
    if self.rx_fifo.len()+self.rx_in.len()>=$capacity{return false;}
    self.inject_rx_bytes(&[b]);true
   }
   fn take(&mut self)->i32{let out=self.drain_hote();match out.split_first(){
    Some((&v,rest))=>{self.remettre_sortie(rest);i32::from(v)},None=>-1
   }}
   fn tick_cycles(&mut self,n:u32){self.tick(n,CLOCK);}
   fn pending(&self)->bool{!(self.tx_fifo.is_empty()&&self.tx_out.is_empty()&&self.rx_fifo.is_empty()&&self.rx_in.is_empty())}
   fn status(&self)->u32{self.lsr()|if self.irq_pending {1 << 16} else {0}}
   #[cfg(link_telemetry)] fn host_stat(&self,which:u32)->u32{match which {0=>(self.rx_fifo.len()+self.rx_in.len()) as u32,1=>(self.tx_fifo.len()+self.tx_out.len()) as u32,2=>self.link_rx_consumed,3=>self.rx_jetes.min(u32::MAX as u64) as u32,4=>self.tx_perdus.min(u32::MAX as u64) as u32,5=>self.baud_rate(CLOCK),6=>self.link_rx_discarded.min(u32::MAX as u64) as u32,7=>self.link_tx_discarded.min(u32::MAX as u64) as u32,8=>self.rx_fifo.len() as u32,9=>self.rx_in.len() as u32,10=>self.tx_fifo.len() as u32,11=>self.tx_out.len() as u32,_=>u32::MAX}}
   fn host_stat64(&self,which:u32)->u64{ match which{0=>self.link_rx_discarded,1=>self.link_tx_discarded,2=>self.link_epoch,_=>u64::MAX} }
   fn discard_case(&mut self,which:u32)->bool{match which{1=>self.write_reg(8,4),2=>self.write_reg(8,2),3=>self.reinitialiser(),4=>self.vider_la_ligne(),_=>return false};true}
  }
 };
}
port!(Paradise, crate::paradise::uart::UART_FIFO_DEPTH);
port!(MyLab, crate::my_lab::uart::UART_FIFO_DEPTH);
struct Endpoint { port:Box<dyn Port>, cycles:u64, state:u32 }
thread_local!{static LOCAL:RefCell<Option<Endpoint>>=RefCell::new(None);}
fn with<T>(fallback:T,f:impl FnOnce(&mut Endpoint)->T)->T{
 LOCAL.with(|local|local.borrow_mut().as_mut().map(f).unwrap_or(fallback))
}
#[no_mangle]
pub extern "C" fn uart_fixture_open(model:u32)->u32{
 LOCAL.with(|local|{
  let mut g=local.borrow_mut();
  if g.is_some(){return 0;}
  let port:Box<dyn Port>=match model {1=>Box::new(Paradise::new()),2=>Box::new(MyLab::new()),_=>return 0};
  *g=Some(Endpoint{port,cycles:0,state:0});1
 })
}
#[no_mangle]
pub extern "C" fn uart_fixture_connect()->u32{with(0,|g|{
 if g.state!=0{return 0;}g.port.begin();g.state=1;1
})}
#[no_mangle]
pub extern "C" fn uart_fixture_advance(n:u32)->u32{with(0,|g|{
 if g.state!=1||n>50_000||g.cycles+u64::from(n)>10_000_000{return 0;}
 g.port.tick_cycles(n);g.cycles+=u64::from(n);1
})}
#[no_mangle]
pub extern "C" fn uart_fixture_write(byte:u32)->u32{with(0,|g|(g.state==1&&byte<=255&&g.port.write(byte as u8)) as u32)}
#[no_mangle]
pub extern "C" fn uart_fixture_offer(byte:u32)->u32{with(0,|g|(g.state==1&&byte<=255&&g.port.offer(byte as u8)) as u32)}
#[no_mangle]
pub extern "C" fn uart_fixture_read()->i32{with(-1,|g|if g.state==1{g.port.read()}else{-1})}
#[no_mangle]
pub extern "C" fn uart_fixture_take()->i32{with(-1,|g|if g.state==1{g.port.take()}else{-1})}
#[no_mangle]
pub extern "C" fn uart_fixture_disconnect()->u32{with(0,|g|{
 if g.state!=1{return 0;}
 let pending=g.port.pending();
 g.port.end();g.state=if pending{2}else{0};
 if pending{2}else{1}
})}
#[no_mangle]
pub extern "C" fn uart_fixture_cycles()->u64{with(0,|g|g.cycles)}
#[no_mangle]
pub extern "C" fn uart_fixture_state()->u32{with(3,|g|g.state)}
#[no_mangle]
pub extern "C" fn uart_fixture_status()->u32{with(0,|g|if g.state==1{g.port.status()}else{0})}
#[no_mangle]
pub extern "C" fn uart_fixture_free(){
 LOCAL.with(|local|{if let Some(mut g)=local.borrow_mut().take(){g.port.end();}});
}

#[cfg(link_telemetry)]
#[no_mangle]
pub extern "C" fn uart_fixture_host_stat(which:u32)->u32{with(u32::MAX,|g|g.port.host_stat(which))}

#[no_mangle]
pub extern "C" fn uart_fixture_discard_case(which:u32)->u32{with(0,|g|(g.state==1&&g.port.discard_case(which)) as u32)}

#[no_mangle]
pub extern "C" fn uart_fixture_stat64(which:u32)->u64{with(u64::MAX,|g|g.port.host_stat64(which))}
