# Tama All

Browser-based Tamagotchi emulator. Use your own firmware dumps. No device ROMs,
keys, or saves are included. Device files and saves are stored in this browser.

## V56 web release

- Original Pix: worker gameplay on supported browsers, touch and shutter,
  game audio, optional local camera input and Album display, and corrected
  newborn room speech bubbles. V54 also fixes the first-run date and time graphics
  and the English Favorite Food, Tool, and Color quiz artwork. Older browsers use
  a compatibility core. V55 restores the native dotted selfie framing guide
  during Pix setup without adding the guide to the captured image. V56 restores
  the original-English sleeping-pet notice and the affected room’s care grid;
  Album availability and speed vary by browser. This is not full hardware parity.
- My Lab: separate local import workspaces with the current native fit and audio.
- Meets / On: local customization, artwork, items and points in Meets Studio.
  The experimental marriage trial is not part of the public build.
- Care alerts can run locally while the app is open. The static GitHub Pages
  build has no server or closed-app push service.

Use the published Pages path, or run `python -m http.server 8000` at the repository
root and open `http://localhost:8000`. Camera access needs a secure browser origin
(HTTPS or localhost) and explicit browser permission.

## Emulator source and licenses

PocketPet / Capybara is distributed under GPL-3.0-only with retained third-party notices.
The [corresponding V53 source archive](pkg/pocketpet-v53-corresponding-source.tar.gz)
includes the editable core modules, runtime code, build instructions, and licenses.
The archive reproduces both distributed core binaries without any device files.
See the separate My Lab source offer below for its standalone build.

## My Lab Tamagotchi preview

My Lab has its own device card and browser workspace. Choose a locally dumped
My Lab 1.0.00 image. No Bandai or user firmware is shipped. No
firmware, save files, or device secrets are sent to a server.

- The compatibility mode offers browser-local checkpoints and a cropped
  128 × 128 display.
- The optional native mode draws the original 160 × 128 screen. It can take
  longer to initialize, especially on a phone. Checkpoints and device linking
  are not available in native mode.
- Touch A/B/C or use keyboard A/S/D. The date editor can also use held C + A.
- Tap **Enable game sound** to hear the guest-driven PWM. Mute, close,
  and hiding the page stop playback. Native speaker timbre and pitch are
  not yet calibrated against a physical unit.
- Matching GPL source notices and download archives are included with both
  emulator variants.

My Lab Tamagotchi is a Bandai product. This independent emulator is not
affiliated with Bandai. Use your own firmware dump.
