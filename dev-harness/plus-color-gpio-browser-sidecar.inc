/* Appended only to a separate Plus Color browser candidate. */
static uint64_t plus_edge_cycles[PLUS_GPIO_MAX_EDGES];
EX int plus_gpio_open(void){return opened?0:lab_open(15,0x400000u);}
EX uint64_t *plus_gpio_edge_input(void){return plus_edge_cycles;}
EX int plus_gpio_schedule(uint32_t n){
 if(!opened||edition!=15||plus_host_fault||n>PLUS_GPIO_MAX_EDGES)return 0;
 PlusGpioEdge local[PLUS_GPIO_MAX_EDGES];
 for(unsigned i=0;i<n;i++)local[i]=(PlusGpioEdge){.at=plus_edge_cycles[i],.high=(i&1u)!=0};
 memset(plus_edge_cycles,0,sizeof plus_edge_cycles);
 if(!plus_gpio_lab_schedule(m,5,local,n))return 0;
 plus_host_observed=0;return 1;
}
EX uint32_t plus_gpio_state(void){return plus_host_fault?2:plus_gpio_lab.owner?1:0;}
EX uint32_t plus_gpio_observed(void){return plus_host_observed;}
EX int plus_gpio_abort(void){
 if(!plus_gpio_lab.owner)return 0;
 plus_gpio_lab_clear();plus_host_fault=true;return 1;
}
EX uint32_t plus_gpio_save(void){return !plus_gpio_state()?lab_save():0;}
EX int plus_gpio_restore(uint32_t n){return !plus_gpio_state()?lab_restore(n):0;}
