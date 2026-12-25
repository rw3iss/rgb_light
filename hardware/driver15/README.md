# Driver module rev F (15 V input, firmware-set strip voltage)

Rev F = rev E (`../driver/`, the 12 V design, kept for comparison and revert) with a **9–20 V input** (15 V
nominal; a 12 V adapter also works) and an on-board **4-switch buck-boost** (TI TPS55289) that makes the strip rail
**+VLED = 12.0–13.5 V**, set by the firmware over I2C. Two INA226 monitors measure input and strip current and
voltage. Outline, notches, M3 holes, the 8 PH strip sockets, J1 / J2 / J3 and the 16 channel columns are the same as
rev E, so the enclosure does not change.

![top](../images/driver15-3d-top.png)

## What changed against rev E

| Block | Rev E | Rev F |
|---|---|---|
| Input | 12 V (10.8–14 V), J1 → F1 15 A → +12 V bands | 9–20 V, J1 → F1 15 A → **+VIN_F** → RS1 5 mΩ → **+VIN** → TPS55289 |
| TVS | SMBJ15A on +12 V | **SMBJ24A** (C123819) on +VIN_F (after the fuse: reverse polarity still blows F1) |
| Strip rail | the supply itself (+12 V) | **+VLED** from U4 TPS55289 (C5942077), 12.0–13.5 V, off at power-up, current limit by RS2 5 mΩ + IOUT_LIMIT |
| Monitors | LM75B only | + **INA_IN** U5 (RS1) and **INA_OUT** U6 (RS2), INA226 (C49851) |
| 3.3 V | SS14 + AMS1117-3.3 | **HT7533-1** (C14289, basic, 30 V) from +VIN_F |
| Bus feed | D4 from +12 V | D4 from +VIN_F (the bus gets the input voltage, up to 20 V; CONTROL F1 is now a 24 V PPTC) |
| Bulk | 4 × 100 µF + 2 × 10 µF on +12 V | same parts on +VLED (after RS2) |
| B.Cu crossing between the bands | x = 76 | **x = 60.6** (under U1): x = 64–78 is the regulator's GND plane |
| PWM8–11 fan-out | F.Cu lanes y 26.3–28.2 | via at the pin → B.Cu → F.Cu lanes y 20.3–22.4 (frees y > 22.8 for the regulator) |
| Address index | 0–3 (JP1, JP2) | **0–1 only (JP1)**, see below |
| Silk | rev E | "rev F - 9-20 V IN" |

## I2C map (module index i = 0 with JP1 open, 1 with JP1 bridged)

| Device | Address | Pins |
|---|---|---|
| PCA9685 (U1) | 0x40 + i | A0 = ADDR0 (JP1), A1 = ADDR1 (JP2) |
| INA_OUT INA226 (U6) | 0x44 + i | A1 = VS, A0 = ADDR0 |
| LM75B (U3) | 0x48 + i | A0 = ADDR0, A1 = ADDR1 |
| INA_IN INA226 (U5) | 0x4C + i | A1 = SCL, A0 = ADDR0 |
| TPS55289 (U4) | **0x75 − i** (0x75 module 0, 0x74 module 1) | MODE = ADDR0: low = 0x75, high = 0x74 |

Index 2–3 is **not supported** on rev F: the TPS55289 has only two addresses (0x74 / 0x75), and the INA226 address
pins see only GND / 3V3 from the jumpers, so JP2 would give INA addresses that collide with module 0 / 1.
Do not bridge JP2 on rev F (the back silk says so). Rev E modules (12 V) can share a bus with rev F modules at the
other index.

## Regulator settings the firmware must write (TPS55289, datasheet SLVSGA9A)

The output is **off at power-up** (MODE.OE = 0); the IC answers on I2C once EN/UVLO is above 1.23 V (input ≥ 7.4 V).

| Step | Register | Value | Meaning |
|---|---|---|---|
| 1 | VOUT_FS 0x04 | **0x02** | internal feedback (bit7 = 0), INTFB = 10 → ratio 0.0752: VOUT = VREF / 0.0752 (15 V full scale, 7.5 mV step) |
| 2 | REF 0x00 (low 8), then 0x01 (high 3) | 12.0 V → 0x05EF, 13.0 V → 0x0674, 13.5 V → 0x06B7 | VREF = 45 mV + code × 0.5645 mV; code = (VOUT × 0.0752 − 0.045) / 0.0005645. Write 0x00 first. |
| 3 | IOUT_LIMIT 0x02 | **0xBC** (6.0 A) | bit7 enable, bits 6–0 × 0.5 mV across RS2 = 5 mΩ → 0.1 A per step; max 0xFF = 63.5 mV = 12.7 A. Use ≤ 0xD0 (8 A). |
| 4 | VOUT_SR 0x03 | 0x01 (reset) | 2.5 mV/µs slew, OCP delay default |
| 5 | MODE 0x06 | **0xA0** (OE + HICCUP) or 0xB0 (+ DISCHG) | bit7 OE = 1 turns the output on; FPWM (bit1) optional |
| read | STATUS 0x07 | bit7 SCP, bit6 OCP, bit5 OVP (clear on read), bits1–0 mode | FB/INT is not wired: poll STATUS |

- Switching frequency **400 kHz** (R42 49.9 k on FSW: f = 1000 / (0.05 × R + 35) MHz·Ω). No dither (DITH/SYNC = GND).
- The IC's own inductor current limit is 8 A (average). In boost (12 V in → 13.5 V out) that is ≈ 6.5 A out, so
  IOUT_LIMIT above ~6.5 A only matters with a 15 V supply.
- Compensation R43 10 k + C25 22 nF, C26 100 pF (datasheet eq. 24–26, crossover ≈ 5 kHz at 9 V in, 6 A): check the
  load step on the bench.

## INA226 setup (both shunts 5 mΩ)

| Item | Value |
|---|---|
| Current_LSB | 0.5 mA (max 16.4 A) |
| CALIBRATION 0x05 | **2048** (= 0.00512 / (0.0005 A × 0.005 Ω)) |
| Power LSB | 12.5 mW (25 × Current_LSB) |
| Shunt LSB / range | 2.5 µV = 0.5 mA / ±81.92 mV = ±16.4 A |
| Bus LSB | 1.25 mV (VBUS: INA_IN = +VIN after RS1, INA_OUT = +VLED after RS2) |
| CONFIG 0x00 | 0x4527: 16 averages, 1.1 ms bus + shunt conversion, continuous (≈ 35 ms per reading) |

INA_IN measures the **regulator input** only (RS1 is after the LDO and the bus diode taps on +VIN_F; they draw
< 0.5 A). Kelvin: every sense line starts at a net tie (NT1–NT4) on the shunt pad, so no load current flows in it.

## Board positions of the new parts (bx, by = board mm; hood y = bx + 12, hood x = 23 − by)

Heights are above the PCB (component side; the board hangs component side down). All rev F parts are ≤ 5.4 mm, so
J2 / J3 (6.1 mm) stay the tallest.

| Part | bx0–bx1 × by0–by1 (courtyard) | Height |
|---|---|---|
| L1 inductor TMPC1004H (11 × 10 mm), center (82.7, 31.1) | 77.35–88.04 × 25.16–37.04 | 4.0 |
| U4 TPS55289 (VQFN 3 × 5), center (74.4, 31.1) | 72.50–76.29 × 28.21–34.00 | 1.0 |
| RS1 / RS2 shunts (2512), centers (90.08, 28.9) / (69.45, 38.3) | 88.10–92.05 × 25.03–32.78 / 67.47–71.43 × 34.43–42.18 | 0.7 |
| U2 HT7533 (SOT-89), center (91.8, 36.7) | 88.91–94.09 × 34.16–39.25 | 1.6 |
| D1 SMBJ24A (SMB), center (100.8, 36.4) | 97.10–104.50 × 34.10–38.69 | 2.4 |
| D4 SS14 (SMA), center (92.6, 42.6) | 89.06–96.15 × 40.81–44.40 | 2.4 |
| U5 / U6 INA226 (MSOP-10), centers (34.0, 24.5) / (38.6, 30.2) | 32.21–35.79 × 21.36–27.64 / 36.81–40.40 × 27.05–33.34 | 1.1 |
| C13, C14 (10 µF 1206) + C16 / C17–C19 (22 µF 1206) | 64.81–71.28 × 24.20–28.90 / 63.56–70.84 × 29.56–34.25 | 1.8 |
| F1 15 A NANO2 (unchanged part), center (108.6, 39.0) | 104.87–112.34 × 37.12–40.88 | 6.1 max (datasheet), ≈ 3.9 typ |
| C1, C9, C10, C11 (100 µF, moved: C1/C10 to x 56.2, C11 to x 63.8) | as rev E but those x | 5.4 |

## Heat (estimates, 400 kHz)

| Case | U4 | L1 (15 mΩ + core) | RS1 + RS2 | Total | Efficiency |
|---|---|---|---|---|---|
| 15 V in → 13.0 V, 4.3 A (buck) | ≈ 0.7 W | ≈ 0.4 W | ≈ 0.17 W | **≈ 1.3 W** | ≈ 97.7 % (56 W out) |
| 12 V in → 13.0 V, 4.3 A (buck-boost) | ≈ 1.0 W | ≈ 0.45 W | ≈ 0.21 W | **≈ 1.7 W** | ≈ 97 % |
| 12 V in → 13.5 V, 6.0 A (boost, limit) | ≈ 1.8 W | ≈ 0.9 W | ≈ 0.45 W | ≈ 3.2 W | ≈ 96 % |

U4 conduction uses the datasheet RDS(on) (buck 14 / 22 mΩ, boost 11 / 11 mΩ) plus ≈ 0.2–0.3 W switching. The
thermal path: the IC bars feed wide F.Cu VIN / VREG / PGND / SW copper, the GND spine and the area under the IC have
vias to the **B.Cu GND copper at x = 61–78** (no channel column there; some router signal tracks cross it), which sits on the thermal pad against the
aluminum plate. At 1.0 W the IC runs ≈ 30–40 °C above the board (RθJA 27–43 °C/W).

## Order at JLCPCB (do not order without approval)

Status: **prepared, not ordered** (needs the owner's approval).

| Item | Value |
|---|---|
| Files | `fab/aqualight-driver15-gerbers.zip`, `fab/aqualight-driver15-bom-jlcpcb.csv`, `fab/aqualight-driver15-cpl-jlcpcb.csv` |
| Board | 128.4 × 46 mm, 2 layers, 1.6 mm, 1 oz, HASL lead-free; settings as rev E (`../ORDER.md`) |
| Assembly | Economic, top side; **30 BOM lines, 93 SMD parts** placed by JLC |
| Checks | ERC 0, DRC 0 violations / 0 unconnected / 0 footprint errors; CPL fitted to JLC's EasyEDA pads (`cpl-check.txt`): largest pad error 0.34 mm (U1, pad length only) |
| CPL fallback | **U2 HT7533 (SOT-89)**: table rotation 180 (EasyEDA pad 2 is the tab center, so the fit by number is not clear). Check in the preview that the tab is on the east side (toward C4) and pin 1 (GND) is at the north-west. |
| Extended parts (fee ≈ $3 each) | 9: PCA9685PW, LM75BDP, 100 µF (C2887272), 15 A NANO2 F1 (C44480), **TPS55289RYQR (C5942077), INA226 (C49851), TMPC1004H 4.7 µH (C155155), 5 mΩ 2512 (C185817), SMBJ24A (C123819)** ≈ $27 (rev E: 4, ≈ $12) |
| Parts delta | ≈ +$7.4 per board (TPS55289 $5.24, 2 × INA226 $1.33, inductor $0.45, 2 shunts, TVS, HT7533, caps) |
| Estimate | **≈ $110 for 5 sets** (5 assembled), **≈ $70 for 1 set** (2 assembled); rev E ≈ $57 / ≈ $40 |
| Stock (2026-12-25) | all parts in stock for 5 boards; lowest: INA226 C49851 158 (10 needed), TMPC1004H 682, TPS55289 2853 |

Hand-solder (through-hole only, same as rev E): J2 / J3 JST XH 6 (C157919; J3 only to chain a second module), J4–J11 JST
PH 5 (C157923), J1 = 2 × 16 AWG wires (+VIN, GND). No new through-hole parts, so `../lcsc-cart-5sets.csv` is unchanged.
NT1–NT4 are copper net ties (no part).

## Files

`aqualight-driver15.kicad_pro/.kicad_sch/.kicad_pcb` (source of truth), `aqualight-driver15.pdf`,
`aqualight-driver15-bom.csv`, `aqualight-driver15.net`, `erc-report.txt`, `drc-report.txt`, `cpl-check.txt`, `fab/`.
Generated by `tools/driver15_design.py` (schematic + the TPS55289 symbol in `AquaLight15.kicad_sym`) and
`tools/build_driver15.py` (layout). The TPS55289 and inductor footprints are in `hardware/lib/AquaLight.pretty`
(`tools/footprints.py`), built from TI's RYQ0021A land pattern and JLC's EasyEDA pads.
