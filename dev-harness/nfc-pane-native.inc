/* Isolated 4U/4U+ pane lifetime. The original g_pn remains exactly as in the
 * corresponding archive for native 4UQ1/CCP1; modeled state is separate. */
static struct {
 uint8_t active,fault,tx_len,delivered,send[64];
#ifdef NFC_GENERATED_DEP_STREAM
 uint8_t io[272];
#else
 uint8_t io[64];
#endif
 uint32_t turn;
#ifdef NFC_DIAGNOSTIC_PACED_STOCK
 uint32_t completed,consumed;
 uint16_t expected,read;
#endif
} lab_peer;
static void lab_peer_tx(const uint8_t *bytes,uint8_t n){
 if(!lab_peer.active||lab_peer.tx_len||lab_peer.turn==UINT32_MAX||!n||n>64){lab_peer.fault=1;return;}
 memcpy(lab_peer.send,bytes,n);lab_peer.tx_len=n;lab_peer.turn++;lab_peer.delivered=0;
}
#include <string.h>
#undef pn_host_byte
#undef pn_tick
