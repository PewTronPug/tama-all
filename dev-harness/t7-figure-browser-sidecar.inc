/* Disposable-browser lab only. Original T7 open owns the hardware model. */
#include <string.h>
uint32_t t7_lab_figure_revision(void);
bool t7_lab_figure_change(uint32_t,uint8_t,const uint8_t*,unsigned);
static uint8_t figure_input[0x100000];
uint8_t *t7_figure_input(void){return figure_input;}
uint32_t t7_figure_revision(void){return opened&&!t7_is_friends()?t7_lab_figure_revision():0;}
int t7_figure_insert(uint32_t expected,uint32_t type,uint32_t size){
 if(size>sizeof figure_input)return 0;
 const bool valid=opened&&!t7_is_friends()&&type<=3&&type>0&&
   t7_lab_figure_change(expected,(uint8_t)type,figure_input,size);
 memset(figure_input,0,size);
 return valid;
}
int t7_figure_eject(uint32_t expected){
 return opened&&!t7_is_friends()&&t7_lab_figure_change(expected,0,0,0);
}
