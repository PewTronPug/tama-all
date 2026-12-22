/* Isolated Plus Color GPIO sample: do not silently hide missed pulses. */
static bool plus_host_fault;
static uint32_t plus_host_observed;
static bool plus_host_sample_high(const Emu *e){
 if(e==plus_gpio_lab.owner){
  if(!plus_gpio_lab_profile(e)||e->cycles<plus_gpio_lab.seen){plus_host_fault=true;plus_gpio_lab_clear();return true;}
  size_t n=plus_gpio_lab.next;
  while(n<plus_gpio_lab.count&&plus_gpio_lab.edges[n].at<=e->cycles)n++;
  if(n-plus_gpio_lab.next>1){plus_host_fault=true;plus_gpio_lab_clear();return true;}
  plus_host_observed+=(uint32_t)(n-plus_gpio_lab.next);
 }
 return plus_gpio_lab_sample_high(e);
}
