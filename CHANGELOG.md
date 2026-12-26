# What's new in Tama All

## Reliability-first direction

- Set reliability ahead of model-count expansion. New model additions and nonessential feature expansion are paused while Critical or High release blockers remain in advertised playable models.
- Added [model-by-model release gates](docs/reliability-release-gates.md) covering boot/recovery, representative gameplay, controls/navigation, save and cold-reload persistence, hardware-specific features, browser/device coverage, regression tests, and evidence.
- Clarified that Verified requires recorded, reproducible evidence for the exact model, firmware/edition, and browser/device combination. Initialization, synthetic fixtures, and screenshots alone are not compatibility proof.
- Initial audit priorities: reproduce Pix boot failures; resolve P1/P2 menu usability or clearly maintain archive-only labeling; audit Smart gyro, microphone, and linking capabilities; and verify save/load persistence before expanding scope.
- This is a policy and documentation change, not a claim that the listed defects have already been fixed or that any model has newly passed verification.

## Restore the previous Pearl visuals

- Restored the original six illustrated care gems and the previous Pearl alert cards from the approved fullscreen preview. The game workspace now opens in a separate viewport layer rather than a constrained shelf column, so the background cannot leak into fullscreen.

## Fullscreen and care alerts

- Dedicated fullscreen player fits the original LCD aspect ratio and existing controls to the visible phone viewport, including rotation; Companion and settings panels stay outside the play stage. My Lab has its own reversible fullscreen control.
- Restored local care notices from actual guest-reported needs, persistent across reload, with explicit notification opt-in/off and in-game fallback. iPhone system alerts require Home Screen installation where supported. Unattended closed-app push is not configured.

## Companion and Friends preview

- Preserves the standalone Companion Playroom and adds local Companion panels for all 15 main models, with device-specific catalogs, local creators and mini-games, read-only Gen 1/2 archives, and backup/rollback controls. These are previews; unverified native transfers remain locked.
- Adds Friends & profile in regular mode: local identity, optional avatar and screenshots, active playtime, reviewed profile cards, and manually paired browser invitations. Public Internet signaling/push delivery is not configured; invitations do not change guest saves.
- Adds isolated developer fixtures and native bus diagnostic sources for several device families. Advanced native test binaries and source archives are not included in this public build; use the documented local build recipes. Generated-guest tests are not retail firmware acceptance. No retail firmware, personal saves, or keys are included.
- Adds save isolation and checkpoint recovery safeguards. Physical iPhone and Android acceptance remains pending.

## Original Pix catch-up

- Accelerated original Pix catch-up for gaps of up to 10 game minutes in the regular player. Foreground play, Pix Party, Kids Mode, and longer gaps keep their existing behavior. Full-day catch-up is not under one minute.

## Device connection guide

- Added a shelf reference for all 16 models, including what the original toys use to connect and what is supported in Tama All. This guide does not enable live linking.

## Pix fullscreen

- Pix and Pix Party now have a dedicated fullscreen layout. It keeps the game square and the buttons inside the visible screen in portrait and landscape. The full player returns when you exit.

## Offline clock update

- Updated offline catch-up for 4U, 4U+, iD, iD L, P's, Plus Color, and Meets/On.
- Added Smart offline catch-up and a short-gap original Pix replay path. Current full-day Pix speed is not certified.
- Added a regular-mode RTC off switch to the standalone Pix and Pix Party players. Kids Mode keeps its existing clock policy.


[Play in your browser](https://pewtronpug.github.io/tama-all/) · [Report a bug](https://github.com/PewTronPug/tama-all/issues/new?template=bug_report.yml) · [Request a feature or update](https://github.com/PewTronPug/tama-all/issues/new?template=feature_request.yml)

## Clock and save update

- **RTC controls:** Open **RTC info** on a device to see what works when the app closes. Where catch-up is available, turn it off to pause offline time without pausing the game while it is open.
- **Five color models:** Open the separate long-gap workspace for iD, iD L, P’s, 4U+, and Plus Color. It uses a separate local save, not your main game. iD, iD L, and 4U+ have been tried on iPhone; P’s and Plus Color remain experimental. Use only your own matching ROM.
- **Paradise:** Recovery writes fewer checkpoints when possible, without changing the guest clock steps or current six-minute limit. Original 4U, P1/P2, and Meets / On keep their existing clock behavior and limits.
- **My Lab:** **Save & leave** waits for a confirmed native save before closing. Existing storage and normal game saves are unchanged.
- **Pix:** Better touch release, camera disconnect recovery, and Album reads at page boundaries. The public Pix build does not yet replay time while closed.

Closed-app push notifications are not part of this update.

## December 2026

- **Device shelf:** See ROM status for Pix and My Lab, plus care indicators for supported pets while the app is open. Tap a care notice to open the pet.
- **Pix:** The original Pix has touch and swipe controls, a shutter, game audio, and optional phone-camera input. Album support and performance vary by browser.
- **My Lab:** A native-size workspace with **Save & leave**. Choose the same local firmware file to reopen it.
- **Meets / On:** Meets Studio keeps live customization separate from Star Trial, which can replay a hatch from a matching adult backup or keep a verified baby in a separate slot.
- **Clocks:** Bounded catch-up is available for select models. Clock support on every model and closed-app notifications are still goals, not part of this release.

More updates as device support is tested. Use [GitHub Issues](https://github.com/PewTronPug/tama-all/issues) to check or follow a specific request. A GitHub account is needed to post.
