# AquaLight protocol (v1)

One **brain** (ESP32-C3) per tank/panel drives up to 4 **driver modules** (PCA9685, 16 PWM
channels each) over I2C. The brain exposes the same API over HTTP, WebSocket and BLE.
The local server (`app/server`) finds brains on the LAN, proxies their API to the web UI,
and runs simulated brains that implement the same API.

Types: [`app/shared/src/protocol.ts`](../app/shared/src/protocol.ts) (source of truth).
Lighting math: [`app/shared/src/engine.ts`](../app/shared/src/engine.ts) (reference implementation;
the firmware is a port). Values are floats 0..1, times of day (`tod`) are seconds after local midnight.

## Discovery

| Method | Details |
|---|---|
| mDNS | Host `aqualight-XXXXXX.local` (last 3 MAC bytes). Service `_aqualight._tcp`, port 80. TXT: `id`, `name`, `fw`, `model`, `proto=1`. |
| UDP broadcast | Send the ASCII text `AQUALIGHT?` to UDP port **41234** (broadcast). Each brain answers to the sender with a `DeviceInfo` JSON object. |
| Manual | The server accepts a base URL (`POST /api/devices {url}`). |

## HTTP (device, port 80)

All bodies are JSON. Errors: HTTP 4xx with `{"error":"..."}`. CORS: `Access-Control-Allow-Origin: *`.

| Method + path | Body / response |
|---|---|
| `GET /api/info` | → `DeviceInfo` |
| `GET /api/state` | → `DeviceState` |
| `POST /api/state` | `StatePatch` → `DeviceState` |
| `GET /api/config` | → `DeviceConfig` |
| `PUT /api/config` | `DeviceConfig` → `DeviceConfig` (validated, saved to flash) |
| `GET /api/schedule` | → `Schedule` |
| `PUT /api/schedule` | `Schedule` → `{ok:true, bytes}` (validated, saved to flash, applied at once) |
| `GET /api/scenes` | → `Scene[]` (≤ 8 stored static looks for the front-panel MODE button) |
| `PUT /api/scenes` | `Scene[]` → `{ok:true}` (saved to flash) |
| `GET /api/time` | → `TimeInfo` |
| `POST /api/time` | `TimeSet` `{epoch, tz?}` → `TimeInfo` (also writes the RTC) |
| `POST /api/wifi` | `WifiSet` `{ssid, pass}` → `{ok:true}`; reboots into station mode |
| `POST /api/identify` | → `{ok:true}`; blinks every strip 3 times |
| `POST /api/reboot` | → `{ok:true}` |
| `GET /` | Small built-in status / Wi-Fi setup page |

Limits enforced by the firmware: ≤ 16 strips, ≤ 48 keys per strip, ≤ 16 effect windows,
request body ≤ 32 KB. Keys are sorted by `t` on save.

## WebSocket (device `ws://<ip>/ws`)

Server → client: `{"type":"info",...}` once, then `{"type":"state","data":DeviceState}` at 5 Hz
(change with `{"type":"subscribe","hz":N}`, 1..20). Client → server: `ClientMsg`
(`state`, `time`, `identify`). Each command gets `{"type":"ack","op":...,"ok":...}`.
Events: `{"type":"event","event":"button"|"schedule"|"config"|"thermal"|"module","detail":"..."}`.

## BLE (GATT)

| Item | UUID |
|---|---|
| Service | `6e0a0001-7a3b-4c8e-9f1d-a9c0ffee0001` |
| `cmd` (write) | `6e0a0002-7a3b-4c8e-9f1d-a9c0ffee0001` |
| `state` (read, notify 1 Hz) | `6e0a0003-7a3b-4c8e-9f1d-a9c0ffee0001` |
| `info` (read) | `6e0a0004-7a3b-4c8e-9f1d-a9c0ffee0001` |

Device name `AquaLight-XXXXXX`. `cmd` takes one JSON `ClientMsg` per write, plus:
`{"type":"wifi","data":WifiSet}` (provisioning) and chunked uploads for large bodies:
`{"type":"put","path":"/api/schedule","seq":0,"last":false,"chunk":"<≤400 chars>"}` —
the brain appends chunks and applies the body when `last` is true. The `state` characteristic
carries a compact state: `{"p":1,"m":"schedule","b":0.8,"e":1,"tod":43210,"c":[[r,g,b,w,ww],...]}`.

## Engine semantics (summary — see engine.ts)

- **tick** every `tickMs` (1 s): target per strip = black (power off / mode off), static color × i
  (static), or `sampleTimeline(keys, tod)` (schedule / preview at the simulated tod).
  Keyframes interpolate `linear`, `smooth` (smoothstep) or `step`; the last key wraps to the first across midnight.
- **slew**: when a target changes, the strip eases (smoothstep) from its current color to the new
  target over `transitionMs` (schedule), 800 ms (static), 1500 ms (power on/off), 250 ms (preview).
- **effects** every frame (`frameHz`, 50 Hz): brightness / hue / white-flash modulation from the
  active effect windows (schedule) or `staticEffect` (static). An outer slow sine (`outerPeriodS`,
  `outerDepth`) and an inner fast 3-sine sum (`innerPeriodS`, `innerDepth`), per-strip phase from
  `seed`; level = `effect.level × window weight × effectsLevel`. Types: shimmer, caustics, clouds,
  storm, breathe, hueDrift, twinkle.
- **outputs**: color × master → strip channels (`toChannels`) → `duty^gamma × maxDuty` → global
  power budget and thermal derating scale → 12-bit PCA9685 value.

## Front panel vs. app (who wins)

Front-panel buttons change the device locally (`lastChange: "panel"`). Any command from the app
(HTTP / WS / BLE state patch, schedule publish, scene upload) applies immediately and sets
`lastChange: "app"` — the **latest action wins**, and publishing a schedule switches the device
to schedule mode. Panel map (4 buttons on the right end of the hood):

| Button | Short press | Long press (1.5 s) |
|---|---|---|
| POWER | lights on / off (fade) | all off + mode off |
| MODE | step: Schedule → Scene 1 … Scene N → Schedule | effects on / off |
| UP | master +10 % (hold: +2 % repeat) | — |
| DOWN | master −10 % (hold: −2 % repeat) | — |
| MODE + UP / DOWN | effects level ±10 % | |
| UP + DOWN 3 s | identify (blink) | |
| BOOT (on brain) | — | 5 s: forget Wi-Fi, start setup AP |

## Channel map (driver module)

PCA9685 output `n` of module `m` = global channel `16·m + n`. Strip connector `A..D` of a module
carries outputs `4k..4k+3` as **R, G, B, W** (pins 2..5; pin 1 = +12 V). A white-only strip uses
the **W** pin. An RGBWW (5-channel) strip uses connector k for R, G, B, W and the W pin of a
neighbor connector for WW (set `channels` accordingly).

## Local server API (`app/server`, default `http://localhost:8787`)

| Method + path | Purpose |
|---|---|
| `GET /api/devices` | `KnownDevice[]` (real + simulated) |
| `POST /api/devices` | `{url}` add a device manually |
| `DELETE /api/devices/:id` | forget a device |
| `POST /api/discover` | run an mDNS + UDP scan now |
| `ANY /api/devices/:id/api/*` | proxy to the device API |
| `GET/PUT/DELETE /api/store/:collection/:key` | persistent JSON store in `~/.aqualight/` (profiles, schedules, scenes, settings) |
| `GET /api/store/:collection` | list a collection |
| `WS /ws` | `LocalServerMsg` stream: device list changes + every device's state at 4 Hz |
| `GET /*` | the built web UI (PWA) |
