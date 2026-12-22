// SPDX-License-Identifier: GPL-3.0-only
// Fixed generated CPU on the corresponding My Lab source. No stock loader,
// proprietary keys/identification bytes, ROM/media input or APPDATA bypass.
use capybara_core::emulator::{Machine,FirmwareLoader,ImageKind,StepResult,etat::Instantane};
use serde::{Serialize,Deserialize};
use std::cell::RefCell;
const BASE:usize=0x80;
const RAM:usize=0x4000;
const N:usize=24;
const BURST:usize=12;
fn packet(lane:u8)->[u8;N]{std::array::from_fn(|i| if lane==0{(0x31u8).wrapping_add((i as u8).wrapping_mul(37))}else{(0xa6u8).wrapping_sub((i as u8).wrapping_mul(29))})}
fn firmware()->(Vec<u8>,u32){
 let mut rom=vec![0;16*1024*1024];rom[0..4].copy_from_slice(&0x20005000u32.to_le_bytes());rom[4..8].copy_from_slice(&((BASE as u32)|1).to_le_bytes());
 let data=packet(1);let mut ops:Vec<u16>=vec![0,0];
 for j in (0..N).step_by(BURST){
  for i in 0..BURST{ops.extend_from_slice(&[0x2100|data[j+i] as u16,0x6001]);}
  for i in 0..BURST{ops.extend_from_slice(&[0x6942,0x2301,0x421a,0xd0fb,0x6804,0x702c|((i as u16)<<6)]);}
  ops.push(0x3500|BURST as u16);
 }
 let terminal=BASE+2*ops.len();ops.push(0xe7fe);if ops.len()%2!=0{ops.push(0x46c0);}
 let lit=BASE+2*ops.len();ops[0]=0x4800|(((lit-(BASE+4))/4) as u16);ops[1]=0x4d00|(((lit+4-((BASE+2+4)&!3))/4) as u16);
 for (i,op) in ops.iter().enumerate(){rom[BASE+2*i..BASE+2*i+2].copy_from_slice(&op.to_le_bytes());}
 rom[lit..lit+4].copy_from_slice(&0x4000b000u32.to_le_bytes());rom[lit+4..lit+8].copy_from_slice(&0x18004000u32.to_le_bytes());
 (rom,terminal as u32)
}
#[derive(Serialize,Deserialize)]
struct Checkpoint{machine:Instantane,credit:u64,offered:u32,taken:u32,stage:u8}
struct Diagnostic{m:Machine,terminal:u32,credit:u64,offered:u32,taken:u32,discarded:bool,buf:[u8;BURST],out:[u8;BURST],snap:Vec<u8>,lcd:Vec<u8>}
thread_local!{static D:RefCell<Option<Diagnostic>>=const{RefCell::new(None)};}
fn with<T:Default>(cb:impl FnOnce(&mut Diagnostic)->T)->T{D.with(|v|v.borrow_mut().as_mut().map(cb).unwrap_or_default())}
fn new_guest()->Option<Diagnostic>{
 let (rom,terminal)=firmware();let mut m=Machine::new();
 let report=FirmwareLoader::load_flash_bytes(&mut m.bus,&rom,None).ok()?;
 if !report.bootable||report.encrypted||!matches!(report.kind,ImageKind::RawCortexM){return None;}
 m.bus.flash.figer_reference();m.reset();m.is_running=true;m.bus.mmio_trace.enabled=false;
 // Same native My Lab-specific peripherals as source's authorized native
 // loader, but reached through a distinct generated-only machine.
 m.periph.display.use_native_mylab_panel();
 m.periph.port1.periodique=Some((12,800_000));
 m.bus.enable_mylab_native_aes_probe();
 m.bus.enable_mylab_pwm_observation();
 Some(Diagnostic{m,terminal,credit:0,offered:0,taken:0,discarded:false,buf:[0;BURST],out:[0;BURST],snap:Vec::new(),lcd:Vec::new()})
}
fn quiet(d:&Diagnostic)->bool{let u=&d.m.periph.uart;!d.discarded&&u.tx_fifo.is_empty()&&u.rx_fifo.is_empty()&&u.rx_in.is_empty()&&u.tx_out.is_empty()&&u.tx_perdus==0&&u.rx_jetes==0}
fn stage(d:&Diagnostic)->Option<u8>{
 if !quiet(d)||d.m.periph.display.width!=160||d.m.periph.display.height!=128{return None;}
 let data=&d.m.bus.sram.data[RAM..RAM+N];
 if d.m.cpu.cycles==0&&d.m.cpu.regs.pc==BASE as u32&&d.offered==0&&d.taken==0&&data.iter().all(|x|*x==0){Some(0)}
 else if d.m.cpu.regs.pc==d.terminal&&d.offered==N as u32&&d.taken==N as u32&&data==packet(0)&&d.m.cpu.regs.r[5]==0x18004000+N as u32{Some(1)}
 else{None}
}
#[no_mangle] pub extern "C" fn lab_native_open()->u32{D.with(|v|{let mut x=v.borrow_mut();if x.is_some(){return 0;}*x=new_guest();x.is_some() as u32})}
fn tick_machine(d:&mut Diagnostic,us:u32)->u32{
 if d.discarded||us!=50{return 0;}let budget=us as u64*96;
 if d.credit>=budget{d.credit-=budget;return 1;}
 let budget=budget-d.credit;let mut ran=0;let mut stalls=0;
 while ran<budget{
  let before=d.m.cpu.cycles;
  if !matches!(d.m.step(),StepResult::Ok(_)){d.discarded=true;return 0;}
  let elapsed=d.m.cpu.cycles.saturating_sub(before);ran+=elapsed;
  if elapsed==0{stalls+=1;if stalls>1024{d.discarded=true;return 0;}}else{stalls=0;}
 }
 d.credit=ran-budget;1
}
#[no_mangle] pub extern "C" fn lab_native_tick(us:u32)->u32{with(|d|tick_machine(d,us))}
fn encode(d:&Diagnostic)->Option<Vec<u8>>{
 let stage=stage(d)?;
 serde_json::to_vec(&Checkpoint{machine:d.m.instantane(),credit:d.credit,offered:d.offered,taken:d.taken,stage}).ok()
}
// Fixed measured schedule from the paired full Paradise candidate. Native
// restore never accepts arbitrary bytes: independently replay the original
// generated CPU, native UART and exact queue boundary, then compare *every*
// serialized byte before calling the native restore routine.
fn terminal_oracle()->Option<Vec<u8>>{
 let mut d=new_guest()?;
 let bytes=packet(0);let mut at=0;
 for n in [2usize,2,2,3,2,1,2,2,2,3,2,1,0]{
  if tick_machine(&mut d,50)!=1{return None;}
  let out=d.m.periph.uart.drain_hote();d.taken+=out.len() as u32;
  d.m.periph.uart.inject_rx_bytes(&bytes[at..at+n]);d.offered+=n as u32;at+=n;
 }
 if stage(&d)!=Some(1)||d.m.cpu.cycles!=62400{return None;}
 encode(&d)
}
#[no_mangle] pub extern "C" fn lab_native_input()->*mut u8{with(|d|d.buf.as_mut_ptr())}
#[no_mangle] pub extern "C" fn lab_native_offer(n:u32)->u32{with(|d|{
 let n=n as usize;if d.discarded||n==0||n>BURST||d.offered as usize+n>N||d.m.periph.uart.rx_in.len()+d.m.periph.uart.rx_fifo.len()+n>16{return 0;}
 d.m.periph.uart.inject_rx_bytes(&d.buf[..n]);d.offered+=n as u32;d.buf.fill(0);1
})}
#[no_mangle] pub extern "C" fn lab_native_take()->u32{with(|d|{
 if d.discarded{return u32::MAX;}let bytes=d.m.periph.uart.drain_hote();
 if bytes.len()>BURST||d.taken+bytes.len() as u32>N as u32{d.discarded=true;return u32::MAX;}
 d.out.fill(0);d.out[..bytes.len()].copy_from_slice(&bytes);d.taken+=bytes.len() as u32;bytes.len() as u32
})}
#[no_mangle] pub extern "C" fn lab_native_output()->*const u8{with(|d|d.out.as_ptr())}
#[no_mangle] pub extern "C" fn lab_native_cycles()->u64{with(|d|d.m.cpu.cycles)}
#[no_mangle] pub extern "C" fn lab_native_pc()->u32{with(|d|d.m.cpu.regs.pc)}
#[no_mangle] pub extern "C" fn lab_native_terminal()->u32{with(|d|d.terminal)}
#[no_mangle] pub extern "C" fn lab_native_width()->u32{with(|d|d.m.periph.display.width as u32)}
#[no_mangle] pub extern "C" fn lab_native_height()->u32{with(|d|d.m.periph.display.height as u32)}
#[no_mangle] pub extern "C" fn lab_native_ram()->*const u8{with(|d|d.m.bus.sram.data[RAM..RAM+N].as_ptr())}
#[no_mangle] pub extern "C" fn lab_native_wire(which:u32)->u64{with(|d|{let u=&d.m.periph.uart;match which{
 0=>u.rx_fifo.len() as u64,1=>u.rx_in.len() as u64,2=>u.tx_fifo.len() as u64,3=>u.tx_out.len() as u64,
 4=>d.offered as u64,5=>d.taken as u64,6=>u.rx_jetes,7=>u.tx_perdus,8=>d.discarded as u64,_=>u64::MAX
}})}
#[no_mangle] pub extern "C" fn lab_native_abort()->u32{with(|d|{
 d.m.periph.uart.reinitialiser();d.m.periph.uart.vider_la_ligne();d.discarded=true;1
})}
#[no_mangle] pub extern "C" fn lab_native_lcd()->*const u8{with(|d|{
 d.lcd=d.m.periph.display.get_rgba_buffer().into_iter().flatten().collect();d.lcd.as_ptr()
})}
#[no_mangle] pub extern "C" fn lab_native_save()->u32{with(|d|{
 match encode(d){Some(v)=>{d.snap=v;d.snap.len() as u32},None=>0}
})}
#[no_mangle] pub extern "C" fn lab_native_buffer()->*mut u8{with(|d|d.snap.as_mut_ptr())}
#[no_mangle] pub extern "C" fn lab_native_reserve(n:u32)->u32{with(|d|{
 if stage(d)!=Some(0)||n<100||n>8*1024*1024{return 0;}d.snap.resize(n as usize,0);1
})}
#[no_mangle] pub extern "C" fn lab_native_restore()->u32{with(|d|{
 if stage(d)!=Some(0){return 0;}
 let Some(base)=encode(d) else{return 0;};
 if d.snap!=base {
  let Some(expected)=terminal_oracle() else{return 0;};
  if d.snap!=expected{return 0;}
 }
 let Ok(s)=serde_json::from_slice::<Checkpoint>(&d.snap) else{return 0;};
 let m=&s.machine;
 if m.pram.len()!=d.m.bus.pram.data.len()||m.sram.len()!=d.m.bus.sram.data.len()||m.periph.display.vram.len()!=160*128||
    m.periph.display.width!=160||m.periph.display.height!=128||!m.pages_flash.is_empty()||m.firmware!=""||s.stage>1||s.credit>64||m.pending_cycles>256{return 0;}
 d.m.restaurer(m);d.credit=s.credit;d.offered=s.offered;d.taken=s.taken;
 if stage(d)!=Some(s.stage){d.discarded=true;return 0;}1
})}
#[no_mangle] pub extern "C" fn lab_native_close(){D.with(|v|{*v.borrow_mut()=None;});}
