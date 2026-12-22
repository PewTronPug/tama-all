/* Isolated read-only GD25Q20-family serial NOR reference, based on the
   documented P's Deco Pierce pinout and device manufacturer datasheet.
   GENERATED MEDIA ONLY. No guest MMIO mapping, external media, writes,
   security-register access, or transfer acceptance. */
#include <stdint.h>
#include <stdbool.h>
enum { SZ=256*1024, Z=-1, OP_COMMAND=0,OP_ADDRESS=1,OP_DUMMY=2,OP_DATA=3,OP_ID=4,OP_STATUS=5,OP_DONE=6 };
static struct { bool powered,selected,fault; uint8_t op,command,command_bit,out_bit,dummy,id_index; uint32_t address; unsigned addr_bits; } chip;
/* Deterministic generated fixture only. Not a pack parser or user bytes. */
static uint8_t reference_byte(uint32_t a){return (uint8_t)(a^(a>>8)^(a>>16)^0x53u);}
static void clear_transaction(void){chip.op=OP_COMMAND;chip.command=0;chip.command_bit=0;chip.address=0;chip.addr_bits=0;chip.dummy=0;chip.out_bit=0;chip.id_index=0;}
int pierce_power(unsigned on){if(on>1)return 0;if(!on){chip.powered=false;chip.selected=false;chip.fault=false;clear_transaction();return 1;}if(chip.powered)return 0;chip.powered=true;clear_transaction();return 1;}
int pierce_select(unsigned on){if(on>1||!chip.powered)return 0;if(on){if(chip.selected||chip.fault)return 0;chip.selected=true;clear_transaction();return 1;}if(!chip.selected)return 0;chip.selected=false;clear_transaction();return !chip.fault;}
int pierce_status(void){return chip.fault?3:!chip.powered?0:chip.selected?2:1;}
/* One sampled SPI clock bit. High impedance is explicit -1. Reads at an
   address outside the documented capacity or beyond its end fail closed. */
int pierce_clock(unsigned mosi){
 if(!chip.powered||!chip.selected||chip.fault||mosi>1)return Z;
 if(chip.op==OP_COMMAND){chip.command=(uint8_t)((chip.command<<1)|mosi);if(++chip.command_bit==8){
   if(chip.command==0x03||chip.command==0x0b)chip.op=OP_ADDRESS;
   else if(chip.command==0x9f)chip.op=OP_ID;
   else if(chip.command==0x05)chip.op=OP_STATUS;
   else {chip.fault=true;chip.op=OP_DONE;}
  }return Z;}
 if(chip.op==OP_ADDRESS){chip.address=(chip.address<<1)|mosi;if(++chip.addr_bits==24){if(chip.address>=SZ){chip.fault=true;chip.op=OP_DONE;}else chip.op=chip.command==0x0b?OP_DUMMY:OP_DATA;}return Z;}
 if(chip.op==OP_DUMMY){if(++chip.dummy==8)chip.op=OP_DATA;return Z;}
 if(chip.op==OP_STATUS)return 0; // fixture remains idle, WEL/WIP never set.
 if(chip.op==OP_ID){static const uint8_t id[]={0xc8,0x40,0x12};const int bit=(id[chip.id_index]>>(7-chip.out_bit))&1;if(++chip.out_bit==8){chip.out_bit=0;if(++chip.id_index==sizeof id)chip.op=OP_DONE;}return bit;}
 if(chip.op==OP_DATA){if(chip.address>=SZ){chip.fault=true;chip.op=OP_DONE;return Z;}const int bit=(reference_byte(chip.address)>>(7-chip.out_bit))&1;if(++chip.out_bit==8){chip.out_bit=0;chip.address++;}return bit;}
 return Z;
}
