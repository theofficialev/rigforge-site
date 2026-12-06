# RigForge

**Guitar pedalboard, amps and cabs for Windows – standalone app and VST3 plugin.**

![RigForge pedalboard](images/pedalboard.jpg)

## Download

👉 **[Download the latest version](https://github.com/theofficialev/rigforge-site/releases/latest)** · [Website](https://theofficialev.github.io/rigforge-site/) · [All versions](https://github.com/theofficialev/rigforge-site/releases)

Run the `RigForge-Setup-x.y.z.exe` file. If Windows shows *"Windows protected your PC"*, click **More info → Run anyway** – the app isn't code-signed.

## RigForge Tuner (Android)

A free guitar tuner – an **[Android app](https://theofficialev.github.io/rigforge-site/tuner.html)**, plus a **[web version](https://theofficialev.github.io/rigforge-site/app/)** that works in any browser, including iPhone Safari.

## What you need

- Windows 10 or 11 (64-bit)
- An audio interface to plug your guitar into (e.g. a Focusrite Scarlett)
- Headphones or studio monitors
- Optional: a DAW if you want to use the VST3 plugin

## Features

- **36 modelled pedals** – drives, fuzzes, modulation, delays, wah, pitch, EQ and reverbs
- **Amps & cabs** – 7 amp models, dual cab with IR loading, Neural Amp Modeler captures
- **Pedalboard** – drag to reorder, auto-fitting rows, zoom, undo / redo
- **Practice tools** – tuner with Drop D, open and custom tunings, backing-track player with slow-down and A/B looping, drum patterns and metronome
- **20 presets** – factory sounds inspired by famous players, plus favourites and your own saved rigs
- **Stereo output, VST3 plugin and automatic update checks**

## Factory presets

| Preset | Sound | Inspired by |
| --- | --- | --- |
| 01 Clean Shimmer | Sparkly clean tone with chorus, delay and a big reverb. |  |
| 02 Blues Drive | Mid-boost overdrive into a lightly crunchy amp. | Classic blues rock |
| 03 Classic Rock | Transparent drive into a hot British amp with a touch of delay. | 70s/80s rock |
| 04 Fuzz Lead | Thick, sustaining fuzz with analog delay for singing leads. |  |
| 05 Modern Metal | Boosted, tight high gain for modern metal rhythm. |  |
| 06 Acoustic Strum | Acoustic simulation with compression, light chorus and reverb. |  |
| 07 Floating Fuzz Solo | Big fuzz, long echo and a loud clean amp. | David Gilmour – “Comfortably Numb” |
| 08 Sunset Strip Lead | A hot British amp pushed by an overdrive. | Slash, late-80s hard rock |
| 09 Grunge Anthem | Hard-clipping distortion; switch the chorus on for the verses. | Nirvana |
| 10 Rock n Roll Crunch | No pedals, just a cranked British amp. | AC/DC |
| 11 Psychedelic Fuzz & Vibe | Germanium fuzz, a throbbing vibe and a wah. | Jimi Hendrix |
| 12 Dotted Eighth Echoes | Chiming amp with dotted-eighth echoes (about 126 BPM). | The Edge – “Where the Streets Have No Name” |
| 13 Thrash Rhythm | Boosted, tight, scooped high gain. | Metallica |
| 14 Texas Blues | Overdrive into a big clean amp with spring reverb. | Stevie Ray Vaughan, John Mayer |
| 15 Disco Funk Rhythm | Squashed, bright and dry funk rhythm. | Nile Rodgers – “Get Lucky” |
| 16 Shoegaze Wall | Fuzz, chorus and a huge shimmer reverb. | My Bloody Valentine, Slowdive |
| 17 Surf Spring | Bright clean amp drenched in spring reverb. | Dick Dale – “Misirlou” |
| 18 Whammy Riff | Rock the treadle for octave-up squeals. | Tom Morello |
| 19 Bedroom Indie | Edge-of-break-up crunch, light chorus and a soft plate. | beabadoobee, Clairo |
| 20 Brown Sound | Phaser into a cranked British amp with plate reverb. | Eddie Van Halen |

Hover over the preset name in the app to see these notes. Artist and song names only describe the style each preset aims for; RigForge isn't affiliated with or endorsed by any of them.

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
| `tuner.html` | The RigForge Tuner (Android) download page |
| `tuner-version.json` | The tuner's newest version, APK link and screenshot list |
| `app/` | The web version of the tuner (works offline and can be added to a phone's home screen). Bump `VERSION` in `app/sw.js` when you change it |
| `downloads/` | The tuner APKs (served straight from GitHub Pages, so RigForge's releases stay separate) |
| `tuner-icon.png`, `images/tuner-preview.jpg` | Tuner icon and link-preview image |

### Publishing a new version

1. In the RigForge project, bump `VERSION` (and the release notes) in `CMakeLists.txt`, then build the **RigForge_Installer** target. This also rewrites `version.json` here.
2. Create a new release on GitHub tagged `v<version>` (e.g. `v0.3.0`) and attach `RigForge-Setup-<version>.exe` from `installer/Output`.
3. Commit and push the updated `version.json`.

The tag must match the version exactly, because `version.json` links to `releases/download/v<version>/RigForge-Setup-<version>.exe`.

### Publishing a new tuner version

1. In the RigForgeTuner project, bump `versionCode` and `versionName` in `app/build.gradle.kts`, then **Build → Generate Signed App Bundle or APK → APK → release**, signed with the same `rigforge-tuner` key.
2. Copy `app-release.apk` here as `downloads/RigForgeTuner-<version>.apk`.
3. Update `version` and `url` in `tuner-version.json`, then commit and push.

Don't create a GitHub release for the tuner in this repo: RigForge's download button and update check use the latest release.

---

RigForge is a personal project.
