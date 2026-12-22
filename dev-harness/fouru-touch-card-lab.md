# Original 4U native Touch Card, independent of 4U+

[Bandai Aikatsu Touch 4U Card & Cover SKU 4543112927163000](https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112927163000)
identifies the physical pack. It does not specify item IDs, commands,
FeliCa/APDU framing or any exact available item in the selected stock
receiver. Choose one verified menu/item from an actual matched card/4U
native session and bind that observation to the opaque original capture
and exact 4U firmware revision. Do not use generic NFC or assume a 4U+
receiver, allowlist, checkpoint, card transfer or entitlement maps.

The exact pinned diagnostic executes the original archived 4U host UART
with the documented partial PN512 register model: FIFO, StartSend,
guest-cycle TX completion and explicitly supplied bounded RX. The
unchanged archived `fouru-source/third_party/tama/tc_periph.c`
`pn_host_byte()` and `pn_tick()` have a stub; do not treat
synthetic bytes, chip model behavior or timing as a native RF handshake.
The diagnostic reactor only exports its test entry. Neither it nor
the shipped 4U browser core supplies a peer-facing full FeliCa endpoint.

Before passing the actual native receiver test require exact original
4U firmware, authoritative local card/receiver capture with opaque
bytes fingerprinted, independent approval for the disposable stock
fixture, and an actual peer-aware 4U endpoint implementing the measured
session. Native 4UQ1 restoration validates each baseline, displaced
and exact rollback checkpoint against the real shipped engine. Observe
0→1 in the named native menu, then one after a fresh cold reboot, and
zero after exact baseline rollback into another instance while retaining
displaced bytes. No CCP1, direct flash writer, local NFC simulation,
invented NFC ID or APDU, physical radio, or bundled stock data.

Run `node --test dev-harness/fouru-touch-card-lab.test.mjs` for the actual
pinned timing subset and generated boundaries. The synthetic malformed
4UQ1 is rejected by the shipped native restore, not a mock. Missing:
verified full peer endpoint, authorized actual stock 4U and original card
capture (plus real save/receipt/cold reload/rollback), no 4U+ credit.
