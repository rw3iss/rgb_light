# Driver module (rev A)

16 low-side PWM channels for four 12 V LED strips (R, G, B, W each). One brain drives up to 4 modules.

![top](../images/driver-3d-top.png)

| Block | Parts | Notes |
|---|---|---|
| 12 V input | J1 5.08 mm 2-pin screw terminal → F1 mini blade fuse (Keystone 3568, **10 A ATM** for 4 × 48 in) | 16 AWG from the supply. Fuse = 1.25 × expected load. |
| Protection | D1 SMBJ15A TVS across +12 V | Clamps spikes. Reverse polarity: D1 conducts and blows F1. |
| Bulk | C1 470 µF 25 V low-ESR (THT), C2/C3 10 µF 50 V | |
| Logic supply | D2 SS14 → U2 AMS1117-3.3 (~15 mA) | Local 3.3 V; the module does not need 3.3 V from the brain. |
| PWM | U1 PCA9685PW, 12-bit, ~1.5 kHz, I2C 0x40 + A1A0 | Totem-pole outputs drive the gates directly at 3.3 V. /OE pulled up: outputs off until the brain enables them. |
| Switches | Q1–Q16 AO3400A (SOT-23, 30 V, 48 mΩ @ 2.5 V), 100 Ω gate + 100 kΩ pull-down each | Rated here 2 A continuous per channel. |
| Temperature | U3 LM75B (0x48 + A1A0) next to the MOSFET rows | Firmware derates outputs above `thermalDerateC` (70 °C default). |
| Address | JP1 (A0), JP2 (A1) solder jumpers | Module 0: both open → 0x40 / 0x48. Module 1: JP1. Module 2: JP2. Module 3: both. |
| Bus | J2 BUS IN, J3 BUS OUT (JST XH 6, wired 1:1): +12V_BUS, GND, SDA, SCL, OE_N, GND | D4 feeds +12V_BUS (powers the brain). R5/R6 I2C pull-ups are DNP (the brain has them). |
| Strips | J4–J7, 3.5 mm 5-pin screw terminals: 1 = +12 V, 2 = R, 3 = G, 4 = B, 5 = W | Universal: any strip type on any terminal. |

## Layout and heat

- Bottom edge: power input (left) and the four strip terminals. The MOSFETs sit in two staggered rows right
  behind their terminal pins; each drain reaches its pin with a short **1.5 mm** locked track, so strip current
  never crosses the logic area.
- **B.Cu**: a +12 V pour under the whole terminal row (feeds every pin 1) with a tongue to the fuse; GND elsewhere.
- **F.Cu**: GND pour (MOSFET sources, return to J1), +12V_IN island from J1 to the fuse.
- 98 GND stitching vias tie the two GND pours together.
- At the rated 0.64 A per channel (48 in RGBW, 2 LEDs/in) each MOSFET dissipates ~20 mW: no heatsink.
  At 2 A it is ~0.16–0.2 W (≈ +20–25 °C on the SOT-23 with this copper). Mount the board on standoffs with
  air around it; it can sit on the aluminum LED spreader bar side wall but must not touch it.

## Order at JLCPCB

1. `fab/aqualight-driver-gerbers.zip`: 2 layers, 1.6 mm, **1 oz** (2 oz optional for > 8 A total), HASL lead-free.
2. PCB Assembly: Economic, top side, qty 2. BOM `fab/aqualight-driver-bom-jlcpcb.csv`, CPL `fab/aqualight-driver-cpl-jlcpcb.csv`.
3. 15 BOM lines, 66 SMD parts. Fee-bearing extended parts (≈ $3 each per order): PCA9685PW (C2678753) and LM75BDP
   (C2837470); both are 0.65 mm pitch, so JLC places them. The SMBJ15A TVS (C19077569) is a JLC "preferred" part (no fee).
   All other parts are basic.
4. The CPL rotation and position of every part come from JLC's own footprint for that LCSC part (`tools/jlc_fit.py`;
   per-part result in `cpl-check.txt`). For this PCA9685 footprint the common rotation tables are 90° wrong. Still look
   at the placement preview before you pay. `fab/aqualight-driver-assembly-top.pdf` shows every reference.
5. Hand-solder (`fab/aqualight-driver-hand-solder.csv`):

| Ref | Part |
|---|---|
| J1 | 2-pin 5.08 mm screw terminal (KF128 / DG128 / Phoenix MKDS 1,5) |
| J4–J7 | 5-pin 3.5 mm screw terminal (KF350-5P / DG350 / Phoenix PT 1,5) |
| J2, J3 | JST XH 6-pin vertical header (B6B-XH-A) |
| F1 | Keystone 3568 mini blade fuse holder + ATM fuse (10 A for 4 × 48 in; see scaling doc) |
| C1 | 470 µF 25 V low-ESR electrolytic, 10 mm, 5 mm pitch |

**Very low hoods (the minimal hood):** F1's mini-blade holder is about 16 mm tall with the fuse in it and may not fit.
Then solder a wire link (or 1.0 mm tinned copper wire) into F1's pads instead, and put an inline ATM fuse holder
with the same fuse rating in the 12 V input cable, outside the hood.

## Files

`aqualight-driver.kicad_pro/.kicad_sch/.kicad_pcb` (source of truth), `aqualight-driver.pdf` (schematic),
`aqualight-driver-bom.csv` (full BOM with MPN/LCSC), `aqualight-driver.net`, `erc-report.txt`, `drc-report.txt`, `fab/`.
