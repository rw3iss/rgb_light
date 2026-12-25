# AquaLight — custom aquarium RGB(W) lighting

Open hardware + firmware + app for aquarium light hoods built from cheap 12 V LED strips. Each strip
(white, RGB, RGBW or RGBWW) gets its own color and intensity, driven by a programmed **day cycle**
(sunrise → day → sunset → moonlight) with subtle ambient **effects** on top (shimmer, caustics, clouds,
storm, twinkle …). Control it from a web app on your PC or phone (Wi-Fi or Bluetooth), or from 4 buttons on the hood.

![dashboard](docs/images/dashboard.png)

| Tank editor | Hood |
|---|---|
| ![editor](docs/images/tank-editor.png) | ![hood](enclosure/images/hood48_assembled.png) |
| ![driver](hardware/images/driver-3d-iso.png) | ![brain](hardware/images/brain-3d-iso.png) |

## What is in this repository

| Folder | What | Start here |
|---|---|---|
| [`hardware/`](hardware/README.md) | KiCad 10 boards: **driver module** (16 PWM channels, 4 strips), **brain** (ESP32-C3, Wi-Fi + BLE, RTC), **front panel** (4 buttons), **control** (brain + panel on one board for the flat hood, not ordered). Schematics, PCBs, JLCPCB fab files, BOMs, renders, generator scripts | `hardware/README.md` |
| [`firmware/`](firmware/README.md) | PlatformIO firmware for the brain: lighting engine, schedules, effects, REST + WebSocket + BLE + mDNS, RTC/NTP, buttons | `firmware/README.md` |
| [`app/`](app/README.md) | Local app: `server/` (Node: discovery, proxy, storage, simulated tanks), `web/` (Angular 22 PWA with 3D tanks, timeline editor, library), `shared/` (protocol types + reference lighting engine) | `app/README.md` |
| [`enclosure/`](enclosure/README.md) | DIY light hood (6 in wide: dark-stained wood shell, aluminum L-angle corners + center tube, full-view acrylic window, strips across the full width, boards on top, panel on the right end) + a [minimal all-aluminum variant](enclosure/minimal/README.md) (1.0 in tall, flat all-aluminum top with one continuous plate heat sink, slide-in flush window, boards against the plate) + the newest [rib-frame hood](enclosure/rib/README.md) (3/4 in L frame, 2 mm plate on VHB, ribs + top beam, flush window screwed from below, driver in a center gap, brain + panel in a 3 in wide 3D-printed control module, inline fuse on the 12 V lead) + the [flat hood](enclosure/flat/README.md) (the rib-frame hood without the top beam: 4 ribs, a low control module flush with the rib tops, one CONTROL board): parametric OpenSCAD models, cut sheets, materials, costs, build steps | `enclosure/README.md` |
| [`docs/`](docs/) | [Architecture](docs/ARCHITECTURE.md), [protocol](docs/PROTOCOL.md), [pin map](docs/PINMAP.md), [loads, limits and scaling](docs/LOADS_AND_SCALING.md), [mounting the LED strips](docs/LED_STRIPS.md) | |

## How it fits together

```
 PC / phone ── Wi-Fi (HTTP, WebSocket, mDNS) or BLE ──► BRAIN (ESP32-C3) ── I2C bus ──► DRIVER (PCA9685 + 16 MOSFETs) ──► 4 strips
 app/server finds every hood on the LAN; app/web edits                     (up to 4 driver modules per brain)
 schedules and previews them in 3D, then publishes them.        PANEL (POWER, MODE, UP, DOWN) ──► BRAIN
```

Default hood (48 in), front → back: **White**, **RGB**, **RGBW front**, **RGBW back**, all 1 LED / in — 3.36 A / 40 W at 100 % (2 × 21 in runs; 46 W with full 48 in strips).
The order is a setting (drag to reorder in the app); all strip groups are the same 5-pin type.

## Getting started

### 1. Try the app (no hardware needed)

```
cd app
npm install
npm start            # builds the web UI if needed, starts the server on http://localhost:8787 with 2 simulated tanks
```

Open http://localhost:8787. Without the server (opening the built PWA alone) the app runs in **demo mode**
with two tanks simulated in the browser. Development: `npm run dev` (server + `ng serve` on :4200).

### 2. Build the hardware

1. Review the boards in KiCad (`hardware/*/aqualight-*.kicad_pro`).
2. Order the driver and brain from JLCPCB with SMT assembly (gerbers, BOM and CPL in `hardware/*/fab/`),
   and the panel as a bare PCB. Steps and costs: [`hardware/README.md`](hardware/README.md).
3. Hand-solder the connectors, the driver fuse and bulk caps, the strip and power wires, and the panel parts
   (lists in `fab/*-hand-solder.csv`).
4. Build the hood: [`enclosure/README.md`](enclosure/README.md).

### 3. Flash the firmware

```
cd firmware
pio test -e native            # host tests (engine replayed against app/shared/test/vectors.json)
pio run -e esp32c3 -t upload  # over the brain's USB-C
pio device monitor
```

First start: join the `AquaLight-XXXXXX` Wi-Fi access point (or use Bluetooth from the app) and enter your
Wi-Fi. The app then finds the hood automatically. Sync the clock from the tank page, pick a program from the
library, and publish. Static looks you like can be saved as **color sets** (Live controls → Save color set) and
applied to any tank from Live controls or the library.

## Day-to-day use

- **App**: dashboard of all tanks (live 3D view of the current light), click a tank to edit its day timeline per
  strip, effect windows, static scenes and hardware config; preview at up to 3600× and publish.
- **Hood buttons**: POWER (on/off), MODE (schedule → stored scenes; hold = effects on/off), UP/DOWN (brightness;
  with MODE held = effect level). The latest action wins: publishing from the app overrides the panel.
- Everything you create is stored in the browser (IndexedDB) and in `~/.aqualight/` through the local server.
- **Radio**: quiet by default. A tank advertises over Bluetooth LE and keeps Wi-Fi off until you interact
  (open its page, change something, or hold POWER + MODE 3 s on the hood). Choose per tank on the tank page
  (Hardware → Radio): Bluetooth (default), Wi-Fi always on, or Off; home Wi-Fi or one shared AquaLight network;
  hotspot automatic or on request (POWER + DOWN 3 s). iPhone Safari has no Web Bluetooth: use Wi-Fi or the hotspot.
- **Panel LEDs**: the STATUS / NET lights on the hood can be always on (default), on only after a button press,
  dimmed at night, or off (tank page → Hardware → Panel LEDs).
- **Strip power** (driver rev F, 12 V or 15 V adapter): the tank measures input and output volts, amps, watts,
  efficiency and board temperature, and sets the strip voltage: automatic 12.0 V, or manual 12.0–13.0 V
  (expert 13.5 V) with optional color balance (tank page → Hardware → Strip power). Rev E drivers keep working;
  the section is greyed for them.

## Status

Rev A. The boards pass ERC/DRC and the firmware and app tests pass, but no board has been built yet.
Verify on the first build: strip currents (clamp meter), MOSFET temperature at full load, RTC accuracy,
Wi-Fi range inside the hood.

