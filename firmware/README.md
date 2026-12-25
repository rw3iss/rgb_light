# AquaLight brain firmware

Firmware for the AquaLight aquarium LED controller "brain": an ESP32-C3-WROOM-02-N4 that drives
up to 4 driver modules (PCA9685 16-channel 12-bit PWM + LM75B temperature sensor each) over I2C.

## Features

- **Lighting engine**: a C++ port of [`app/shared/src/engine.ts`](../app/shared/src/engine.ts).
  It does schedule keyframes (linear / smooth / step, wraps at midnight), slew between targets,
  effect windows (shimmer, caustics, clouds, storm, breathe, hueDrift, twinkle), static scenes,
  preview mode, gamma, per-strip duty cap, a global power budget and thermal derating.
  The native tests replay the shared test vectors, so the port gives the same results as the UI and the simulator.
- **Outputs**: 12-bit PWM on up to 64 channels at `frameHz` (default 50 Hz). Each frame sends
  only the changed span of channels in one auto-increment burst. A module with no changes gets no I2C traffic.
  The turn-on phases are staggered so that the 16 outputs do not switch together.
- **Driver modules**: hot-plug detection every 5 s. A module that lost its setup through a power cycle
  is configured again. The firmware reads the LM75 temperature at 1 Hz. `BUS_OE_N` goes low only after
  the PCA9685s are configured.
- **Driver rev F** (15 V input, regulated strip rail): found on the bus by its TPS55289 (0x74 / 0x75, module 0..1)
  and INA226 monitors (OUT 0x44 + i, IN 0x4C + i). Every 100 ms per module: read status + input / output
  V, A, W; enable at 12.0 V, then ramp 0.1 V per step to `drive` (auto 12.0 V, or manual 12.0..13.5 V);
  input under 9 V or a regulator fault = strip rail off + `drive` event (the module's channels stay dark).
  The engine gets the measured rail voltage (color balance, watts). Rev E boards work unchanged.
  Register maps: `src/core/power_regs.h` (verify against the TI datasheets before the first power-up).
- **Time**: PCF8563 RTC at boot → SNTP when online (also writes the RTC) → `POST /api/time`
  (also writes the RTC). The TZ is a POSIX string. If the time is not set, schedule mode uses 12:00.
- **API**: REST + WebSocket on port 80, BLE GATT, mDNS `_aqualight._tcp`, UDP discovery on port 41234.
  See [`docs/PROTOCOL.md`](../docs/PROTOCOL.md).
- **Radio**: the lights never need the radio, so it stays as quiet as possible (see [Radio](#radio)).
  By default BLE advertises every 2 s (`bleIntervalS`, no status in the advertisement) and Wi-Fi is off until something wakes it.
- **Wi-Fi** (when awake): station with saved credentials, or the shared AquaLight network. If there are no credentials, or the station cannot connect for 20 s,
  the firmware opens the hotspot `AquaLight-XXXXXX` (open, captive DNS, setup page at `http://192.168.4.1/`; `hotspot: "auto"`).
  While the hotspot is open, the station keeps trying to connect.
- **Scenes**: up to 8 stored static looks (`GET/PUT /api/scenes`). The defaults are Daylight, Actinic, Sunset and Moonlight. The MODE button steps through them.
  `POST /api/state {"scene": n}` shows scene n.
- **Persistence** (LittleFS): `/config.json`, `/schedule.json`, `/scenes.json`, `/state.json` (includes `sceneIndex`). A state save
  waits until 5 s after the last change. If a file is missing or not valid, the firmware uses the built-in defaults.
- **Front panel**: 4 buttons + BOOT, status and network LEDs. Each button press sends a WebSocket `event` message.
- **Serial console** (USB CDC, 115200): `help`, `info`, `state`, `config`, `schedule`, `time`,
  `scenes`, `scan` (I2C), `heap`, `radio` (status + policy output), `wake [min]`, `sleep`, `hotspot [min]`,
  `wifi <ssid> [pass]`, `forget`, `reboot`.

## Structure

```
platformio.ini        envs: esp32c3 (device), native (host tests)
partitions.csv        4 MB: nvs, otadata, 2 x 1.81 MB OTA app slots, 320 KB LittleFS
src/
  core/               pure C++ (no Arduino), also built by the native tests
    types.h           protocol data model (protocol.ts)
    engine.*          lighting engine port (engine.ts)
    json_codec.*      ArduinoJson 7 read/write + validation, limits, clamping, key sorting
    controller.*      API routes, client messages, scenes, buttons → engine, state/info JSON, flags
    buttons.*         debounced button state machine (short / long / repeat / combo)
    radio_policy.*    radio policy: Wi-Fi off / station / hotspot, BLE on / off, wake windows
    pca9685_regs.*    register map, prescale math, frame encoding, changed-span detection
    power_regs.h      rev F: module bus address table, TPS55289 + INA226 registers and math
    drive.*           rev F drive control: target, ramp, current limit, faults, engine voltage
    timeutil.*        calendar math for the RTC, time of day, POSIX TZ offsets
    status_led.h      LED patterns
    panel_leds.h      panel LED mode (on / idle / night / off) -> PWM duty multiplier
  hal/                ESP32 hardware: I2C bus, PCA9685, LM75 + PCF8563, TPS55289 + INA226 (power.*), panel I/O, LittleFS
  net/                Wi-Fi (off / station / shared host / hotspot) + mDNS + UDP discovery, AsyncWebServer REST + /ws,
                      NimBLE GATT + advertising, setup page
  esp_platform.*      clock / RTC / SNTP / TZ / reboot (implements core Platform)
  app_lock.h          one recursive mutex shared by the main loop, AsyncTCP, AsyncUDP and BLE work
  main.cpp            setup + main loop
test/                 Unity tests (pio test -e native)
```

The main loop owns the timing: buttons every 5 ms, the schedule tick every `tickMs` (also immediately after
a change), a frame every `1/frameHz`, sensors every 1 s, the hot-plug scan every 5 s and the radio policy every 100 ms.
HTTP and WebSocket handlers run in the AsyncTCP task and take the shared lock. BLE `cmd` writes go
into a queue and run in the main loop, because the NimBLE host task has a small stack.

## Build, flash, monitor

```sh
cd firmware
pio run -e esp32c3                   # build (the first build downloads the RISC-V toolchain)
pio run -e esp32c3 -t upload         # flash over USB-C (native USB-Serial/JTAG)
pio device monitor -e esp32c3        # serial console, 115200
pio run -e esp32c3 -t erase          # wipe flash (config, schedule, Wi-Fi credentials)
```

The firmware has no `data/` directory, so you do not have to run `-t uploadfs`. The firmware formats LittleFS on the first boot and
writes the files when something changes.

If the upload fails, hold BOOT, tap RESET (or replug USB), then release BOOT.

## First-time Wi-Fi setup

Use one of these methods:

Wi-Fi is awake for `awakeMin` (10 min) after boot, and until the clock is set (max 30 min). To open the setup
hotspot later, hold **POWER + DOWN** for 3 s.

1. **Setup AP**: connect to the open network `AquaLight-XXXXXX` (XXXXXX = last 3 MAC bytes). The
   captive portal opens `http://192.168.4.1/`. Type in the SSID and password and save. The brain reboots and connects in station mode.
2. **BLE**: write `{"type":"wifi","data":{"ssid":"…","pass":"…"}}` to the `cmd` characteristic
   (`6e0a0002-…`) of the `AquaLight-XXXXXX` device. The brain reboots and connects in station mode.
3. **HTTP**: `POST /api/wifi {"ssid":"…","pass":"…"}`, or the console command `wifi <ssid> <pass>`.

After it connects, the brain is at `http://aqualight-xxxxxx.local/`. The local server also finds it with mDNS / UDP.
To forget the network, hold **BOOT** for 5 s (or use the console command `forget`). The setup hotspot then opens immediately for `awakeMin`.

## Buttons

The front panel and the app share the device. The latest action wins. A button action sets `lastChange: "panel"` in `DeviceState`.
An app command (state patch, schedule publish, scene upload) sets `lastChange: "app"`. Publishing a schedule switches the device to schedule mode.

| Button | Short press | Long press / hold |
|---|---|---|
| BTN1 POWER | Toggle power (power on from mode `off` also selects `schedule`) | 1.5 s: all off + mode `off` |
| BTN2 MODE | Step Schedule → Scene 1 … Scene N → Schedule. From `off` or custom static colors, go to Schedule. If power is off, the press also turns power on. | 1.5 s: toggle effects. This action occurs when you release the button. |
| BTN2 held + BTN3 / BTN4 | Effects level ±10 % (the MODE press then does not step or toggle) | — |
| BTN3 UP | Master +10 % | Hold: +2 % every 100 ms (starts after 0.5 s) |
| BTN4 DOWN | Master −10 % | Hold: −2 % every 100 ms (starts after 0.5 s) |
| BTN3 + BTN4 | — | Hold both for 3 s: identify (blink every strip 3 times) |
| BTN1 + BTN2 (POWER + MODE) | — | Hold both for 3 s: wake Wi-Fi + BLE for `awakeMin` |
| BTN1 + BTN4 (POWER + DOWN) | — | Hold both for 3 s: open the hotspot for `awakeMin` (any `hotspot` setting) |
| BOOT (GPIO9) | — | Hold 5 s: forget Wi-Fi + open the setup hotspot |

A two-button combo cancels the single-button actions of both buttons. Press the two buttons together: POWER held
alone for 1.5 s turns everything off before the combo can start.

Each press sends a WebSocket `{"type":"event","event":"button","detail":"power"|"power-long"|"mode"|"mode-long"|"mode+up"|"mode+down"|"up"|"down"|"up-hold"|"down-hold"|"identify"|"radio-wake"|"hotspot"|"boot-long"}` message.

## LEDs

| LED | On | Slow blink (1 Hz) | Fast blink (4 Hz) | Off |
|---|---|---|---|---|
| LED_STATUS | Running | Time not set (schedule uses 12:00) | Thermal limit, or no driver module | — |
| LED_NET | Connected in station mode | Hotspot or shared-network host is on | — | Wi-Fi asleep, or not connected yet |

During identify, LED_STATUS blinks at 5 Hz at full brightness.

Both LEDs are driven with LEDC PWM (5 kHz, 12 bit). Their brightness follows `config.panelLeds`
(see `docs/PROTOCOL.md` "Panel LEDs"):

| `mode` | LEDs |
|---|---|
| `on` (default) | Always at full brightness |
| `idle` | Lit at boot and after any button press, dark `idleS` (2..60, default 10) seconds after the last press |
| `night` | Dimmed to `nightPct` % perceived brightness (duty = pct^2.2) from `nightFrom` to `nightTo` local hours (default 18 → 6, wraps midnight; equal = all day); full brightness while the clock is not set |
| `off` | Always dark (identify still blinks) |

## API

Refer to [`docs/PROTOCOL.md`](../docs/PROTOCOL.md) for the HTTP routes, WebSocket messages, BLE UUIDs, discovery, and engine
semantics. The types are in [`app/shared/src/protocol.ts`](../app/shared/src/protocol.ts). Firmware behavior:

- Validation: wrong types or unknown enum values → `400 {"error":"<field path>: <reason>"}`.
  Numeric values are clamped to their range (colors and levels 0..1, `t` 0..86399, `speed` 0.1..10,
  `pwmHz` 24..1526, `tickMs` 100..60000, `frameHz` 1..100, `i2cHz` 10 k..1 M).
  Keyframes are sorted by `t`. Limits: 16 strips, 48 keys per strip, 16 effect windows, 32 KB body (`413` above this).
- Missing config fields keep their current values. Missing schedule / state fields use the defaults.
- Scenes: at most 8, each with ≤ 16 static strips and an optional effect. A `scene` patch replaces all static strips with the strips of the scene,
  sets `staticEffect` to the scene effect, sets mode `static` and sets `sceneIndex`. An index that has no stored scene → `400`.
  A `static` / `staticEffect` patch without `scene` sets `sceneIndex` to −1 (custom). A mode other than `static` also sets −1.
  If you upload scenes while one is shown, the change shows at once.
- A strip needs exactly `STRIP_CHANNELS[type].length` channels (0..63). Strip ids and timeline strips must be unique.
- BLE `state` notifies subscribed clients when the compact state changes (not for `tod` alone), at most 1 Hz, with 3-decimal colors. If the value is longer than 500 bytes, the firmware uses 2 decimals, so the value fits in one 512-byte attribute.
  BLE `put` uploads send `/api/schedule`, `/api/config`, `/api/scenes`, `/api/state`, `/api/time`, `/api/wifi`. Chunks must start at
  `seq` 0 and go up by 1 each time. A chunk out of sequence cancels the upload.

## Radio

`DeviceConfig.radio` (`PUT /api/config {"radio":{...}}`, partial objects are fine). Full rules: [`docs/PROTOCOL.md`](../docs/PROTOCOL.md) "Radio".

| `mode` | Idle Wi-Fi | Idle BLE |
|---|---|---|
| `ble` (default) | off | advertising every `bleIntervalS` (2 s) |
| `wifi` | joined, modem sleep | off (on for `awakeMin` after a POWER + MODE wake) |
| `off` | off | off (on for `awakeMin` after a POWER + MODE wake) |

Wi-Fi wakes for: boot (`awakeMin`, and until the clock is valid, max 30 min), `{"type":"radio","op":"wake","min"?}`
(BLE `cmd`, WS) or `POST /api/radio`, POWER + MODE, POWER + DOWN (hotspot), the `syncH` check-in (until SNTP
sync + 30 s, max 2 min; never opens the hotspot), and, as a shared-network host, while stations are joined.
Every HTTP request except `GET /api/info` / `GET /api/state`, every WS / BLE command except `hello` / `subscribe`,
and every WS client subscribed with `awake: true` restarts the `awakeMin` window. They do not wake a sleeping radio:
BLE commands work without Wi-Fi. `op: "sleep"` ends all windows now.

- `network: "shared"`: scan for `sharedSsid` → join the tank with the lowest BSSID, else host a WPA2 AP and
  rescan every 60 s while no station is joined; a host that sees a lower BSSID host closes its AP and joins it.
- `hotspot: "auto"`: hotspot when the home station cannot join in 20 s (or has no credentials); it closes when the
  station joins. `onDemand`: only POWER + DOWN, `op: "hotspot"` or BOOT 5 s.
- `lowTx`: transmit power Wi-Fi 8.5 dBm / BLE −6 dBm (else 19.5 dBm / +3 dBm).
- `bleIntervalS` (1..10, default 2, clamped): BLE advertising interval; applied at once when the config changes.
- BLE advertising: flags + 128-bit service UUID only (no status, no manufacturer data), the name in the scan response.
  100 ms interval during a POWER + MODE wake. The tank transmits nothing else on its own: the `state` characteristic
  notifies only while a client is connected and subscribed.
- WebSocket `subscribe` `hz: 0` sends one `state` after each change instead of periodic pushes. An internal change counter
  (app / panel state changes, schedule / config / scenes saves) detects the change; it is not advertised.
- Status: `GET /api/radio`, `DeviceInfo.radio`, console `radio`. Events: `radio` with `wake:app`, `wake:panel`,
  `sleep`, `hotspot`, `host`, `station`.

## Configuration for your hardware

All of these are in `DeviceConfig` (`PUT /api/config`, saved to `/config.json`):

| Field | When to change |
|---|---|
| `strips[]` | One entry per physical strip. `type` = `white` / `rgb` / `rgbw` / `rgbww`. `channels` = global channel numbers (`16 × module + output`), in R, G, B, W, WW order for that type. Connector k of a module = outputs 4k..4k+3 (R, G, B, W). A white strip uses the W output (4k+3). For more modules, add strips with channels 16–63. For fewer strips, remove entries (max 16). |
| `strips[].position` | Physical mounting order, 0 = front. Only the UI uses it. The firmware makes the positions unique 0..n−1 and keeps the given order. Ties go by id. A missing position uses the id order. The default is `position = id`. |
| `strips[].fullCurrentA` | Measured current per channel at 100 % duty (A). This value is used for the watts estimate and the power budget. |
| `strips[].maxDuty` | Hard duty cap 0..1 for each strip (current / heat limit, or LEDs that are too bright). |
| `powerBudgetW` | PSU limit. If the estimated power is more than this value, all outputs scale down together. 0 = no limit. |
| `thermalDerateC` | Board temperature where derating starts. Outputs are fully off at +15 °C. |
| `i2cHz` | 400000 for short bus cables. Use 100000 (or less) for long daisy chains or noisy cables. |
| `pwmHz` | PCA9685 PWM frequency, 24..1526 Hz (prescale = round(25 MHz / (4096 × hz)) − 1). A higher value reduces camera flicker. A lower value reduces MOSFET switching loss. |
| `frameHz`, `tickMs` | Render rate (default 50 Hz) and schedule tick (1000 ms). |
| `gamma` | Perceptual → PWM curve (default 2.2). |
| `tz`, `ntpServer` | POSIX TZ string (e.g. `EST5EDT,M3.2.0,M11.1.0`) and SNTP server. |
| `radio` | Radio policy (see [Radio](#radio)). `awakeMin` 1..120, `syncH` 0..168 and `bleIntervalS` 1..10 are clamped; `sharedSsid` 1..32 bytes (UTF-8); `sharedPass` `''` or 8..63 printable ASCII characters (required for `network: "shared"`). |
| `drive` | Rev F strip voltage (PROTOCOL.md "Drive voltage"). `mode` = `auto` / `manual`; `maxV` 12.0..13.5, `setV` 12.0..`maxV`, `iLimitA` 1..8 are clamped (0.1 steps); `colorComp` bool. |
| `panelLeds` | Panel LED mode (see [LEDs](#leds)). `idleS` 2..60, `nightPct` 1..100, `nightFrom` / `nightTo` 0..23 are clamped; `mode` = `on` / `idle` / `night` / `off`. |

To add a driver module, set its address jumpers (JP1/JP2 → 0x40–0x43 / LM75 0x48–0x4B) and connect it to the bus.
The firmware finds the module in 5 s or less. Then add strips that use its channels.

## Tests

```sh
pio test -e native
```

The `native` env builds only `src/core` and runs these suites:

| Suite | Covers |
|---|---|
| `test_vectors` | Replays `app/shared/test/vectors.json` (from `engine.ts`, see `app/shared/scripts/gen-vectors.ts`): hash, rand, timeline sampling, window weights, all effects, applyMod, channel mapping, outputs (PWM ±1), full engine runs |
| `test_json` | Round trips, type errors with field paths, limits, clamping, key sorting, preview null / absent, time / Wi-Fi bodies, radio config (incl. `bleIntervalS`, UTF-8 SSID bytes, printable-ASCII password) / request / status, panel LED config (round trip, clamping, errors), drive config (round trip, clamping, errors), module `kind` / `power` |
| `test_buttons` | Debounce, short / long, MODE long on release, MODE + UP/DOWN, hold repeat, UP+DOWN, POWER+MODE and POWER+DOWN combos, BOOT hold |
| `test_pca9685` | Prescale math and clamping, register encoding (full on / off, phase wrap), changed-span detection |
| `test_time` | Civil ↔ epoch, weekday, time of day with offsets, POSIX TZ offset parsing, BCD |
| `test_controller` | HTTP routes and status codes, client messages, chunked uploads, scenes + `sceneIndex` / `lastChange`, panel actions, identify, noon fallback, modules / thermal events, compact state size, persistence, `/api/radio` + `radio` messages, radio activity, subscribe `hz` 0 / `awake`, change counter, compact state without `tod`, rev F regulated module (dark until enabled, 12 V = rev E output, telemetry, under-voltage event), drive config PUT + manual ramp |
| `test_drive` | Rev F drive control: target clamps, enable at 12 V then 0.1 V ramp, current-limit writes, under-voltage + recovery, SCP / OCP / OVP retry, I2C fault, missing INA226, engine-voltage hysteresis; TPS55289 REF / IOUT_LIMIT codes, INA226 calibration, address table |
| `test_radio` | Radio policy: boot window (+ clock wait, 30 min cap), wake / extend / sleep, awake-holding clients, hotspot auto vs onDemand, shared network, peers, sync check-in, modes `wifi` / `off` |
| `test_leds` | Panel LED modes: on / off, idle timeout, night window (wrap, equal hours), gamma dim level, no valid time = full |

The vectors path comes from the build flag `-DVECTORS_PATH="$PROJECT_DIR/../app/shared/test/vectors.json"`.
If you change `engine.ts`, regenerate the vectors (`npx tsx app/shared/scripts/gen-vectors.ts`), then make the same change in
`src/core/engine.cpp` until `test_vectors` passes.

## Limits

- **Flash**: about 1.57 MB of the 1.81 MB app slot (both OTA slots are the same size).
- **RAM**: about 49 KB static. Wi-Fi, BLE, and lwIP use most of the remaining heap at run time. To see the free heap, use the console command `heap`.
  The largest peak is a schedule upload near the 32 KB limit: body + parsed document + schedule ≈ 100 KB for a short time.
  Typical schedules (4 strips × 10 keys, about 4 KB) use much less.
- **Frame rate, modules and I2C speed**: a full write of one module is 16 × 4 = 64 data bytes (+ address and register
  byte), about 600 bit times = **1.5 ms at 400 kHz** or **6 ms at 100 kHz**. With 4 modules where every channel changes, this is
  6 ms (400 kHz) or 24 ms (100 kHz) for each frame. At 100 kHz with 4 modules, 50 Hz (20 ms) is too fast during full-scale changes.
  Use a lower `frameHz` (e.g. 30) or a shorter cable at 400 kHz. Frames that change only some channels send only the changed span.
- DST: the POSIX TZ rules apply through newlib `localtime_r`. The system clock and the RTC stay in UTC.
- The hotspot is open (no password) while it is on. The auto hotspot closes when the station connects; every hotspot closes when its window ends.
