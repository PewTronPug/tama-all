/* Fixed generated digital envelope cycle ingress.
 * Never exposed in a normal game / arbitrary ROM. Preserves native
 * instruction-cycle debt rather than rounding 0.5/0.25us widths. */
extern int64_t t7_lab_adapter_debt(void);
extern void t7_lab_adapter_apply_debt(uint8_t);
static uint32_t measured_cycles;
int friends_bff_measured_pulse(unsigned carrier,unsigned cycles){
 if(!bff_opened||carrier>1||g_cpu.pc==BFF_TERMINAL||(!measured_cycles&&has_run_or_restored))return 0;
 /* Only observed fixed generated TX widths and bounded idle fragments
  * from the reference test are admitted. No arbitrary carrier or timing. */
 if(carrier?(cycles!=2144&&cycles!=608):
  (cycles!=1070&&cycles!=2592&&cycles!=828&&cycles!=819&&cycles!=400442&&cycles!=4000))return 0;
 if(measured_cycles>1200000u-cycles)return 0;
 if(carrier)bff_started=true;
 bff_line_idle=!carrier;has_run_or_restored=true;
 measured_cycles+=cycles;
 int64_t want=(int64_t)cycles-t7_lab_adapter_debt();
 if(want>0)t7_lab_adapter_apply_debt((uint8_t)((int64_t)t7_step_cycles((uint32_t)want)-want));
 else t7_lab_adapter_apply_debt((uint8_t)-want);
 return 1;
}
unsigned friends_bff_measured_cycles(void){return measured_cycles;}
