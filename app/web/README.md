# AquaLight web (`aqualight-web`)

Control app for AquaLight aquarium LED panels. Angular 22 (standalone components, signals,
zoneless, SCSS), three.js for the live 3D tanks, IndexedDB (`idb`) for offline storage and an
installable PWA (`@angular/service-worker`).

![Tanks dashboard](../../docs/images/dashboard.png)

## Features

| Page | What it does |
|---|---|
| **Tanks** (`/`) | One card per tank, each with a live 3D view: glass tank, water tinted by the light, light cones and god rays, sand caustics, plants, rocks and swimming fish, and a light bar per strip in that strip's **current** color, front to back by `position`. Also shows online state, **radio status chips** with a **Wake** button (see Radio), device time, mode, active panel scene, a **"Changed on the panel"** badge when the last change came from the enclosure buttons (`lastChange: 'panel'`), schedule name, watts, a power switch and a master slider. Buttons switch all tanks on or off. |
| **Tank** (`/tank/:id`) | Large 3D view and live controls (power, mode, master, effects and level, static color and intensity per strip with W/WW sliders for the strip type, **Color set** menu that applies a saved set to all strips at once, **Save color set** with a name (a replace confirmation opens when the name exists), static effect, front-panel scenes). **Preview** scrubber with play at 1×/60×/600×/3600× (runs locally with the shared engine, or on the tank with **Preview on device**). **Day timeline editor**, a draft that is saved automatically with a diff indicator, and **Publish to tank**. **Panel** tab: the ≤ 8 **panel scenes** the enclosure's MODE button steps through (add from library scenes or the current colors, rename, reorder, **Publish scenes** = `PUT /api/scenes`, **Show** = `{scene: i}`), plus a virtual 4-button front panel (POWER, MODE, UP, DOWN; hold 1.5 s for a long press) for simulated tanks. **Clock & device** tab: tank time vs PC time and **Sync time** (epoch + POSIX TZ). **Hardware** tab: strip list (front→back order, connector, type, channels, length, LED density, max duty) and load calculation (rev F: at the measured strip voltage), plus the **Strip power** section (see Strip power), the **Radio** section (see Radio) and the **Panel LEDs** section (see Panel LEDs). The header shows the radio status and actions. |
| **Program** (`/program/:id`) | The same editor for a "My programs" entry, against the strip config saved with it. Changes are saved to the library. |
| **Library** (`/library`) | Built-in day programs, scenes and effect presets. Each one adapts to the target tank's strip types. **Apply to tank** opens the editor with the preset as a draft. **Duplicate to mine** copies it into "My programs", where you can edit, rename and delete it. **Color sets** tab: your saved static looks for all strips. **Apply to tank** / **Apply to all** show a set at once (static mode), **Start a schedule** opens the tank editor with an all-day draft from the set's colors; rename and delete. |
| **Settings** (`/settings`) | Server URL override, offline mode, add a device by URL, network scan, Web Bluetooth connect and Wi-Fi provisioning, JSON export/import, dark/light theme. |

Screenshots: [tank editor](../../docs/images/tank-editor.png) · [panel](../../docs/images/panel.png) ·
[timeline](../../docs/images/timeline.png) · [library](../../docs/images/library.png) ·
[hardware](../../docs/images/hardware-config.png) · [settings](../../docs/images/settings.png)

## Commands

```bash
npm install
npm start            # ng serve on http://localhost:4200, proxies /api and /ws to http://localhost:8787 (proxy.conf.json)
npm run build        # production build -> dist/aqualight-web/browser (app/server serves this folder)
npm test             # Vitest unit tests (ng test --watch=false)
npm run serve:dist   # serve the production build on :4300 with SPA fallback (no API: demo mode)
```

When no local server is running, the app runs in **demo mode** (see below), so `npm start`
works without the server.

## Architecture

```
src/app/
  core/                      services + pure logic (no UI)
    shared.ts                re-export of app/shared/src/{protocol,engine}.ts (tsconfig path @aqualight/shared/*)
    server-api.service.ts    ServerApi: typed REST client for the local server and the device proxy
    live.service.ts          LiveService: WS /ws (LocalServerMsg in, LocalClientMsg out), reconnects with backoff
    view-sync.service.ts     ViewSync: sends {type:'view', visible, open} to the server
    radio.ts                 radio config defaults / validation, status chips, actions, view message (pure)
    panel-leds.ts            panel LED config defaults / validation, night window text (pure)
    drive.ts                 rev F drive config defaults / validation, driver kind, telemetry text (pure)
    device-store.service.ts  DeviceStore: signal store of every tank; sends each command over that device's transport
    connection.service.ts    online vs demo mode, background probe, store sync on connect
    persistence.service.ts   IndexedDB collections (programs, drafts, settings, colorSets) + two-way server sync
    sync.ts                  pure last-write-wins merge + server response normalization
    demo-simulator.service.ts  DemoSimulator: 2 in-browser tanks running the shared Engine
    transport/               DeviceTransport interface; HttpTransport, BleTransport (DemoSimulator implements it too)
    tz.ts                    IANA -> POSIX TZ mapping + validation
    strip-order.ts           front→back order (StripConfig.position), reorder helpers, connector labels
    color.ts, view-utils.ts  strip emission colors (via engine toChannels), formatting helpers
  scene/                     TankRendererService (ONE shared WebGLRenderer) + TankScene + <al-tank-view>
  editor/                    <al-timeline-editor>, key/window inspectors, keyframe-ops.ts (pure edits)
  library/                   presets.ts (data), adapt.ts (preset -> strip types), color-sets.ts (capture / match / apply), LibraryStore, LibraryPage
  ui/                        <al-color-editor>, <al-slider-field>, ConfirmService + <al-confirm-host> (modal, replaces window.confirm), <al-radio-status>
  pages/                     dashboard, tank (editor page, live controls, panel tab, clock, hardware, radio settings, panel LED settings, load.ts, diff.ts), settings
```

- **One WebGL context.** `TankRendererService` owns a single offscreen `WebGLRenderer`. Each
  `<al-tank-view>` registers a target. One `requestAnimationFrame` loop renders each visible
  view and copies the image into the view's own 2D canvas. An IntersectionObserver skips views
  that are off screen, nothing renders while the tab is hidden, and cards drop to ~30 fps when
  more than 3 are visible. This stays below the browser's WebGL context limit, and scrolling
  and the view transition from card to detail need no special handling.
- **Colors on screen = colors on the strips.** The 3D view and the timeline gradients show what
  a strip physically emits (`emittedRgb` → the engine's `toChannels`). A white-only strip
  therefore never shows blue.
- **Preview.** The local preview samples `previewAt(draft, strip, tod, t)` every frame (draft
  plus effects, scaled by master). **Preview on device** sends
  `{preview:{tod, speed, timeoutS:600}}` and stops with `{preview:null}`. The device previews
  its **published** schedule.
- **Publish** = `PUT /api/devices/:id/api/schedule` only. The mode does not change; a tank in Static or Off mode shows a note to select Schedule. Live controls need no publish.
  After that the draft is removed.
- The 3D views and card swatches show `strips[].current` × master (0 when power is off), so the master slider and power switch change them at once.
- **Color sets** (`library/color-sets.ts`). A set stores, per enabled strip: id, front→back
  position, type, name, color and intensity, plus the static effect when the tank was in static
  mode (`effect: null` otherwise, so applying it keeps the tank's effect). Applying sends
  `{mode:'static', static:[all enabled strips], staticEffect?}`. Strips match by type and order:
  the k-th strip of a type gets the k-th set strip of that type; with no same-type strip it uses
  the set strip at the same position and converts the color (W mixes into RGB, RGB becomes a W
  level). Names are unique (trimmed, case-insensitive); saving over a name replaces that set.
- **Strip order** (`core/strip-order.ts`). `StripConfig.position` is the physical front (0, viewer side) to back mounting order. It does not depend on the connector, and when it is missing the strip id is used. The timeline rows, the static-color list, the hardware list and the 3D light bars (labeled "1. White", "2. RGB", … in the large view) all follow it. You can reorder strips in two places: drag ⠿ or use the ▲▼ buttons (keyboard) on the timeline rows and in the hardware list. A reorder rewrites `position` 0..n-1 and becomes a pending config edit ("Strip order changed · Save config" → `PUT config`). The connector is computed from the first channel, `floor((ch % 16) / 4)`, and shown as "Conn A–D". All 4 connectors are universal 5-pin (+12 V R G B W), so any strip type fits any connector; a white-only strip uses +12 V and W.
- **Front panel.** The simulated panel calls `POST /api/devices/:id/sim/button {button, long}` on the server (`sim` devices) or `DemoSimulator.pressButton` in demo mode. Both use the button map from docs/PROTOCOL.md. For real brains the tab shows only the stored scenes and the `lastChange` state.
- **Live controls → device.** Each control sends a `StatePatch` (`POST /api/devices/:id/api/state`, or `engine.patch` in demo mode) through `DeviceStore.patchState`. Sliders send throttled patches: the first one at once, then at most one every 100 ms while dragging (`Throttler`). The store applies the patch to the UI at once and keeps it on top of incoming live states for 1 s (`HOLD_MS`), so a live state that is already out of date cannot move a slider or switch back. Static colors follow `core/static-patch.ts`:
  - The **Static** button fills in a missing static color for each strip from what that strip shows now.
  - A color change on a tank that is not fully static yet sends every strip. Without this, the engine would switch to static and turn the other strips black.
  - Any live change ends the local preview, so the 3D view shows the real tank.
- **Auto-rotate.** Settings → "Auto-rotate 3D tanks" (stored in the browser) sets the slow camera orbit for the dashboard cards and the tank view. The ⟳ button on the large tank view overrides it for that view. When rotation is off the camera holds still; dragging still rotates the large view.
- **Load calculation** (`pages/tank/load.ts`). The worst case per channel is
  `fullCurrentA × maxDuty`. `fullCurrentA` comes from `estimateChannelCurrentA(length, LEDs/in)`:
  12 V strips with 3 LEDs per group and 20 mA per group. The page warns when a channel is over
  2 A, when the board is over its 10 A fuse, when the total is over the power budget, and when
  two strips use the same channel.

## Panel LEDs

**Panel LEDs** section (tank page, Hardware tab, below Radio; **Save panel LEDs** writes `DeviceConfig.panelLeds` with
`PUT config`, docs/PROTOCOL.md "Panel LEDs"). A tank without `config.panelLeds` uses `PANEL_LED_DEFAULTS`.
Pure logic: `core/panel-leds.ts`.

| Mode | Extra fields shown |
|---|---|
| Always on (default) | — |
| Only after a button press | Stay on for 2..60 s |
| Dim at night | Night brightness 1..100 %, From / To hour (local, wraps midnight; same hour = all day) |
| Always off | — |

## Radio

Tanks keep their radio as quiet as possible (docs/PROTOCOL.md "Radio"). A tank without
`config.radio` uses `RADIO_DEFAULTS` (Bluetooth mode). Pure logic: `core/radio.ts`.

- **Radio section** (tank page, Hardware tab, **Save radio** writes `DeviceConfig.radio` with `PUT config`):
  - When idle: **Bluetooth — quiet** (default) / **Wi-Fi always on** / **Off — panel wake only**.
  - Network: **Home Wi-Fi** / **Shared AquaLight network**. Shared shows the name and password
    (1..32 bytes / 8..63 printable ASCII) and **Apply network settings to all tanks**: after a confirmation, it copies
    network, name and password into the config of every other online or asleep tank (not BLE links: they cannot read config).
  - Hotspot: **Automatic** / **Only on request**. Awake window (1..120 min), sync check-in (0..168 h, 0 = never), Bluetooth advertising interval
    (1..10 s, default 2; presence only, no data), low transmit power (Wi-Fi and Bluetooth).
- **Status chips** (`<al-radio-status>`, from `KnownDevice.asleep` / `bleSeen` and `DeviceInfo.radio`):

  | Chip | When |
  |---|---|
  | Asleep · Bluetooth / Asleep · radio off | `asleep` (Wi-Fi sleeps by policy). The card keeps the last state, dimmed, and is not "offline". |
  | Wi-Fi / Shared net (· sleeps in m:ss) | `wifi: station`; the countdown runs from `sleepInS` when awake by request |
  | Hotspot / Shared-net host (· N joined) | `wifi: hotspot` / `host` |
  | Bluetooth / Radio off | awake info, Wi-Fi off |
  | BLE seen | the server's BLE bridge saw the tank in the last 2 min |

- **Actions** (`DeviceStore.radio` → `DeviceTransport.radio`): **Wake**, **Open hotspot**, **Sleep now**.
  HTTP: `POST /api/devices/:id/wake {op, min?}` (35 s timeout). BLE: `{"type":"radio",op}` on `cmd`. Demo: simulated.
  Proxy requests use a 25 s timeout because the server may wake the tank first. A `503 {"error":"asleep","detail"}`
  shows the detail as the toast / inline message.
- **View messages** (`core/view-sync.service.ts`): on every WS connect, tab visibility change and route change the
  app sends `{type:'view', visible, open}` on `/ws`. `open` is the tank of the open `/tank/:id` page while the tab is
  visible, so the server keeps that tank awake and lets the others sleep. The dashboard never loads config of an asleep tank.
- An asleep tank keeps its 3D shape: the last config is cached in localStorage (`aqualight.configCache.<id>`) and reloaded when the tank is awake.
- **Demo tanks** use radio mode `wifi` and report `info.radio`; their radio settings are saved and requests are simulated.

## Offline and sync

| Situation | Behavior |
|---|---|
| Server reachable (`GET /api/devices` OK) | **Online**: device list and state come from `WS /ws`. Commands go through the server proxy. IndexedDB syncs with `/api/store/:collection/:key`. |
| Server not reachable, or **Offline mode** on | **Demo mode** with a banner. Two simulated tanks (`Living Room Reef 48"`, `Office Planted 36"`) run the shared `Engine` in the browser. Everything works: dashboard, editor, preview, publish, clock sync (the planted tank's clock starts 3 min off), hardware config, strip power (the reef has a rev F driver with readings, the planted tank rev E), panel scenes and the virtual front panel. Their config and schedule are kept in `localStorage`. |
| In demo mode | The app keeps checking for the server (15 s, doubling up to 2 min). When the server answers, the app switches to online without a reload. |

- **Storage.** IndexedDB database `aqualight` (version 2) has four stores: `programs`, `drafts`,
  `settings`, `colorSets`. Every record is `{key, updatedAt, deleted?, value}`. Deletes are tombstones so
  that they also sync.
- **Sync** (`sync.ts`, `mergeCollections`) is last-write-wins on `updatedAt`. On a tie the local
  copy is kept. It runs when the app connects and on **Sync now**. While the server is
  reachable, each local write is also sent to the server at once.
- Settings are kept in `localStorage` and copied to `settings/web`. Only `theme` and the
  manually added device URLs come back from the server; the server URL and offline mode stay
  per browser.
- **Export/import** (Settings) writes or reads all collections as JSON. On import, newer
  records win.
- **PWA.** `ngsw-config.json` prefetches the app shell and all JS chunks (including the
  three.js chunk), so the app loads offline after the first visit. When a new build is
  deployed, a "new version ready · Reload" notice appears.

## How presets adapt to strip types

Presets (`library/presets.ts`) describe a **look**, not channel values:
`{rgb:[r,g,b], white, warm, i}` (linear 0..1) per keyframe. `adaptPreset(preset, config)`
(`library/adapt.ts`) maps the look onto each enabled strip:

| Strip type | Mapping |
|---|---|
| `white` | `W = white + warm + luminance(rgb)`. The strip follows the day curve and mostly goes off for deep-blue night looks. |
| `rgb` | White and warm are added into RGB with the W / WW display tints. This gives the closest RGB mix. |
| `rgbw` | The white part of the emitted color goes to **W**. The remaining chroma stays in RGB (warm is added into RGB first). |
| `rgbww` | Cool white goes to **W**, warm goes to **WW**, and chroma stays in RGB. |

Strip roles: a strip named "back" or "rear" (or in the back half by `position`) gets more
actinic blue/violet. A strip named "front" gets a little more white (`backActinic`, default
0.3). Effect windows can target one role. Results are clamped, rounded to 4 decimals, sorted,
and kept within `MAX_KEYS_PER_STRIP` and `MAX_EFFECT_WINDOWS`. Effect presets are added as an
all-day window (`applyEffectToSchedule`). Scene presets can also be stored on the tank as
front-panel scenes (`presetToScene`).

## Adding a preset or an effect

1. **Preset.** Add an entry to `PROGRAMS`, `SCENES` or `EFFECTS` in `library/presets.ts`. Use
   the helpers `h(hh, mm)`, `look(r, g, b, white, warm, i)` and `fx(type, {...})`. The id must
   be unique and must not change later, because drafts and user programs refer to it. The
   `adapt.spec.ts` tests check every preset against 5 strip configs, so run `npm test`.
2. **Effect type.** An effect is engine math, so it starts in `app/shared/src/engine.ts`
   (`effectMod`) and the firmware port (see the header of that file). Then add the type to
   `EFFECT_TYPES` in `editor/window-inspector.ts` and `EFFECT_COLORS` in
   `editor/timeline-editor.ts`. The preview, the 3D view and the timeline pick it up from the
   engine.

## Web Bluetooth

`BleTransport` (`core/transport/ble-transport.service.ts`) implements the same
`DeviceTransport` as HTTP and the demo simulator. Settings → **Connect via Bluetooth** (Chrome
or Edge, HTTPS or localhost):

- Filters on service `6e0a0001-…` or the name prefix `AquaLight-`. It reads `info`, subscribes
  to `state` notifications (compact `{p,m,b,e,tod,c}`, which `expandCompactState` expands) and
  writes `ClientMsg` JSON to `cmd`.
- Schedule, config and scene uploads use chunked `{"type":"put","path",seq,last,chunk≤400}`
  messages (`chunkPut`). Wi-Fi provisioning sends `{"type":"wifi","data":{ssid,pass}}`.
- BLE has no way to read config or the schedule. The editor uses a default config sized from
  the state, and remembers the last schedule published in the session.
- The connected tank appears on the dashboard with source `ble`.

## Tests

`npm test` runs Vitest through `ng test`. The tests cover: preset adaptation to each strip
type (`library/adapt.spec.ts`), timeline keyframe and effect-window edit operations
(`editor/keyframe-ops.spec.ts`, `editor/timeline-editor.spec.ts`), POSIX TZ mapping
(`core/tz.spec.ts`), sync merge (`core/sync.spec.ts`), load calculation
(`pages/tank/load.spec.ts`), the schedule diff (`pages/tank/diff.spec.ts`) and strip order / connector helpers (`core/strip-order.spec.ts`) and radio validation, status chips, actions, view messages and the radio transports (`core/radio.spec.ts`).

## Strip power (driver rev F)

**Hardware** tab → **Strip power** (`pages/tank/power-settings.*`, logic in `core/drive.ts`). One card per driver:
rev F (`kind: "regulated"`) shows input V / A (and a 12 V / 15 V adapter guess), output V / A and the set voltage,
power in / out, efficiency, board temperature and the status (ramp, fault text); rev E (`kind: "fixed"`, or no
`kind` from older firmware) shows the temperature only. Settings (`config.drive`, saved on their own with
**Save strip power**): **Automatic** (12.0 V) or **Manual voltage** with a 12.0–13.0 V slider (0.1 V steps),
**Expert range** to 13.5 V (sets `maxV`, shows a heat warning), **Automatic color balance** (`colorComp`) and the
**current limit** (1–8 A). With only rev E drivers the settings are greyed and cannot be saved.
