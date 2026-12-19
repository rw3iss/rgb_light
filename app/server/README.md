# AquaLight local server

A single Node 24 process that sits between the web UI and the AquaLight brains on your LAN:

- **Discovery** — mDNS browse for `_aqualight._tcp`, a UDP broadcast probe (`AQUALIGHT?` → port 41234)
  every 30 s and on `POST /api/discover`, plus manual devices. Every known device is health-checked
  (`GET /api/info`) every 10 s and marked online / offline.
- **Live state** — one WebSocket per online device (`ws://<device>/ws`, reconnect with backoff
  1 s → 30 s). While the socket is down it polls `GET /api/state` at 2 Hz. States fan out to UI
  clients on `/ws` at most 4 Hz per device.
- **Proxy** — `ANY /api/devices/:id/api/*` forwards method, query and body to the device (5 s timeout).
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
| `LOG_QUIET` | — | `1` silences logs (tests) |

## HTTP API

| Method + path | Result |
|---|---|
| `GET /api/devices` | `KnownDevice[]` (real + simulated), sorted by name |
| `POST /api/devices` `{url}` | Add a device manually (`"192.168.1.40"` or `"http://192.168.1.40"`). `201` + `KnownDevice`, `502` if no AquaLight answers at that URL |
| `DELETE /api/devices/:id` | Forget a device (`404` if unknown) |
| `POST /api/discover` | Run an mDNS query + UDP probe + health check now → `202 {ok:true}` |
| `POST /api/devices/:id/sim/button` | Simulated devices only: `{button, long?}` front-panel press → `DeviceState` (`404` for real devices) |
| `ANY /api/devices/:id/api/*` | Proxy to the device. `404 {error}` unknown device, `502 {error}` offline / unreachable / timeout. Device errors (e.g. `400`) pass through |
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
`devices` on any list change (added, removed, renamed, online/offline), `deviceOnline` on
online/offline changes, and `deviceState` per device at most 4 Hz (latest wins). The server ignores
messages from UI clients — send commands through the proxy.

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
(`info`, state push at 5 Hz, `subscribe` 1–20 Hz, `ack` per command, `event`s for schedule /
config / thermal / button).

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
- **Strip position** — every sim strip has `position` (0 = front), White → RGB → RGBW front → RGBW back
  on the 48" tank. `PUT /api/config` keeps given positions (must be unique, 0..n-1, else `400`) and gives
  strips without one the free positions in id order.
- **Persistence** — config, schedule, scenes and state survive restarts (`sim/<id>.json`).
  Delete the file to reset a sim.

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
  devices/           registry (health check, persistence) + live link (WS / poll fallback)
  discovery/         mDNS browse, UDP probe + reply parsing (+ device-side responder for tests)
  sim/               simulated brain, profiles, POSIX TZ, request validation
  store/             JSON file store
  http/              Express app, proxy, store routes, static UI, UI WebSocket
test/                vitest: store, proxy + server, sim API end-to-end, discovery parsing, static
```

## Desktop packaging (later)

The server is one Node process with no native modules and no build step, so a Tauri or Wails shell
can run it as a **sidecar** (bundle Node + `app/server` + `app/shared` + the built web UI), start it on
a free `PORT` with `HOST=127.0.0.1`, wait for `GET /api/devices`, and point the webview at it.
Stop it with SIGTERM — it closes sockets, stops the sims and saves their state.
