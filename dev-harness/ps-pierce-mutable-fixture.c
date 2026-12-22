/* Generated-only volatile serial NOR component. Independent of the read-only
 * reference; ordinary page program and sector erase only, no external media,
 * OTP/security registers, retail firmware, or production enablement.
 * Synthetic busy ticks deliberately do not assert retail timing. */
#include <stdint.h>
#include <stdbool.h>
#include <string.h>
enum { SZ=256*1024, PAGE=256, SECTOR=4096, Z=-1,
 CMD=0,ADDRESS,DUMMY,READ,ID,STATUS,PROGRAM,DONE };
static struct {
 bool powered,selected,fault,wel,initialized;
 uint8_t op,command,bits,shift,out_bit,dummy,id_index,pending;
 uint32_t address,first,program_count,busy,pending_address;
 uint8_t page[PAGE],media[SZ];
} chip;
static uint8_t reference_byte(uint32_t a){return (uint8_t)(a^(a>>8)^(a>>16)^0x53u);}
static void clear_transaction(void){
 chip.op=CMD;chip.command=0;chip.bits=0;chip.shift=0;chip.out_bit=0;chip.dummy=0;chip.id_index=0;chip.program_count=0;chip.address=0;chip.first=0;
}
int pierce_power(unsigned on){
 if(on>1)return 0;
 if(!on){chip.powered=false;chip.selected=false;chip.wel=false;chip.fault=false;chip.pending=0;chip.busy=0;clear_transaction();return 1;}
 if(chip.powered)return 0;
 if(!chip.initialized){for(uint32_t a=0;a<SZ;a++)chip.media[a]=reference_byte(a);chip.initialized=true;}
 chip.powered=true;clear_transaction();return 1;
}
int pierce_status(void){return chip.fault?3:!chip.powered?0:chip.selected?2:1;}
static int fail(void){chip.fault=true;chip.op=DONE;return Z;}
static int pierce_busy(void){return chip.busy!=0;}
static int pierce_advance(unsigned ticks){
 if(!chip.powered||chip.selected||chip.fault||!ticks||ticks>16)return 0;
 if(!chip.busy)return 1;
 if(ticks<chip.busy){chip.busy-=ticks;return 1;}
 if(chip.pending==0x02){uint32_t base=chip.pending_address&~(PAGE-1u);for(unsigned i=0;i<PAGE;i++)chip.media[base+i]&=chip.page[i];}
 if(chip.pending==0x20){memset(chip.media+(chip.pending_address&~(SECTOR-1u)),255,SECTOR);}
 chip.pending=0;chip.busy=0;return 1;
}
int pierce_select(unsigned on){
 if(on>1||!chip.powered)return 0;
 if(on){if(chip.selected||chip.fault)return 0;chip.selected=true;clear_transaction();return 1;}
 if(!chip.selected)return 0;chip.selected=false;
 if(!chip.fault){
  if(chip.command==0x06||chip.command==0x04){if(chip.op!=DONE||chip.bits)chip.fault=true;else chip.wel=chip.command==0x06;}
  else if(chip.command==0x02||chip.command==0x20){
   if(!chip.wel||chip.bits||((chip.command==0x02)&&(chip.op!=PROGRAM||!chip.program_count))||((chip.command==0x20)&&chip.op!=DONE))chip.fault=true;
   else{chip.pending=chip.command;chip.busy=chip.command==0x02?2:4;chip.wel=false;}
  }
 }
 /* Keep the pending operation's page/first address while status commands
    run. The transaction parser's address fields are otherwise reset. */
 return !chip.fault;
}
/* Storage address of pending operations is latched separately at deselect.
   Status reads are valid while busy; no other command is accepted. */

int pierce_clock(unsigned mosi){
 if(!chip.powered||!chip.selected||chip.fault||mosi>1)return Z;
 if(chip.op==CMD){
  chip.command=(uint8_t)((chip.command<<1)|mosi);
  if(++chip.bits==8){chip.bits=0;
   if(chip.busy&&chip.command!=0x05)return fail();
   switch(chip.command){
    case 0x03:case 0x0b:case 0x02:case 0x20:chip.op=ADDRESS;break;
    case 0x9f:chip.op=ID;break;
    case 0x05:chip.op=STATUS;break;
    case 0x06:case 0x04:chip.op=DONE;break;
    default:return fail();
   }
  }return Z;
 }
 if(chip.op==ADDRESS){
  chip.address=(chip.address<<1)|mosi;
  if(++chip.bits==24){
   if(chip.address>=SZ)return fail();chip.bits=0;chip.first=chip.address;
   if(chip.command==0x02||chip.command==0x20){
    if(!chip.wel)return fail();
    chip.pending_address=chip.address;
    if(chip.command==0x02){memset(chip.page,255,PAGE);chip.op=PROGRAM;}else chip.op=DONE;
   }else chip.op=chip.command==0x0b?DUMMY:READ;
  }return Z;
 }
 if(chip.op==DUMMY){if(++chip.dummy==8)chip.op=READ;return Z;}
 if(chip.op==STATUS){unsigned status=(chip.busy?1u:0u)|(chip.wel?2u:0u);int bit=(status>>(7-chip.out_bit))&1;chip.out_bit=(chip.out_bit+1)%8;return bit;}
 if(chip.op==ID){static const uint8_t id[]={0xc8,0x40,0x12};int bit=(id[chip.id_index]>>(7-chip.out_bit))&1;if(++chip.out_bit==8){chip.out_bit=0;if(++chip.id_index==sizeof id)chip.op=DONE;}return bit;}
 if(chip.op==READ){if(chip.address>=SZ)return fail();int bit=(chip.media[chip.address]>>(7-chip.out_bit))&1;if(++chip.out_bit==8){chip.out_bit=0;chip.address++;}return bit;}
 if(chip.op==PROGRAM){
  chip.shift=(uint8_t)((chip.shift<<1)|mosi);
  if(++chip.bits==8){unsigned offset=(chip.first+chip.program_count)&(PAGE-1u);if(chip.program_count>=PAGE)return fail();chip.page[offset]=chip.shift;chip.shift=0;chip.bits=0;chip.program_count++;}
  return Z;
 }
 return fail();
}
