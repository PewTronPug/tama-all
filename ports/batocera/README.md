# Tama All — Batocera G350 port

## Target

- Device: BatleXP G350 (Rockchip RK3326, ARM64 userspace on the supported Batocera builds).
- OS integration: Batocera native **Ports** system.
- Install location: `/userdata/roms/ports/` launcher and `/userdata/roms/ports/.data/tama-all/` application data.
- Launcher format: executable POSIX shell script (`.sh`).

The G350 is listed in Batocera's RK3326 board configuration and has a device-specific device-tree entry. This port must be built for the G350's actual userspace ABI; it must not assume an x86 AppImage or a generic desktop Linux runtime.

## Important implementation boundary

Tama All today is a browser application. Its emulator cores are exposed through browser-oriented JavaScript/WASM bindings, and the UI depends on browser APIs. Copying the website, renaming a WASM file, or placing a Chromium shortcut in the Ports menu is **not** a native port.

A real native build needs:
1. A native application shell and renderer (SDL2 is the initial candidate for Batocera).
2. Controller mapping for the G350 controls, including exit/menu behavior.
3. Audio output, frame pacing, aspect-ratio/integer-scaling options, and safe suspend/resume behavior.
4. A native host adapter for each emulator core selected for the first supported release.
5. Save import/export and durable per-device save storage under the user's data directory.
6. A clear user-provided firmware import flow. No copyrighted firmware, ROMs, keys, or user saves are bundled.
7. A reproducible ARM64 build and an installable archive, followed by real-device launch and save/reload testing.

## Existing reusable code

- The PocketPet/Capybara runtime is GPL-3.0-only and has a corresponding source archive at `pkg/pocketpet-v53-corresponding-source.tar.gz`.
- The existing PocketPet JS glue and exported WASM are browser bindings, not a ready-to-run native SDL executable.
- `t7-local/source/build.sh` is a browser/WASI build harness. It is useful source/build reference, but it does not produce a G350 Linux binary.
- Smart's current engine is explicitly documented as a browser preview and must not be represented as a verified native Smart port.

## Release gates

Do not publish an installable release until all are true:

- [ ] ARM64 native executable builds reproducibly from repository source.
- [ ] Batocera launcher starts the executable from EmulationStation.
- [ ] G350 controls work without a keyboard or mouse.
- [ ] Display, sound, frame pacing, and clean exit are verified on hardware.
- [ ] A user-imported firmware image boots without bundling firmware.
- [ ] Save → exit → relaunch → restore succeeds and survives reboot.
- [ ] No browser-only APIs are required at runtime.
- [ ] Package contents and third-party licenses are documented.

## Current status

**Research and port boundary only — not yet playable or installable.** The branch exists, and the target OS/device combination is identified. No native G350 executable, installer archive, or on-device validation is claimed by this document.
