/* Private generated CPU toy UART boundary, real original T18_LINK source.
 * Read-only state observations; no radio module or inferred Station medium. */
uint64_t tg18_d2_toy_tx_deadline(tg18_t *t){return t->ur_tx_busy_until;}
uint64_t tg18_d2_toy_byte_cycles(tg18_t *t){return ur_byte_cycles(t);}
unsigned tg18_d2_toy_rx_count(tg18_t *t){return (unsigned)ur_rx_count(t);}
uint32_t tg18_d2_toy_register_offset(void){return 12u+(uint32_t)sizeof(arm7_state_t)+(uint32_t)(offsetof(tg18_t,regs)-offsetof(tg18_t,st_begin));}
uint32_t tg18_d2_toy_register_count_offset(void){return 12u+(uint32_t)sizeof(arm7_state_t)+(uint32_t)(offsetof(tg18_t,nreg)-offsetof(tg18_t,st_begin));}
int tg18_d2_toy_saved_quiet(tg18_t *t,const uint8_t *in,unsigned n){
    if(n<tg18_state_size(t))return 0;
    arm7_state_t cpu;
    uint32_t rd,wr;uint64_t deadline;
    const uint8_t *st=in+12+sizeof cpu;
    memcpy(&cpu,in+12,sizeof cpu);
    memcpy(&rd,st+offsetof(tg18_t,ur_rx_r)-offsetof(tg18_t,st_begin),sizeof rd);
    memcpy(&wr,st+offsetof(tg18_t,ur_rx_w)-offsetof(tg18_t,st_begin),sizeof wr);
    memcpy(&deadline,st+offsetof(tg18_t,ur_tx_busy_until)-offsetof(tg18_t,st_begin),sizeof deadline);
    return rd==wr&&cpu.cycles>=deadline;
}
