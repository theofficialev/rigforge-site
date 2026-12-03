# RigForge

**Guitar pedalboard, amps and cabs for Windows – standalone app and VST3 plugin.**

![RigForge pedalboard](images/pedalboard.jpg)

## Download

👉 **[Download the latest version](https://github.com/theofficialev/rigforge-site/releases/latest)** · [Website](https://theofficialev.github.io/rigforge-site/) · [All versions](https://github.com/theofficialev/rigforge-site/releases)

Run the `RigForge-Setup-x.y.z.exe` file. If Windows shows *"Windows protected your PC"*, click **More info → Run anyway** – the app isn't code-signed.

## What you need

- Windows 10 or 11 (64-bit)
- An audio interface to plug your guitar into (e.g. a Focusrite Scarlett)
- Headphones or studio monitors
- Optional: a DAW if you want to use the VST3 plugin

## Features

- **36 modelled pedals** – drives, fuzzes, modulation, delays, wah, pitch, EQ and reverbs
- **Amps & cabs** – 7 amp models, dual cab with IR loading, Neural Amp Modeler captures
- **Pedalboard** – drag to reorder, auto-fitting rows, zoom, undo / redo
- **Practice tools** – tuner, backing-track player with slow-down and A/B looping, drum patterns and metronome
- **Presets** – factory presets, favourites and your own saved rigs
- **Stereo output, VST3 plugin and automatic update checks**

## Getting started

1. Open **Options → Audio Settings** and choose your audio interface (use its ASIO driver for the lowest latency).
2. Untick **Mute audio input**.
3. Click **Auto** next to **IN** in the top bar and play for six seconds to set your input level.

Having trouble? See the troubleshooting section on the [website](https://theofficialev.github.io/rigforge-site/).

## About this repository

This repository holds the RigForge download website, published with GitHub Pages. The installers themselves are attached to [Releases](https://github.com/theofficialev/rigforge-site/releases).

| File | Purpose |
| --- | --- |
| `index.html` | The download page |
| `version.json` | The newest version number, download link and release notes. Installed copies of RigForge read this on startup to offer updates |
| `images/` | Screenshots and the link-preview image |
| `icon.png`, `favicon.png` | App icon |

### Publishing a new version

1. In the RigForge project, bump `VERSION` (and the release notes) in `CMakeLists.txt`, then build the **RigForge_Installer** target. This also rewrites `version.json` here.
2. Create a new release on GitHub tagged `v<version>` (e.g. `v0.3.0`) and attach `RigForge-Setup-<version>.exe` from `installer/Output`.
3. Commit and push the updated `version.json`.

The tag must match the version exactly, because `version.json` links to `releases/download/v<version>/RigForge-Setup-<version>.exe`.

---

RigForge is a personal project.
