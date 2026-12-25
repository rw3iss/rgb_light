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

All four strips are **1 LED / in** (39/m). The RGBW strips are an RGB chip and a separate white chip side
by side, each 1 / in, so every channel has 48 LEDs per 48 in = 16 groups of 3.

| Position | Strip | Connector | LEDs per channel | Per channel | Channels | Strip total | Watts |
|---|---|---|---|---|---|---|---|
| 0 (front) | White (1 / in) | A (+12V, W) | 48 | 0.32 A | 1 | 0.32 A | 3.8 W |
| 1 | RGB (5050, 1 / in) | B | 48 | 0.32 A | 3 | 0.96 A | 11.5 W |
| 2 | RGBW front (RGB + W, 1 / in each) | C | 48 | 0.32 A | 4 | 1.28 A | 15.4 W |
| 3 (back) | RGBW back (RGB + W, 1 / in each) | D | 48 | 0.32 A | 4 | 1.28 A | 15.4 W |
| | **Total (all 12 channels 100 %)** | | | | | **3.84 A** | **46 W** |

The current hoods do not light the full 48 in: the strips run as **2 × 21 in** (42 LEDs per channel, 14 groups):
0.28 A per channel, **3.36 A / 40 W** for the whole hood at 100 %. In the app, enter the lit length (42 in) or
the LED count of both halves.

A strip with 4-in-1 RGBW chips at 2 / in would double each RGBW channel (0.64 A per 48 in); set
`ledsPerIn` = 2 for it in the app.

| Hood | Lit strip length | Total at 100 % (same mix) | Inline fuse (ATM, 1.25 × load) | Supply |
|---|---|---|---|---|
| 18 in | 12–15 in | 0.96–1.2 A / 12–14 W | 2 A | 12 V 2–3 A brick |
| 24 in | 18–21 in | 1.44–1.68 A / 17–20 W | 2–3 A | 12 V 3 A brick |
| 36 in | 2 × 15 in | 2.4 A / 29 W | 3 A | 12 V 3–5 A brick |
| 48 in | 2 × 21 in | 3.36 A / 40 W | 5 A | 12 V 5 A (Mean Well GST60A12, 60 W) or LRS-75-12 (6 A) |
| 48 in, full 48 in strips | 48 in | 3.84 A / 46 W | 5 A | same |

A real day program rarely runs every channel at 100 %. Set `powerBudgetW` to the full load as a guard, or
lower if the hood's thermal budget says so (see the enclosure README).

### Plug-in supply options (48 in hood, barrel plug)

The 48 in hood needs ≤ 46 W, so a 60 W (5 A) supply is enough; the 80–96 W units below give headroom (for
example a second module later).

| Supply | Rating | Plug | Notes |
|---|---|---|---|
| Mean Well GST60A12-P1J | 12 V 5 A, 60 W | 5.5 × 2.1 mm | Enough for one 48 in hood (77 % at full load). Level VI. Set `powerBudgetW` ≤ 54 W. |
| Mean Well GST90A12-P1M | 12 V 6.67 A, 80 W | 5.5 × 2.5 mm | Best quality pick with headroom, ~$28–31 (Jameco, CDI). Level VI. AC cord sold separately. |
| LEDwholesalers 3224-12VR2 | 12 V 8 A, 96 W | 5.5 × 2.5 mm (+ 2.1 mm adapter) | UL listed, 1-year warranty, thermal/overload/short protection. |
| ALITOVE ALT-1208 | 12 V 8 A, 96 W | 5.5 × 2.5 mm or 2.1 mm (check listing) | Cheapest; ~4.4★ (424 ratings). Maker says ≤ 80 % load (76 W). Some reports of voltage sag. |
| UltraPoE PS-DC8000DU | 12 V 8 A, 96 W | 5.5 × 2.5 mm | UL listed, Level VI. |

At ≤ 4 A a standard 5.5 mm barrel jack is fine; for more, use a panel jack rated for it (or cut the plug
and fit the hood's locking connector). Building our own 120 V → 12 V supply is not worth it: about
$20–30 per unit in parts + assembly at small quantity, no UL listing, and mains-voltage safety risk.

## Operating limits (driver module rev D/E; rev A values in brackets where different)

| Item | Limit | Set by |
|---|---|---|
| Supply voltage | 12 V nominal, 10.8–14 V (TVS clamps above ~16.7 V) | SMBJ15A, AMS1117 15 V max |
| Per channel | **2 A continuous**, 3 A short peak | AO3400A in SOT-23 (≈ 0.16–0.2 W at 2 A), 1.0 mm B.Cu column + 2 vias [1.5 mm drain track] |
| Per strip group | 2 A on each +12 V pin (JST PH, one per hood half; rev B/C: 3 A on the 20 AWG hole), 6 A per long-edge band [6 A on terminal pin 1] | JST PH contact + 24 AWG cable, band pour [3.5 mm terminal] |
| Per driver module | **10 A** (inline ATM fuse in the 12 V lead, rib hood: on the lead; F1 15 A SMD backup) [F1 10 A ATM on board] | Board copper (1 oz pours), 16 AWG on J1 |
| Driver temperature | Outputs derate from 70 °C, off at 85 °C | LM75B + `thermalDerateC` |
| PWM | 12-bit, ~1.5 kHz | PCA9685 (max 1526 Hz) |
| Modules per brain | 4 (addresses 0x40–0x43) | 2 address jumpers |
| Bus cable | ~2 m total at 100 kHz, ~0.5 m at 400 kHz | I2C with 2.2 k pull-ups |
| Brain supply | 1.1 A polyfuse on its 12 V input (it draws ~0.1 A) | |
| Render rate | 50 Hz with 1–2 modules at 400 kHz; ~25 Hz with 4 modules at 100 kHz | 64 data bytes per module frame |

### Rev F drive voltage (firmware behavior)

On rev F drivers the firmware sets the strip rail (`config.drive`, PROTOCOL.md "Drive voltage"): 12.0 V in auto,
12.0–13.0 V manual (13.5 V expert). Strip current rises with the rail: a 3-LED group draws
`20 mA × (V − Vf) / (12 − Vf)` (Vf 9.0 V for W / G / B, 6.0 V for red): at 13.0 V W / G / B draw +33 %, red +17 %.
The load estimates (engine watts, power budget, the app's load table) use the measured rail voltage, so size the
fuse and supply for the highest setpoint you use. Color balance (default on) trims W / G / B back to the 12 V mix,
which also takes most of the extra current away. The regulator limits the strip current to `iLimitA` (default 6 A, maximum 8 A);
input under 9 V switches the strip rail off.

### Rev F input limits (driver15)

| Item | Limit | Set by |
|---|---|---|
| Supply voltage | **9–20 V** (15 V nominal; a 12 V adapter works). TVS conducts above ~26.7 V | SMBJ24A D1, TPS55289 30 V max, HT7533-1 30 V max |
| Strip rail (+VLED) | 12.0–13.5 V, set over I2C; off at power-up until the firmware sets it | TPS55289 U4 (0x75 − i) |
| Strip current | `iLimitA`, default 6 A, max 8 A (5 mΩ sense, 0.1 A/step) | TPS55289 IOUT_LIMIT, 8 A average inductor limit |
| Boost case (12 V in → 13.5 V out) | ≈ 6.5 A out usable; up to ≈ 9.5 A input at 8 A limit | inductor current limit |
| Input current | ≤ 9.5 A design value (F1 15 A, 5 mΩ 2 W input shunt, 4.7 µH L1 Isat 17 A) | F1, RS1, L1 |
| Regulator heat | ≈ 1.3 W (15 → 13 V, 4.3 A); ≈ 1.7 W (12 → 13 V, 4.3 A); ≈ 3.2 W (12 → 13.5 V, 6 A) | thermal vias under U4 |
| Bus pin 1 (to CONTROL) | = input voltage minus one diode (up to ~20 V) | D4; CONTROL F1 is a 24 V PPTC |
| Modules per brain | **2** (index 0–1; regulator address has only 2 values) | MODE pin on ADDR0 |
| Input monitor | INA_IN (0x4C + i) on the regulator input; INA_OUT (0x44 + i) on the strip rail | 2 × INA226, 5 mΩ shunts |

## Scaling: what to change

### Longer or denser strips (more current)

1. Compute the new per-channel current. Keep it **≤ 2 A** per channel.
   - 1 LED / in (the default strips): 0.32 A per 48 in, so ≤ 2 A → up to ~300 in per channel. 2 LEDs / in: up to ~150 in.
2. A strip group's +12 V hole carries the sum of that strip half's channels: keep ≤ 3 A per hole (≤ 6 A per strip).
3. Sum all strips on the module: keep ≤ 10 A, and size the **inline ATM fuse** to 1.25 × the real load (5, 7.5, 10 or 15 A).
   Above 10 A, order the board with **2 oz copper** and use 14 AWG to J1; better: split the strips over two driver modules.
4. Wire gauge from the driver to a strip: ≤ 3 A → 22 AWG, ≤ 6 A → 18 AWG; supply to J1: ≤ 10 A → 16 AWG.
5. Strips longer than ~5 m (200 in) drop voltage at the far end: feed +12 V at both ends.
6. Supply: ≥ 1.25 × total load.
7. Firmware / app: set the strip's `lengthIn`, `ledsPerIn` and (best) the measured `fullCurrentA`; set
   `powerBudgetW` below the supply rating (e.g. 90 W on a 150 W supply).
8. More than 2 A on one channel: the driver (rev A or B) cannot do it safely. Options: an external MOSFET module per channel
   driven from the strip holes, or a future driver revision with DPAK/PowerPAK MOSFETs (e.g. AOD514, 5 V gate driver).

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
