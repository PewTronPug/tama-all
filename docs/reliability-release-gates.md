# Reliability-first release gates

This policy governs public compatibility claims and release readiness. It does not certify any model by itself.

## Status vocabulary

- **Verified** — every applicable release gate below has passed on the named model, firmware/edition, and browser/device combination, with reproducible evidence recorded.
- **Experimental** — usable paths exist, but one or more required gates or supported environments remain unverified.
- **Incomplete** — a known essential workflow is missing or broken.
- **Archive / reference only** — documentation or read-only material; not advertised as playable.
- **Blocked** — a critical defect prevents safe or meaningful use.

Never convert an experimental result into a verified claim based only on successful initialization, a generated fixture, a screenshot, or a synthetic test.

## Required release gates

For each model and firmware/edition combination, record:

1. **Boot and recovery**
   - Cold launch succeeds repeatedly from a clean page load.
   - Invalid, missing, or interrupted firmware input fails visibly without corrupting another slot.
   - Reload/reopen behavior is tested.

2. **Core gameplay**
   - At least one complete representative gameplay loop is exercised.
   - Main screens, menus, navigation, and essential actions work.
   - Known inaccessible or broken areas are documented.

3. **Controls and presentation**
   - Touch controls work on a real touch device.
   - Keyboard controls work where advertised.
   - Menus, icons, focus, viewport, and fullscreen remain usable in supported orientations.

4. **Persistence**
   - Save, close/reload, and restore are tested.
   - A cold reload reproduces the expected state.
   - Backup/export and recovery are checked where offered.
   - No test may claim success from an in-memory state alone.

5. **Audio and hardware-dependent features**
   - Audio, camera, microphone, gyroscope, infrared, NFC, QR, or other device-specific functions are individually marked supported, unsupported, or unverified.
   - A software substitute must be labeled as a simulation and must not be described as native hardware emulation.

6. **Browser/device matrix**
   - Record exact browser/version, operating system, device class, firmware/edition, and test date.
   - Test desktop and mobile separately when both are advertised.
   - Safari/iOS claims require actual Safari/iOS testing; desktop Chromium results do not establish them.

7. **Regression and evidence**
   - Run the relevant automated tests and browser smoke tests.
   - Attach concise reproduction steps and evidence for each passed gate.
   - Record known defects and their severity.
   - Any unresolved critical defect blocks a Verified label.

## Severity

- **Critical:** model cannot boot, core play is blocked, save corruption/data loss is possible, or a control path makes the experience unusable. Blocks release as Verified.
- **High:** essential navigation, gameplay, or persistence is materially broken. Blocks Verified status for the affected model.
- **Medium:** nonessential feature is degraded or unavailable. Must be disclosed; may remain Experimental.
- **Low:** cosmetic or minor usability issue with a safe workaround. Track and prioritize normally.

## Current recovery order

The initial audit should prioritize the issues raised by users and reported against the current project:

1. Reproduce and diagnose Pix boot failures across the supported browser/device matrix.
2. Restore and test P1/P2 menu icon/navigation usability only if those archives are intended to expose interactive controls; otherwise clearly label them reference-only and remove misleading play affordances.
3. Audit Smart hardware-dependent features (gyroscope, microphone, linking) and label each as implemented, simulated, unavailable, or unverified.
4. Verify save/load and cold-reload persistence for each model before expanding feature scope.
5. Publish a model-by-model compatibility matrix with evidence and known limitations.

These are audit priorities, not assertions that a defect has already been fixed.

## Change control

- Freeze new model additions and nonessential feature expansion while any Critical or High release blocker remains in a currently advertised playable model.
- Fixes should be small, model-scoped, and accompanied by regression tests.
- Do not remove existing functionality or alter user save formats as part of a documentation-only status change.
- Keep firmware, ROMs, personal saves, and keys out of the repository and test reports.
- Do not unlock live transfer features without stock-device acceptance, cold-reload persistence, and rollback evidence for the exact model/edition/action.
- Update the compatibility matrix and changelog whenever a status changes.

## Minimum model report

For every tested combination, record:

| Field | Required value |
|---|---|
| Model / edition | Exact device and firmware edition |
| Browser / OS / device | Exact versions and device class |
| Boot | Pass / fail / not tested |
| Core gameplay | Pass / fail / not tested |
| Controls / menus | Pass / fail / not tested |
| Save + cold reload | Pass / fail / not tested |
| Hardware features | Per-feature status |
| Automated / browser tests | Test names and results |
| Known defects | Severity and reproduction |
| Overall status | Verified / Experimental / Incomplete / Archive / Blocked |
| Evidence | Reproducible logs, test output, or capture reference |

A blank field is **not tested**, never an implied pass.
