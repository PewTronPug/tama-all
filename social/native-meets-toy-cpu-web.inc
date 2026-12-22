/* Fixed generated CPU peer, host queue bounded to exactly four known bytes.
 * Native original T18_LINK callbacks are the only ingress/egress. */
extern uint64_t tg18_d2_toy_tx_deadline(tg18_t *);
extern uint64_t tg18_d2_toy_byte_cycles(tg18_t *);
extern unsigned tg18_d2_toy_rx_count(tg18_t *);
extern int tg18_d2_toy_saved_quiet(tg18_t *,const uint8_t *,unsigned);
static const uint8_t toy_prefix[]=D2_T18_TOY_FIXED_PREFIX;
static const uint8_t toy_packets[2][4]={{0xa5,0x3c,0x81,0x6e},{0x47,0xd2,0x95,0xb0}};
static uint8_t toy_tx[4],toy_in[4];
static uint64_t toy_rx_cycles[4];
static unsigned toy_lane,toy_txn,toy_inn,toy_inread,toy_opened,toy_started,toy_taken,toy_offered,toy_fault,toy_restored;
void tg18_link_ir_out(uint8_t byte){
    if(!toy_opened||!toy_started||toy_txn>=4){toy_fault=1;return;}
    toy_tx[toy_txn++]=byte;
}
int tg18_link_ir_in(uint8_t *byte){
    if(!toy_opened||!byte||toy_inread>=toy_inn) return 0;
    toy_rx_cycles[toy_inread]=tg18_cycles(m);
    *byte=toy_in[toy_inread++];return 1;
}
int tg18_link_ir_avail(void){return toy_inread<toy_inn;}
/* App radio host callback unused because T18_RADIO is intentionally disabled. */
void tg18_link_out(const uint8_t *d,int n){(void)d;(void)n;toy_fault=1;}
static int toy_rom_matches(const uint8_t *p,unsigned n){
    if(!p||n!=0x800000u||memcmp(p,toy_prefix,sizeof toy_prefix))return 0;
    for(unsigned i=(unsigned)sizeof toy_prefix;i<n;i++)if(p[i])return 0;
    return 1;
}
int pp_d2_toy_open(uint8_t *firmware,unsigned n,unsigned lane){
    if(toy_opened||lane>1||!toy_rom_matches(firmware,n))return 0;
    if(!pp_web_on_open(firmware,n))return 0;
    toy_opened=1;toy_lane=lane;return 1;
}
int pp_d2_toy_start(void){
    if(!toy_opened||toy_started||toy_restored)return 0;
    toy_started=1;pp_web_on_buttons(toy_lane?3:1);pp_web_on_run(10);pp_web_on_buttons(0);return 1;
}
int pp_d2_toy_tick(unsigned us){
    if(!toy_opened||toy_restored||!us||us>50||toy_fault)return 0;
    pp_web_on_run(us);return !toy_fault;
}
uint64_t pp_d2_toy_cycles(void){return toy_opened?tg18_cycles(m):0;}
uint64_t pp_d2_toy_tx_deadline(void){return toy_opened?tg18_d2_toy_tx_deadline(m):0;}
uint64_t pp_d2_toy_byte_cycles(void){return toy_opened?tg18_d2_toy_byte_cycles(m):0;}
uint64_t pp_d2_toy_rx_cycle(unsigned i){return i<toy_inread?toy_rx_cycles[i]:0;}
unsigned pp_d2_toy_txn(void){return toy_txn;}
unsigned pp_d2_toy_waiting(void){return toy_inn-toy_inread;}
unsigned pp_d2_toy_consumed(void){return toy_inread;}
unsigned pp_d2_toy_native_rx_count(void){return toy_opened?tg18_d2_toy_rx_count(m):0;}
int pp_d2_toy_take(uint8_t *out,unsigned n){
    if(!toy_opened||!toy_started||toy_restored||toy_fault||!out||n!=4||toy_taken||
       toy_txn!=4||tg18_cycles(m)<tg18_d2_toy_tx_deadline(m)||memcmp(toy_tx,toy_packets[toy_lane],4))return 0;
    memcpy(out,toy_tx,4);toy_taken=1;return 1;
}
int pp_d2_toy_offer(const uint8_t *in,unsigned n){
    if(!toy_opened||!toy_started||toy_restored||toy_fault||!toy_taken||toy_offered||!in||n!=4||memcmp(in,toy_packets[1-toy_lane],4))return 0;
    memcpy(toy_in,in,4);toy_inn=4;toy_offered=1;return 1;
}
static int toy_native_boundary(uint32_t pc,const uint8_t *ram){
    if(pc>=0x20000050u&&pc<=0x20000058u&&!(pc&3u)){
        for(unsigned i=0;i<4;i++)if(word(ram+4*i))return 0;
        return 1;
    }
    if(pc!=D2_T18_TOY_TERMINAL_PC)return 0;
    for(unsigned i=0;i<4;i++)if(word(ram+4*i)!=toy_packets[1-toy_lane][i])return 0;
    return 1;
}
static int toy_quiet(void){
    return toy_opened&&!toy_fault&&toy_inread==toy_inn&&!tg18_d2_toy_rx_count(m)&&
           tg18_cycles(m)>=tg18_d2_toy_tx_deadline(m)&&toy_native_boundary(tg18_cpu(m)->r[15],t18_sram+0x100)&&(!toy_started||(toy_taken&&toy_offered&&toy_inread==4));
}
uint32_t pp_d2_toy_checkpoint_size(void){return toy_quiet()?pp_web_on_save_size():0;}
int pp_d2_toy_capture(uint8_t *out,unsigned n){
    if(!out||!toy_quiet()||n!=pp_web_on_save_size())return 0;
    pp_web_on_save(out);return 1;
}
int pp_d2_toy_restore(const uint8_t *in,unsigned n){
    if(!toy_opened||toy_started||toy_restored||!in||n!=pp_web_on_save_size()||
       !toy_rom_matches(in+n-0x800000u,0x800000u)||
       !tg18_d2_checkpoint_native_header(m,in,n)||!tg18_d2_toy_saved_quiet(m,in,n)||
       !toy_native_boundary(word(in+12+15*4),in+n-0x800000u-T18_SRAM_SIZE+0x100))return 0;
    if(!pp_web_on_restore(in,n))return 0;
    toy_restored=1;return 1;
}
void *pp_d2_toy_alloc(unsigned n){return n&&n<=0x1000000u?malloc(n):NULL;}
void pp_d2_toy_free(void *p){free(p);}
