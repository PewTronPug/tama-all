<h1 align="center">Tama All</h1>
<p align="center"><img src="tama-all-banner.png" alt="Tama All with three glowing virtual pet handhelds" width="960"></p>
<p align="center"><a href="https://pewtronpug.github.io/tama-all/"><img src="play-tama-all.svg" alt="Play Tama All" width="228" height="52"></a></p>
<p align="center"><strong>Every generation. One home. Built to work.</strong></p>
<p align="center">Bring compatible Tamagotchi experiences together in one browser, with clear feature status and reliability ahead of model count.</p>

<p align="center">
  <img src="device-icons/paradise.svg" alt="Tamagotchi Paradise" width="64">
  <img src="device-icons/pix.svg" alt="Tamagotchi Pix" width="64">
  <img src="device-icons/on.svg" alt="Tamagotchi Meets / On" width="64">
</p>

## Reliability first

Tama All is prioritizing dependable play over adding more device names. A model is not considered fully supported just because its firmware starts or a screen appears. Release claims must be backed by model-specific tests for boot, core gameplay, controls, save/load persistence, and recovery. Hardware-dependent features and browser limitations must be labeled separately.

The current project is in a reliability audit. Some models and features remain experimental or incomplete; check the in-app status and [the release quality gates](docs/reliability-release-gates.md) before relying on a particular capability. We will not describe a model as fully verified without recorded evidence.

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

- **One browser workspace.** Access supported Tamagotchi experiences from a phone, tablet, or computer without installing a separate app.
- **Model-specific tools.** Meets Studio, My Lab, Companion panels, and clock controls are kept separate from claims about original hardware behavior.
- **Local-first data.** Firmware, saves, and keys remain in your browser. Export a backup before changing browsers or clearing site data.
- **Honest capability labels.** Experimental previews, local-only tools, unavailable hardware features, and verified game behavior are distinct states—not interchangeable claims.

## Current limitations

- **Pix:** Touch controls, shutter, and game audio are implemented, but behavior and performance vary by browser and some screens/features remain in progress. A successful boot alone is not a full compatibility pass.
- **Smart:** A playable preview with touchscreen controls, square fullscreen, and browser-local native autosaves. Physical animation timing and offline progression are not verified. Read the [Smart controls and source notes](smart-local/README.md).
- **P1/P2:** Reference archives only; they are not presented as playable models.
- **Care alerts:** The public GitHub Pages build currently shows in-app notices only. Closed-app push notifications are not configured.
- **Transfers and linking:** Do not assume a local preview or pairing flow is an original-device transfer. Live retail transfers remain locked until model-specific receipt, cold-reload, and rollback evidence exists.

## Where Tama All is headed

- **Reliability before expansion.** Fix critical boot, navigation, gameplay, and save defects before adding models or major features.
- **Measured compatibility.** Publish model-by-model results and browser limitations, with the test evidence behind each status.
- **Useful connected features.** Continue work on care notifications, clock recovery, and device communication only with clearly scoped support and verified behavior.

## Help shape the next update

[Report a bug](https://github.com/PewTronPug/tama-all/issues/new?template=bug_report.yml) · [Request a feature or device](https://github.com/PewTronPug/tama-all/issues/new?template=feature_request.yml) · [See what's new](CHANGELOG.md)

For bugs, tell us which model and browser you used and how to reproduce the problem. Find a request you care about? Open it on GitHub to subscribe for updates. Issues are public and require a GitHub account. Please don't post ROMs, saves, or keys.

<details>
<summary><strong>Local development and source licenses</strong></summary>

Run `python -m http.server 8000` from the repository root and open `http://localhost:8000`. The camera needs HTTPS or localhost and your permission.

PocketPet / Capybara is distributed under GPL-3.0-only with retained third-party notices. The [corresponding source archive](pkg/pocketpet-v53-corresponding-source.tar.gz) includes the editable core, build instructions, and licenses. My Lab's [compatibility workspace](my-lab/) and [native workspace](my-lab/native/) offer their own matching source and notices.

Tama All is an independent project and isn't affiliated with Bandai.

</details>
