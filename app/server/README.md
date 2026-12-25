# AquaLight local server

A single Node 24 process that sits between the web UI and the AquaLight brains on your LAN:

- **Discovery** — mDNS browse for `_aqualight._tcp`, a UDP broadcast probe (`AQUALIGHT?` → port 41234)
  every 30 s and on `POST /api/discover`, plus manual devices. Every known device is health-checked
  (`GET /api/info`) and marked online / offline / **asleep**: every 10 s while its live socket is down,
  every 60 s while the socket is up or the tank is asleep.
- **Live state** — one WebSocket per online device (`ws://<device>/ws`, reconnect with backoff
  1 s → 30 s). The subscription rate follows the UI (below): 4 Hz for a tank whose page is open, else
  `hz: 0` (the device pushes state only after a change). While the socket is down it polls
  `GET /api/state` at 2 Hz — except for tanks whose Wi-Fi sleeps by policy. States fan out to UI clients
  on `/ws` at most 4 Hz per device.
- **Radio** — tanks in radio mode `ble` / `off` turn Wi-Fi off when idle. The server marks them asleep
  (not broken), keeps their last state, and wakes them over Bluetooth when needed (below).
- **Proxy** — `ANY /api/devices/:id/api/*` forwards method, query and body to the device (5 s timeout);
  an asleep tank is woken first.
- **BLE bridge** — optional (Linux / BlueZ): sees tanks that advertise over Bluetooth and wakes them.
- **Store** — a small persistent JSON key/value store for profiles, schedules, scenes and settings.
- **Simulator** — N simulated brains that implement the full device API by running the shared
  reference engine (`@aqualight/shared`).
- **Web UI** — serves the built Angular PWA with SPA fallback.

Stack: Express 5, `ws`, `bonjour-service`, run directly from TypeScript with `tsx` (no build step).

## Run

From `app/`:

```sh
npm install
npm start          # builds the web UI if missing / stale, then serves everything on :8787
npm run dev        # server (watch mode) + ng serve (web dev server proxies /api and /ws to :8787)
npm test           # shared engine tests + server tests
```

Only the server: `npm run start --workspace server` (or `npm run dev --workspace server`).

## Environment

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8787` | HTTP + WS port |
| `HOST` | `0.0.0.0` | Bind address (`127.0.0.1` = this PC only) |
| `AQUALIGHT_HOME` | `~/.aqualight` | Data directory |
| `SIM_DEVICES` | `2` | Number of simulated brains (`0` = none, max 16) |
| `SIM_BASE_PORT` | `8801` | Sim *n* (0-based) listens on `127.0.0.1:(SIM_BASE_PORT + n)`; `0` = random ports |
| `DISCOVERY` | `1` | `0` disables mDNS + UDP discovery |
| `WEB_DIST` | `app/web/dist/aqualight-web/browser` | Built web UI folder |
| `AQUALIGHT_BLE` | `1` | BLE bridge: `1` = BlueZ (Linux) + simulators, `sim` = simulators only, `0` = off |
| `SIM_RADIO` | — | Start the simulators in this radio mode (`ble`, `wifi`, `off`). Unset = saved sim config, else `wifi` |
| `SIM_AWAKE_S` | `0` | Simulator Wi-Fi awake window in seconds (`0` = the config's `radio.awakeMin` minutes) |
| `SIM_VIN` | `15` | Adapter voltage of the simulated rev F tanks (V); `12` shows a 12 V adapter |
| `DEMO` | `0` | `1` = public demo: `POST /api/devices`, `DELETE /api/devices/:id` and `POST /api/discover` answer 403 (the server never connects to a visitor-given URL) |
| `LOG_QUIET` | — | `1` silences logs (tests) |

## HTTP API

| Method + path | Result |
|---|---|
| `GET /api/devices` | `KnownDevice[]` (real + simulated), sorted by name |
| `POST /api/devices` `{url}` | Add a device manually (`"192.168.1.40"` or `"http://192.168.1.40"`). `201` + `KnownDevice`, `502` if no AquaLight answers at that URL |
| `DELETE /api/devices/:id` | Forget a device (`404` if unknown) |
| `POST /api/discover` | Run an mDNS query + UDP probe + health check now → `202 {ok:true}` |
| `POST /api/devices/:id/wake` `{op?, min?}` | `op` `wake` (default) \| `hotspot` \| `sleep`, `min` minutes (a number, clamped to 1..120). Online tank: forwarded to its `POST /api/radio` → `{ok:true, via:"wifi", radio}`. Asleep tank: BLE bridge `cmd` write `{"type":"radio",op,min}`; for `wake` it then waits (up to 20 s) until `GET /api/info` answers → `{ok:true, via:"ble", radio}`. `400` bad body, `404` unknown, `502` offline (no radio policy), `503 {"error":"asleep","detail"}` no bridge / not seen / wake failed |
| `POST /api/devices/:id/sim/button` | Simulated devices only: `{button, long?}` front-panel press → `DeviceState` (`404` for real devices) |
| `POST /api/devices/:id/sim/vin` | Simulated rev F tanks: `{vin}` adapter voltage (V, 0..36) → `{ok:true, vin}`. `12` = 12 V adapter, below 9 = under-voltage fault |
| `ANY /api/devices/:id/api/*` | Proxy to the device. An asleep tank is woken first (as `POST …/wake`, up to 20 s), then the request is forwarded; if the tank went to sleep just before, the server notices, wakes it and retries once. `404 {error}` unknown device, `502 {error}` offline / unreachable / timeout, `503 {"error":"asleep","detail":"…"}` asleep and cannot be woken (the detail says why and how: hold POWER + MODE for 3 s on the hood, or connect over Bluetooth). Device errors (e.g. `400`) pass through |
| `GET /api/store/:collection` | `[{key, value, updated}]` sorted by key (`updated` = epoch ms); `[]` if the collection is empty |
| `GET /api/store/:collection/:key` | The stored JSON value, `404` if missing |
| `PUT /api/store/:collection/:key` | Body = any JSON value (`Content-Type: application/json`, ≤ 2 MB) → the stored value |
| `DELETE /api/store/:collection/:key` | `{ok:true}`, `404` if missing |
| `WS /ws` | `LocalServerMsg` stream (below) |
| `GET /*` | Web UI; unknown paths without a file extension → `index.html` |

Collection and key names: `[A-Za-z0-9][A-Za-z0-9_.-]{0,63}`, no `..` — anything else is `400`.
Errors are always JSON `{error: "..."}`. All `/api` responses are `Cache-Control: no-store`.

**`/ws` messages** (`LocalServerMsg` in `app/shared/src/protocol.ts`): on connect the server sends
`{type:"devices"}` and the last known `{type:"deviceState"}` of every device; then
`devices` on any list change (added, removed, renamed, online / offline / asleep, `bleSeen`, `info.radio`),
`deviceOnline` on online/offline changes, and `deviceState` per device at most 4 Hz (latest wins).

UI → server (`LocalClientMsg`): `{"type":"view","visible":bool,"open":["<device id>",…]}` — send it when
the tab's visibility or the open tank page changes (a hidden tab sends `open: []`). Invalid messages are
ignored; commands go through the proxy. The server combines all UI clients (a client that has not sent a
view yet counts as visible with nothing open) and sets each device's subscription:

| Situation | Device subscription |
|---|---|
| Tank page open in a visible UI | `{hz: 4, awake: true}` — and the tank is woken if asleep (retried every 30 s) |
| Any other awake tank (UI visible or not) | `{hz: 0}` — state only after a change |
| Old firmware (no `info.radio`) | nothing sent: it keeps its default 5 Hz |

## Radio: asleep tanks

A tank whose last `info.radio.mode` is `ble` or `off` turns Wi-Fi off after its awake window. When it
stops answering, the server marks it `online: false, asleep: true` (not offline), keeps its last
`deviceState`, stops polling it and health-checks it only every 60 s. It is online again as soon as it
answers (woken by the server, the panel, a phone, or a `syncH` check-in). Tanks in mode `wifi` and older
firmware without `info.radio` use the plain online / offline behavior.

Health checks (`GET /api/info`) and `hz: 0` subscriptions do not keep a tank awake; an open tank page
(`awake: true`) and any proxied command do. Activity only extends a window that is already open: it never
wakes a sleeping tank (only `op: wake` / `hotspot`, the panel, boot, sync check-ins and peers do).

`info.radio` stays current for the UI's countdown: the server refreshes `info` on the device's `radio` and
`config` events, about 1 s after each proxied command (except `GET /api/info` / `/api/state`), and on
every asleep / awake change (asleep → `radio.wifi: "off"`, `sleepInS: -1`), and re-sends `devices` when
it changed.

## BLE bridge (Linux)

The bridge uses BlueZ over D-Bus through the optional npm package [`node-ble`](https://github.com/chrvadala/node-ble)
(pure JavaScript, no native build, no root). It scans for advertisements named `AquaLight-XXXXXX` and
matches them to known devices by the last 3 bytes of `info.mac` — no connection needed. The advertisement
carries no status, so the scan gives presence only: `KnownDevice.bleSeen` = seen in the last 2 minutes.
It connects only to wake a tank (`cmd` write `{"type":"radio","op":"wake"}`), one connection at a time,
then disconnects and removes the (unpaired) tank from BlueZ's device cache again.

BlueZ device discovery is an active LE scan (the name is in the scan response), and every scan request
makes each tank transmit a scan response. So the bridge does not scan all the time:

| When | Scan |
|---|---|
| Background | bursts of 10 s every 100 s; a tank found in a burst stays `bleSeen` for 2 min |
| Before a wake connection, if the tank is not in BlueZ's device cache | on-demand scan until it is found (max 12 s) |

Between bursts the tanks hear nothing from the server.

It fails soft: on macOS / Windows, without `node-ble`, without an adapter, or without D-Bus permission it
logs one line and the server runs without it (wake requests then answer `503 asleep`). When the adapter is
missing or powered off it tries again every minute. Simulated tanks always have an in-process bridge
(unless `AQUALIGHT_BLE=0`).

Permissions: most desktop distributions (Fedora, Ubuntu) let the logged-in user use BlueZ already. On a
headless box where the server runs as a service user, allow that user to talk to `org.bluez` with a D-Bus
policy file (see the `node-ble` README, "Provide permissions") — do not run the server as root.
Check with `bluetoothctl show` (`Powered: yes`); `rfkill unblock bluetooth` if it is soft-blocked.

**Caching of the UI:** `index.html`, `ngsw-worker.js`, `ngsw.json`, `safety-worker.js`,
`manifest.webmanifest` → `no-cache`; hashed bundles (`main-AB12CD34.js`) → `immutable` for 1 year;
other assets → 1 hour. If the build is missing, `GET /` returns a short page explaining how to build it.

## Data directory (`~/.aqualight/`)

```
devices.json              known real devices (mdns / udp / manual); simulators are not saved
store/<collection>/<key>.json
sim/<device-id>.json      simulator config, schedule, scenes and runtime state
```

All writes are atomic (temp file + rename).

## Simulated brains

`SIM_DEVICES=N` starts N real HTTP + WebSocket servers on `127.0.0.1:8801…`, registered with
`source: "sim"` and `model: "aqualight-sim"`. Built-in tanks (then repeated with `#2`, `#3`…):

| # | Id | Name | Strips |
|---|---|---|---|
| 0 | `al-02a15e000001` | Living room reef 48in | white, RGB, 2× RGBW (module 0) + RGBWW (module 1) |
| 1 | `al-02a15e000002` | Office nano 18in | RGBW 18", RGB 18" |
| 2 | `al-02a15e000003` | Bedroom planted 36in | 2× white, RGB |
| 3 | `al-02a15e000004` | Frag tank 24in | 2× RGBW |

Each sim implements every device endpoint in `docs/PROTOCOL.md` (`info`, `state`, `config`,
`schedule`, `scenes`, `time`, `wifi` (no-op), `identify` (3 blinks), `reboot` (≈1.5 s of `503`),
`GET /` status page) with the firmware's validation limits and 32 KB body cap, plus WS `/ws`
(`info`, state push at 5 Hz, `subscribe` 0–20 Hz with `awake`, `ack` per command, `event`s for schedule /
config / thermal / button / radio / drive), plus `GET/POST /api/radio`.

- **Engine** — the shared `Engine`: `tick()` every `cfg.tickMs`, `frame()` at `frameHz` clamped to 20–50 Hz.
- **Clock** — this PC's clock (plus the offset from `POST /api/time`). Time of day comes from the
  device config's POSIX `tz`; new sims get a TZ string generated from the PC's zone, so they follow local time.
- **Temperatures** — fake LM75 per present module: first-order model (τ = 60 s) toward
  24 °C + 0.55 °C per watt of LED load on that board; feeds the engine's thermal derating.
- **Scenes / panel** — 4 default scenes (Daylight, Actinic, Sunset, Moonlight); `PUT /api/scenes`
  replaces them. A `scene` patch applies `{static: scene.strips, staticEffect: scene.effect, mode: "static"}`
  and sets `sceneIndex`; app commands set `lastChange: "app"`. Front panel emulation:
  `POST /api/devices/:id/sim/button` on the local server (or `POST /api/sim/button` on the sim itself)
  with `{button: "power"|"mode"|"up"|"down", long?: boolean}` applies the panel map from PROTOCOL.md
  and sets `lastChange: "panel"`.
- **Driver rev F** — sim 0 ("Living room reef 48in") has rev F drivers (`kind: "regulated"`), the others rev E
  (`kind: "fixed"`). Per module: `config.drive` target (auto 12.0 V / manual `setV`), ramp 0.1 V per 100 ms,
  under-voltage below 9 V (outputs off, back on at ≥ 9.5 V), current limit = the rail sags; telemetry `power`
  with input `SIM_VIN` (default 15 V, change it live with `POST /api/sim/vin`), ~95 % efficiency + 0.35 W losses,
  currents from the duties and the LED voltage model. The engine gets the rail voltage (color balance, watts).
  Model: `src/sim/drive-sim.ts`.
- **Strip position** — every sim strip has `position` (0 = front), White → RGB → RGBW front → RGBW back
  on the 48" tank. `PUT /api/config` keeps given positions (must be unique, 0..n-1, else `400`) and gives
  strips without one the free positions in id order.
- **Radio** — `config.radio` is validated like the firmware: numbers clamp (`awakeMin` 1..120,
  `syncH` 0..168, `bleIntervalS` 1..10, request `min` 1..120); strings and enums are `400` with the field
  path (`sharedSsid` 1..32 bytes UTF-8, `sharedPass` empty or 8..63 printable ASCII and required for `shared`). Sims default to mode `wifi` so the demo stays live; `SIM_RADIO=ble` starts them
  like real tanks. In `ble` / `off` a sim's "Wi-Fi" sleeps after the awake window (`SIM_AWAKE_S`, else
  `awakeMin`): its HTTP server then drops every connection, so the local server sees it exactly like a
  sleeping tank. Its BLE side is emulated in-process (advertising while mode `ble`, `cmd` commands, compact
  `state`), used by the simulator BLE bridge. Try it: `SIM_RADIO=ble SIM_AWAKE_S=20 npm start`.
- **Persistence** — config, schedule, scenes and state survive restarts (`sim/<id>.json`).
  Delete the file to reset a sim. Sim files saved before the radio policy get radio mode `wifi`.

## Adding a real brain manually

If mDNS and broadcast are blocked (guest Wi-Fi, VLANs), add it by IP:

```sh
curl -X POST localhost:8787/api/devices -H 'content-type: application/json' -d '{"url":"192.168.1.40"}'
```

The device is saved to `devices.json` and health-checked from then on. When discovery later finds the
same device id at a new address, the URL is updated.

## Code layout

```
src/
  main.ts            entry: config, start, graceful shutdown (SIGINT / SIGTERM)
  server.ts          wiring: registry, discovery, sims, HTTP app, UI WebSocket
  config.ts          environment variables
  devices/           registry (health check, asleep, wake, persistence), live link (WS / poll fallback),
                     view.ts (UI views -> subscription policy)
  ble/               BLE bridge interface, BlueZ implementation (node-ble), simulator bridge, GATT helpers
  discovery/         mDNS browse, UDP probe + reply parsing (+ device-side responder for tests)
  sim/               simulated brain, profiles, POSIX TZ, request validation
  store/             JSON file store
  http/              Express app, proxy, store routes, static UI, UI WebSocket
test/                vitest: store, proxy + server, sim API end-to-end, discovery parsing, static,
                     radio (validation, view policy, asleep detection, wake via the sim bridge, 503 without one),
                     bluez (burst / on-demand scanning against a fake node-ble)
```

## Desktop packaging (later)

The server is one Node process with no native modules and no build step (`node-ble` is optional and pure JS), so a Tauri or Wails shell
can run it as a **sidecar** (bundle Node + `app/server` + `app/shared` + the built web UI), start it on
a free `PORT` with `HOST=127.0.0.1`, wait for `GET /api/devices`, and point the webview at it.
Stop it with SIGTERM — it closes sockets, stops the sims and saves their state.
