/* Debt in this plain (non-JIT) 6502 adapter is 0..6 cycles: the
   longest instruction is seven and can run with one cycle remaining. */
int64_t t7_lab_adapter_debt(void) { return credit; }
void t7_lab_adapter_apply_debt(uint8_t debt) { credit=debt; }
