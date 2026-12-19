# Architecture

```
  ┌──────────────── one light hood (per tank) ───────────────────────────────┐
  │                                                                          │
  │  PANEL (4 buttons, 2 LEDs) ──XH8──┐                                      │
  │                                   ▼                                      │
  │  BRAIN  ESP32-C3 ── Wi-Fi / BLE ──┼──────────────► home LAN / phone      │
  │   RTC + coin cell, LittleFS       │                                      │
  │   engine: tick 1 s, frame 50 Hz   │ I2C + OE + 12 V (XH6, daisy chain)   │
  │                                   ▼                                      │
  │  DRIVER 0x40  PCA9685 → 16 MOSFETs → strips A–D (+ up to 3 more modules)  │
  │                                                                          │
  └──────────────────────────────────────────────────────────────────────────┘
          ▲ HTTP / WebSocket / mDNS / UDP                      ▲ BLE (Web Bluetooth)
          │                                                    │
  ┌───────┴──────────── PC (app/) ─────────────────────────────┴─────────────┐
  │  server (Node, :8787)  discovery · proxy · live fan-out · JSON store      │
  │                        simulated brains (same API, engine.ts)             │
  │  web (Angular 22 PWA)  dashboard · 3D tanks · timeline editor · library   │
  │                        IndexedDB offline store, demo mode without server  │
  └──────────────────────────────────────────────────────────────────────────┘
```

## Contracts

| Contract | File | Used by |
|---|---|---|
| Wire types | `app/shared/src/protocol.ts` | firmware (JSON names), server, web |
| Lighting math (reference) | `app/shared/src/engine.ts` | server sims + web preview (direct), firmware (C++ port) |
| Test vectors | `app/shared/test/vectors.json` (from `scripts/gen-vectors.ts`) | firmware native tests replay them against the C++ port |
| Transport | `docs/PROTOCOL.md` | all |
| Pins / bus | `docs/PINMAP.md` | firmware, hardware |

Change the engine in `engine.ts` first, regenerate the vectors (`npx tsx app/shared/scripts/gen-vectors.ts`),
then port the change to `firmware/src/core/` until `pio test -e native` passes.

## Lighting model

- **Schedule** = per-strip keyframes over 24 h (color + intensity + ease) + effect windows (time ranges with
  fades, applied to some or all strips).
- **Tick** (1 s): each strip's target = keyframe interpolation at the current time of day.
- **Slew**: strips ease to new targets over `transitionMs` (2 s), so 1 s ticks look continuous.
- **Effects** (50 Hz): a slow outer sine and a fast inner 3-sine sum per strip modulate brightness, hue and
  (storm) white flashes, scaled by effect level × window weight × the global effects level.
- **Output**: master brightness → strip channel mapping (white / rgb / rgbw / rgbww) → gamma 2.2 →
  per-strip duty cap → power budget and thermal scale → 12-bit PWM.

## Who wins: panel or app

The latest action wins. Panel buttons change the device locally (`lastChange: "panel"`); any app command
or schedule publish applies at once (`lastChange: "app"`). Publishing a schedule stores it and does not change the mode (a static tank stays static). Static changes from Live controls apply at once and the device saves them to state.json.
