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
| `GET /api/radio` | → `RadioStatus` |
| `POST /api/radio` | `RadioRequest` `{op:"wake"\|"hotspot"\|"sleep", min?}` → `RadioStatus` (see Radio) |
| `POST /api/reboot` | → `{ok:true}` |
| `GET /` | Small built-in status / Wi-Fi setup page |

Limits enforced by the firmware: ≤ 16 strips, ≤ 48 keys per strip, ≤ 16 effect windows,
request body ≤ 32 KB. Keys are sorted by `t` on save.

## WebSocket (device `ws://<ip>/ws`)

Server → client: `{"type":"info",...}` once, then `{"type":"state","data":DeviceState}` at 5 Hz
(change with `{"type":"subscribe","hz":N,"awake":bool}`, N 0..20). `hz: 0` = no periodic pushes: the
device sends one `state` after each change (app, panel, schedule publish) and the events only.
`awake: true` holds Wi-Fi awake while this socket stays open (see Radio). Client → server: `ClientMsg`
(`state`, `time`, `identify`, `radio`). Each command gets `{"type":"ack","op":...,"ok":...}`.
Events: `{"type":"event","event":"button"|"schedule"|"config"|"thermal"|"module"|"radio"|"drive","detail":"..."}`
(`radio` detail: `wake:app`, `sleep`, `hotspot`, `host`, `station`; `drive` detail: `module 0: uv fault, strip power off (vin 8.4 V)`,
`module 0: strip power on`).

## BLE (GATT)

| Item | UUID |
|---|---|
| Service | `6e0a0001-7a3b-4c8e-9f1d-a9c0ffee0001` |
| `cmd` (write) | `6e0a0002-7a3b-4c8e-9f1d-a9c0ffee0001` |
| `state` (read, notify on change, max 1 Hz) | `6e0a0003-7a3b-4c8e-9f1d-a9c0ffee0001` |
| `info` (read) | `6e0a0004-7a3b-4c8e-9f1d-a9c0ffee0001` |

Device name `AquaLight-XXXXXX`. `cmd` takes one JSON `ClientMsg` per write, plus:
`{"type":"wifi","data":WifiSet}` (provisioning) and chunked uploads for large bodies:
`{"type":"put","path":"/api/schedule","seq":0,"last":false,"chunk":"<≤400 chars>"}` —
the brain appends chunks and applies the body when `last` is true. The `state` characteristic
carries a compact state: `{"p":1,"m":"schedule","b":0.8,"e":1,"tod":43210,"c":[[r,g,b,w,ww],...]}`.
`{"type":"radio","op":"wake"}` over `cmd` wakes Wi-Fi: this is how a phone or the server's BLE bridge
starts a Wi-Fi session on a sleeping tank.

Advertising (radio mode `ble`): every `bleIntervalS` seconds (default 2), flags + the 128-bit service
UUID only; the name `AquaLight-XXXXXX` is in the scan response. The advertisement carries **no status**:
the tank sends nothing on its own. A client connects when it needs something (about 1–2 intervals), and
the tank disconnects nothing on its side, so reconnecting is always automatic. The `state` characteristic
notifies only while a client is connected and subscribed.

## Radio

The lights never need the radio: the brain runs the stored config, schedule and scenes from flash and
keeps time with the RTC. The radio is only for control, so by default it stays as quiet as possible.
`DeviceConfig.radio` (`RadioConfig`, defaults in `RADIO_DEFAULTS`):

| Field | Values (default) | Meaning |
|---|---|---|
| `mode` | `ble` \| `wifi` \| `off` (`ble`) | Idle radio. `ble`: BLE advertising every `bleIntervalS`, Wi-Fi off until woken. `wifi`: Wi-Fi always joined (modem power save), BLE off except during a panel wake. `off`: nothing until a panel wake or a sync check-in. |
| `network` | `home` \| `shared` (`home`) | Which Wi-Fi to use when awake. `home`: the saved home network. `shared`: one AquaLight network for all tanks (below). |
| `hotspot` | `auto` \| `onDemand` (`auto`) | `auto`: when Wi-Fi is awake but cannot join a network in 20 s (or has no credentials), open the hotspot `AquaLight-XXXXXX`. `onDemand`: the hotspot opens only on the panel gesture or `op:"hotspot"`. |
| `awakeMin` | 1..120 (10) | Wi-Fi / hotspot window after the last interactive request. |
| `syncH` | 0..168 (24) | Background check-in: Wi-Fi up for at most 2 min every N hours (time sync, lets the server refresh). 0 = never. |
| `sharedSsid`, `sharedPass` | 1..32 bytes / 8..63 printable ASCII | The shared network. Same on every tank. A password is required for `shared`. |
| `lowTx` | bool (true) | Transmit power: Wi-Fi about 8.5 dBm instead of 20 dBm, BLE −6 dBm instead of +3 dBm. |
| `bleIntervalS` | 1..10 (2) | BLE advertising interval. Longer = less radio, slower to connect (about 1–2 intervals). |

**What wakes Wi-Fi** (modes `ble` and `off`; reason in `RadioStatus.wake`):

| Trigger | Window |
|---|---|
| Boot | `awakeMin`, and until the clock is valid (max 30 min) |
| BLE `cmd` `{"type":"radio","op":"wake"}` (phone or server BLE bridge), `POST /api/radio`, WS `radio` | `min` or `awakeMin` |
| Panel POWER + MODE held 3 s | `awakeMin`, Wi-Fi + BLE |
| Panel POWER + DOWN held 3 s | hotspot for `awakeMin` (any `hotspot` setting) |
| `syncH` check-in | until time sync + 30 s, max 2 min |
| Shared-network host with stations joined | while any station stays joined (`peers`) |

**What keeps it awake:** every HTTP request except `GET /api/info` and `GET /api/state`, every WS / BLE
command except `hello` and `subscribe`, and any WS client subscribed with `awake: true`. Each restarts
the `awakeMin` window. Health checks (`GET /api/info`), BLE scans and `hz: 0` subscriptions do not.
The tank never transmits status by itself: no status in advertisements, no pushes without a subscriber.
They never wake a sleeping radio (a request cannot arrive while Wi-Fi is off; BLE commands work without
Wi-Fi). `op:"sleep"` ends the window now (in mode `wifi` it ends only the hotspot / panel-BLE windows). When the window ends, Wi-Fi turns off (in mode `ble` BLE keeps
advertising). Changes over BLE work without Wi-Fi at all (chunked `put`).

Numbers (`awakeMin`, `syncH`, `bleIntervalS`, `min`) are clamped to their ranges; bad strings / enums and
`shared` without a valid password return 400 with the field path (`radio.sharedPass`). The `auto` hotspot
opens only for interactive wakes (boot, app, panel, mode `wifi`), never for a `syncH` check-in.

**Shared network** (`network: "shared"`): when a tank wakes it scans for `sharedSsid`. Found → it joins
as a station. Not found → it starts the network itself as `host` (WPA2 AP, same SSID / password) and
rescans every 60 s while no station is joined; if it sees another host of the same SSID with a lower
BSSID it closes its AP and joins that one. A host stays awake while stations are joined. Phones and the
server PC must join that network too, so `home` is the default.

**Status:** `DeviceInfo.radio` (`RadioStatus`) and `GET /api/radio`. LED_NET is off while Wi-Fi sleeps.

## Panel LEDs

Brightness of the front-panel STATUS and NET indicator LEDs (their on / blink patterns are unchanged).
`DeviceConfig.panelLeds` (`PanelLedConfig`, defaults in `PANEL_LED_DEFAULTS`). Optional on input
(absent = keep the stored value, or the defaults); the device always returns it in `GET /api/config`.

| Field | Values (default) | Meaning |
|---|---|---|
| `mode` | `on` \| `idle` \| `night` \| `off` (`on`) | `on`: always on. `idle`: lit after any panel button press (and at boot), dark `idleS` seconds after the last press. `night`: always on, dimmed to `nightPct` between `nightFrom` and `nightTo`. `off`: always dark. |
| `idleS` | 2..60 (10) | Mode `idle`: seconds the LEDs stay lit after the last button press. |
| `nightPct` | 1..100 (50) | Mode `night`: perceived brightness during the night hours. PWM duty = (`nightPct` / 100)^2.2 (50 % → about 22 % duty). |
| `nightFrom`, `nightTo` | 0..23 (18, 6) | Mode `night`: local hours (`tz`) of the dim period, `[nightFrom, nightTo)`, wrapping midnight. `nightFrom == nightTo` = dim all day. While the clock is not set, the LEDs use full brightness. |

LED output = pattern level (on / blink) × the mode level, as LEDC PWM (5 kHz, 12 bit). Identify (UP + DOWN 3 s,
`identify` command) always blinks LED_STATUS at full brightness, whatever the mode. Numbers are clamped to
their ranges (rounded to integers); a bad `mode` or a non-number returns 400 with the field path (`panelLeds.mode`).

## Drive voltage (driver rev F)

Rev F driver boards take a 12 V or 15 V adapter and make the strip rail with a TPS55289 buck-boost.
Two INA226 monitors measure the input and the strip rail. Rev E boards (strip rail = adapter) work as before.
The firmware finds the board kind on the module bus: a module is `regulated` only when the TPS55289 answers
(0x75 for module 0, 0x74 for module 1: its MODE pin is the ADDR0 jumper; rev F supports module index 0..1). INA226 OUT = 0x44 + i,
INA226 IN = 0x4C + i (optional: without them the regulator still works and the readings are null).

`DeviceConfig.drive` (`DriveConfig`, defaults in `DRIVE_DEFAULTS`). Optional on input (absent = keep the stored
value); the device always returns it. Rev E tanks store it but ignore it.

| Field | Values (default) | Meaning |
|---|---|---|
| `mode` | `auto` \| `manual` (`auto`) | `auto`: strip rail 12.0 V whatever the input. `manual`: `setV`. |
| `setV` | 12.0..`maxV` (12.0) | Manual strip voltage, 0.1 V steps (clamped to `maxV`). |
| `maxV` | 12.0..13.5 (13.0) | Highest manual setpoint. Above 13.0 = expert range (the app shows a warning). Never above 13.5. |
| `colorComp` | bool (`true`) | Color balance: scale W / G / B duties so the mix stays as at 12 V (see below). |
| `iLimitA` | 1..8 (6) | Regulator output current limit per driver (A), 0.1 steps. |

Firmware behavior (`firmware/src/core/drive.cpp`, every 100 ms per regulated module): at detection the output is off
(`status: "off"`, the module's channels stay dark). The firmware writes the current limit, REF = 12.0 V, then OE = 1,
then moves REF to the target in 0.1 V steps (1 V/s). Faults switch the output off and latch: input under 9 V (`uv`,
back on at ≥ 9.5 V), regulator SCP / OCP / OVP status bits (retry after 5 s), regulator not answering (`i2c`).
After a fault the output starts again at 12.0 V. Thermal derating (LM75) works as on rev E.

**Module telemetry** (`ModuleInfo`, in `DeviceState.modules` and `DeviceInfo.modules`):
`kind: "fixed" | "regulated"` (present modules; absent on older firmware = fixed) and, for regulated modules,
`power: DrivePower`:

| Field | Meaning |
|---|---|
| `vin`, `iin`, `pin` | Input voltage (V), current (A), power (W), INA226 IN; null until read. |
| `vout`, `iout`, `pout` | Strip rail voltage, current, power, INA226 OUT; null until read. |
| `eff` | `pout / pin` (null below 1 W input). |
| `setV` | Target voltage from the config. `actV`: voltage commanded now (ramps to `setV`). |
| `status` | `off` \| `ramp` \| `ok` \| `fault`. `fault`: `uv` \| `scp` \| `ocp` \| `ovp` \| `i2c` \| null. |

**Engine model** (`computeOutputs(..., moduleV)`, engine.ts + C++ port + vectors): `moduleV[m]` = strip voltage of
module m (firmware: measured `vout` with 0.1 V hysteresis, else `actV`; null = rev E). A channel's current =
`fullCurrentA × (V − Vf) / (12 − Vf)`, Vf = 6.0 V for red, 9.0 V for W / G / B / WW; watts use V. With `colorComp`,
the non-red channels of strips that have a red channel scale by `min(1, gain_R / gain_c)` (at 13 V: × 0.875).
The power budget then uses these watts. Rev E (no `moduleV`): `duty × fullCurrentA × supplyV`, as before.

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
  power budget and thermal derating scale → 12-bit PCA9685 value. Rev F: color balance and the
  voltage-dependent watts (see Drive voltage).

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
| POWER + MODE 3 s | wake Wi-Fi + BLE for `awakeMin` | |
| POWER + DOWN 3 s | open the hotspot for `awakeMin` | |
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
| `POST /api/devices/:id/wake` | `{op?:"wake"\|"hotspot"\|"sleep", min?}` wake a sleeping tank (BLE bridge) or forward to its `/api/radio`; waits until reachable for `wake` → `{ok, via:"ble"\|"wifi", radio?}` |
| `ANY /api/devices/:id/api/*` | proxy to the device API; an asleep device is woken first (BLE bridge, up to 20 s), else `503 {"error":"asleep",...}` |
| `GET/PUT/DELETE /api/store/:collection/:key` | persistent JSON store in `~/.aqualight/` (profiles, schedules, scenes, settings) |
| `GET /api/store/:collection` | list a collection |
| `WS /ws` | `LocalServerMsg` stream: device list changes + device states (max 4 Hz). Client → server `LocalClientMsg` `{type:"view",visible,open:[ids]}`: the server subscribes open tanks at 4 Hz with `awake:true` (waking them), other awake tanks at `hz:0` while a UI is visible, and drops to `hz:0` everywhere when no UI is visible. |
| `GET /*` | the built web UI (PWA) |

**BLE bridge** (server, Linux / BlueZ, optional): short LE scans (about 10 s every 100 s; active, because the name is in the scan response; no connection) for the AquaLight service. It sets
`KnownDevice.bleSeen` (presence only: the advertisement has no status). For a sleeping tank the server shows
the last known state; when a UI opens that tank's page, or a request needs it, the bridge connects and wakes
it with the `cmd` write `{"type":"radio","op":"wake"}`. Disable with `AQUALIGHT_BLE=0`.