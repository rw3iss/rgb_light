# Loads, operating limits and scaling

## How the load is estimated

12 V strips wire their LEDs in groups of 3 in series; each group draws ~20 mA per color die at 100 %.

```
current per channel (A) = ceil(LEDs / 3) × 0.020        LEDs = length (in) × LEDs per inch
```

This is `estimateChannelCurrentA()` in `app/shared/src/engine.ts`; the app's hardware-config page shows it live.
Measure your real strips once (clamp meter or bench supply at 100 % on one channel) and enter the measured value
in the strip's `fullCurrentA` — the firmware's power budget and the app's load view use it.

## Default hood (4 × 48 in, front → back)

| Position | Strip | Connector | LEDs | Per channel | Channels | Strip total | Watts |
|---|---|---|---|---|---|---|---|
| 0 (front) | White (3528, 1 / in) | A (+12V, W) | 48 | 0.32 A | 1 | 0.32 A | 3.8 W |
| 1 | RGB (5050, 1 / in) | B | 48 | 0.32 A | 3 | 0.96 A | 11.5 W |
| 2 | RGBW front (5050, 2 / in) | C | 96 | 0.64 A | 4 | 2.56 A | 30.7 W |
| 3 (back) | RGBW back (5050, 2 / in) | D | 96 | 0.64 A | 4 | 2.56 A | 30.7 W |
| | **Total (all channels 100 %)** | | | | | **6.4 A** | **77 W** |

If your "dual" strip is an RGB chip plus a separate white chip side by side (not 4-in-1 RGBW chips), each
channel has half as many LEDs: 0.32 A per channel, 1.28 A per strip.

| Hood length | Total at 100 % (same mix) | Supply |
|---|---|---|
| 18 in | 2.4 A / 29 W | 12 V 5 A brick |
| 24 in | 3.2 A / 38 W | 12 V 5 A brick |
| 36 in | 4.8 A / 58 W | 12 V 8 A (Mean Well LRS-100-12) |
| 48 in | 6.4 A / 77 W | Mean Well LRS-100-12 (8.5 A, 75 % loaded at 100 % output) or LRS-150-12 for headroom |

A real day program rarely runs every channel at 100 %; set `powerBudgetW` to cap the worst case anyway.

### Plug-in supply options (48 in hood, ≤ 80 W, barrel plug)

| Supply | Rating | Plug | Notes |
|---|---|---|---|
| Mean Well GST90A12-P1M | 12 V 6.67 A, 80 W | 5.5 × 2.5 mm | Best quality pick, ~$28–31 (Jameco, CDI). Level VI. AC cord sold separately. Set `powerBudgetW` = 72 W. |
| LEDwholesalers 3224-12VR2 | 12 V 8 A, 96 W | 5.5 × 2.5 mm (+ 2.1 mm adapter) | UL listed, 1-year warranty, thermal/overload/short protection. |
| ALITOVE ALT-1208 | 12 V 8 A, 96 W | 5.5 × 2.5 mm or 2.1 mm (check listing) | Cheapest; ~4.4★ (424 ratings). Maker says ≤ 80 % load (76 W). Some reports of voltage sag. |
| UltraPoE PS-DC8000DU | 12 V 8 A, 96 W | 5.5 × 2.5 mm | UL listed, Level VI. |

A 5.5 mm barrel carries 6–7 A only with a jack rated for it: use a panel jack rated ≥ 8 A (or cut the plug
and fit the hood's locking connector). Building our own 120 V → 12 V supply is not worth it: about
$20–30 per unit in parts + assembly at small quantity, no UL listing, and mains-voltage safety risk.

## Operating limits (rev A driver module)

| Item | Limit | Set by |
|---|---|---|
| Supply voltage | 12 V nominal, 10.8–14 V (TVS clamps above ~16.7 V) | SMBJ15A, AMS1117 15 V max |
| Per channel | **2 A continuous**, 3 A short peak | AO3400A in SOT-23 (≈ 0.16–0.2 W at 2 A), 1.5 mm drain track |
| Per strip terminal | 6 A on pin 1 (+12 V) | 3.5 mm terminal (8 A typ.) + pour |
| Per driver module | **10 A** (fuse F1) | Board copper (1 oz pours), 5.08 mm input terminal |
| Driver temperature | Outputs derate from 70 °C, off at 85 °C | LM75B + `thermalDerateC` |
| PWM | 12-bit, ~1.5 kHz | PCA9685 (max 1526 Hz) |
| Modules per brain | 4 (addresses 0x40–0x43) | 2 address jumpers |
| Bus cable | ~2 m total at 100 kHz, ~0.5 m at 400 kHz | I2C with 2.2 k pull-ups |
| Brain supply | 1.1 A polyfuse on its 12 V input (it draws ~0.1 A) | |
| Render rate | 50 Hz with 1–2 modules at 400 kHz; ~25 Hz with 4 modules at 100 kHz | 64 data bytes per module frame |

## Scaling: what to change

### Longer or denser strips (more current)

1. Compute the new per-channel current. Keep it **≤ 2 A** per channel.
   - 1 LED / in: ≤ 2 A → up to ~300 in per channel. 2 LEDs / in: up to ~150 in.
2. Strip terminal pin 1 carries the sum of that strip's channels: keep ≤ 6 A.
3. Sum all strips on the module: keep ≤ 10 A, and size **F1** to 1.25 × the real load (5, 7.5, 10 or 15 A ATM).
   Above 10 A, order the board with **2 oz copper** and use 14 AWG to J1; better: split the strips over two driver modules.
4. Wire gauge from the driver to a strip: ≤ 3 A → 22 AWG, ≤ 6 A → 18 AWG; supply to J1: ≤ 10 A → 16 AWG.
5. Strips longer than ~5 m (200 in) drop voltage at the far end: feed +12 V at both ends.
6. Supply: ≥ 1.25 × total load.
7. Firmware / app: set the strip's `lengthIn`, `ledsPerIn` and (best) the measured `fullCurrentA`; set
   `powerBudgetW` below the supply rating (e.g. 90 W on a 150 W supply).
8. More than 2 A on one channel: rev A cannot do it safely. Options: an external MOSFET module per channel
   driven from the strip terminal, or a rev B driver with DPAK/PowerPAK MOSFETs (e.g. AOD514, 5 V gate driver).

### Shorter strips or fewer strips

Nothing to change in hardware. In the app (hardware config) set the strip lengths (load estimate) or disable
unused strips (`enabled: false`). A smaller supply and fuse are fine (fuse = 1.25 × load).

### More strips (more than 4 per hood, or 2 hoods on one brain)

Add driver modules: set JP1/JP2 for address 1–3, daisy-chain BUS OUT → BUS IN, give each module its own
12 V feed (each has its own fuse). In the strip config, channels on module *m* are `16·m + n`.
Up to 4 modules = 16 strips per brain. Keep the bus cable short (or set `i2cHz` to 100000).

### Different strip types on a connector

All terminals are the same 5-pin (+12 V, R, G, B, W). Set the strip `type` and `channels`:

| Type | Channels (connector k, module m) |
|---|---|
| white | `[16m + 4k + 3]` (W pin) |
| rgb | `[16m + 4k, +1, +2]` |
| rgbw | `[16m + 4k, +1, +2, +3]` |
| rgbww (5 ch) | R, G, B, W on connector k + WW on a free pin of another connector |

### Center brace gap

A tank with a center brace: cut each strip into two halves (at the cut marks). The driver cable goes to the start
of the left half only; at the gap, short jumpers bridge the left half's end pads to the right half's start pads,
line to line (+12V→+12V, R→R, G→G, B→B, W→W). This is the normal way to extend a strip: no wires run from the
driver to the center, and the halves share the same bus lines. Do not wire + of one half to a color line of the
other (true series needs 24 V). Jumpers 20–22 AWG, ≤ 4 in. The LED count (and the load) is the lit total of
both halves; enter it in the app. See `enclosure/README.md`.
