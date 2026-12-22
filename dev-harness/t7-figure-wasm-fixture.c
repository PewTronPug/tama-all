/* Browser WASI reactor for the exact generated native MMIO fixture. No ROM. */
#include <stdio.h>
static int t7_figure_ignore_output(const char *message){(void)message;return 0;}
#define puts t7_figure_ignore_output
#define main t7_figure_native_fixture
#include "t7-figure-native.c"
#undef main
#undef puts

__attribute__((visibility("default")))
int t7_figure_lab_run(void){return t7_figure_native_fixture();}
