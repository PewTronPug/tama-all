/* Browser WASI reactor for the exact generated native MMIO fixture. No ROM. */
#include <stdio.h>
static int ir_ignore_output(const char *message){(void)message;return 0;}
#define puts ir_ignore_output
#define main ir_native_fixture
#include "ir-native.c"
#undef main
#undef puts

__attribute__((visibility("default")))
int ir_lab_run(void){return ir_native_fixture();}
