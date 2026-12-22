<h1 align="center">Tama All</h1>
<p align="center"><img src="tama-all-banner.png" alt="Tama All with three glowing virtual pet handhelds" width="960"></p>
<p align="center"><a href="https://pewtronpug.github.io/tama-all/"><img src="play-tama-all.svg" alt="Play Tama All" width="228" height="52"></a></p>
<p align="center"><strong>Your favorite Tamagotchi devices, one browser.</strong></p>
<p align="center">Hatch, feed, play, and check in on your virtual pets from a phone, tablet, or computer. No app to install.</p>

<p align="center">
  <img src="device-icons/paradise.svg" alt="Tamagotchi Paradise" width="64">
  <img src="device-icons/pix.svg" alt="Tamagotchi Pix" width="64">
  <img src="device-icons/on.svg" alt="Tamagotchi Meets / On" width="64">
</p>

## Companion and Friends preview

Open the Companion panel beneath a supported model to explore its device-specific tools. Live retail transfers are still gated; local actions are labeled separately. Original P1 and P2 are archives only. In regular mode, Help → Friends & profile offers local profiles and reviewed browser pairing. There is no global friend directory or configured public relay. See [the update notes](CHANGELOG.md) for status and [Companion documentation](docs/companion-how-it-works.md) for safe use.

## Device connections

[Compare how the original toys connect](https://pewtronpug.github.io/tama-all/device-connections.html). Physical connectivity and Tama All’s browser features are listed separately.

## Offline clock

In the regular player, use **Pause RTC while closed** for the selected save. The setting stops offline catch-up, not the clock while you're playing. Your firmware, saves, and keys stay in your browser.

## Start in three steps

1. Open [Tama All](https://pewtronpug.github.io/tama-all/) and pick your device.
2. Tap **Add ROM** and choose a firmware file you dumped from your own device.
3. Tap **Launch device**. Use the on-screen controls, or A, S, and D on a keyboard.

Tama All doesn't include or download firmware. Your imported files and saves stay in that browser. Use **Save & backups** to export a copy before changing browsers or clearing site data.

## What makes it different

- **A browser emulator for Tamagotchi Pix.** Play the original Pix with touch controls, the shutter, and game audio. On supported browsers, you can also try your own camera and view the Album. Performance and behavior vary by browser; some screens and features are still in progress.
- **See what your pet needs at a glance.** Supported pets can show care notices on the device shelf while the app is open. Tap a notice to open that pet.
- **Make it yours.** Meets Studio gives Meets / On players tools for custom wallpapers, items, and Gotchi Points. My Lab has its own workspace, with optional native-size display and locally generated game audio.
- **Play at your own pace.** Open a device’s clock info to see how it handles time away and turn off offline catch-up where supported. iD, iD L, P’s, 4U+, and Plus Color have a separate long-gap workspace that leaves the normal save alone. Each model’s test coverage and catch-up limits are different.

## Where Tama All is headed

- **Care notifications across devices.** The goal is to send care alerts to supported phones, tablets, and computers, even when Tama All is closed where the platform allows it. The public GitHub Pages build currently shows in-app notices only. Closed-app notifications depend on browser support, permissions, and the right app setup.
- **Real-time clock recovery for every supported model.** The goal is for your pet to catch up when you reopen the app, without aging twice or losing progress. Each model is tested separately.
- **More Tamagotchi devices.** Tama All keeps growing as more devices are dumped by their owners and their hardware behavior is understood. **Smart** is a playable preview with touchscreen controls, square fullscreen, and browser-local native autosaves. Its physical animation timing and offline progression are not verified. Read the [Smart controls and source notes](smart-local/README.md).

## Help shape the next update

[Report a bug](https://github.com/PewTronPug/tama-all/issues/new?template=bug_report.yml) · [Request a feature or device](https://github.com/PewTronPug/tama-all/issues/new?template=feature_request.yml) · [See what's new](CHANGELOG.md)

For bugs, tell us which model and browser you used and how to reproduce the problem. Find a request you care about? Open it on GitHub to subscribe for updates. Issues are public and require a GitHub account. Please don't post ROMs, saves, or keys.

<details>
<summary><strong>Local development and source licenses</strong></summary>

Run `python -m http.server 8000` from the repository root and open `http://localhost:8000`. The camera needs HTTPS or localhost and your permission.

PocketPet / Capybara is distributed under GPL-3.0-only with retained third-party notices. The [corresponding source archive](pkg/pocketpet-v53-corresponding-source.tar.gz) includes the editable core, build instructions, and licenses. My Lab's [compatibility workspace](my-lab/) and [native workspace](my-lab/native/) offer their own matching source and notices.

Tama All is an independent project and isn't affiliated with Bandai.

</details>
