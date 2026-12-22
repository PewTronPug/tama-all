/* Private capture-discovery observer for interpreted Friends only. */
#ifndef FRIENDS_MMIO_TRACE_H
#define FRIENDS_MMIO_TRACE_H
#include <stdbool.h>
#include <stdint.h>
enum { FRIENDS_TRACE_MAX=256 };
typedef struct { uint64_t instruction_cycle; uint16_t address; bool write; } FriendsTraceEvent;
typedef struct {
 uint32_t count, dropped;
 uint64_t elapsed_cycles;
 FriendsTraceEvent events[FRIENDS_TRACE_MAX];
} FriendsTrace;
bool friends_trace_begin(unsigned cap);
uint8_t friends_trace_step(void);
bool friends_trace_finish(FriendsTrace *out);
void friends_trace_cancel(void);
void friends_trace_note(uint16_t address, bool write);
#endif
