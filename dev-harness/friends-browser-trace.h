#ifndef FRIENDS_BROWSER_TRACE_H
#define FRIENDS_BROWSER_TRACE_H
#include <stdint.h>
#include <stdbool.h>
bool friends_browser_begin(unsigned cap);
void friends_browser_cancel(void);
void friends_browser_enter(void);
void friends_browser_leave(uint8_t cycles);
void friends_browser_note(uint16_t address,bool write);
bool friends_browser_active(void);
uint32_t friends_browser_finish(void);
uint64_t friends_browser_elapsed(void);
uint32_t friends_browser_dropped(void);
uint32_t *friends_browser_events(void);
#endif
