/* Appended in the isolated lab build only, after original phone-core.c.
 * Browser never supplies a model at attachment: it is the original
 * open-only Color wrapper edition. P's/iD L share a DeviceProfile. */
#include "color-ir-native-endpoint.inc"
static uint8_t ir_io[LAB_IR_CAP];
static bool ir_discard_required;
EX uint8_t *color_ir_io(void){return ir_io;}
EX int color_ir_attach(uint32_t mode,uint32_t ctx){
 return opened&&!ir_discard_required&&lab_ir_endpoint_attach(m,edition,mode,ctx);
}
EX int color_ir_offer(uint32_t n){
 if(!opened||ir_discard_required||n>LAB_IR_CAP)return 0;
 const bool accepted=lab_ir_endpoint_offer(m,ir_io,n);
 memset(ir_io,0,sizeof ir_io);
 return accepted;
}
EX uint32_t color_ir_take(void){
 memset(ir_io,0,sizeof ir_io);
 if(!opened||ir_discard_required)return 0;
 return lab_ir_endpoint_take(m,ir_io,LAB_IR_CAP);
}
EX uint32_t color_ir_state(void){
 if(ir_discard_required||lab_ir_endpoint_faulted(m))return 3;
 if(!opened||lab_ir.guest!=m)return 0;
 return lab_ir_ready(m)?2:1;
}
EX int color_ir_detach(void){
 if(!opened||lab_ir.guest!=m)return 0;
 /* An interrupted transfer must not later be snapshotted as success. */
 if(lab_ir.fault||lab_ir.count||lab_ir.tx_count||g_ir.tx_ready_at||
     (m->ioram[IR_STAT-m->dev.io_base]&1u))ir_discard_required=true;
 memset(ir_io,0,sizeof ir_io);
 return lab_ir_endpoint_detach(m);
}
EX uint32_t color_ir_quiet_save(void){
 return !ir_discard_required&&!g_ir.on?lab_unchecked_save():0;
}
EX int color_ir_quiet_restore(uint32_t n){
 return !ir_discard_required&&!g_ir.on?lab_unchecked_restore(n):0;
}
