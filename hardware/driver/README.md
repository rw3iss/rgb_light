# Driver module (rev E, flat)

16 low-side PWM channels for four 12 V LED strips (R, G, B, W each). One brain drives up to 4 modules.
Rev B/C/D are **flat** (tallest part 6.1 mm). Rev C = rev B with the 2 front M3 holes 3.2 mm further in (clear of the hood's front L leg) and C2, C3, TP1 moved. **Rev D** = rev C with the 8 strip solder-hole groups replaced by **JST PH 5-pin side-entry sockets** (S5B-PH-K-S), so the strips unplug. **Rev E** = rev D on a 128.4 × 46 mm board with each PH socket pair **on its strip lane** (straight 10 mm cables to the strips), notches for the two center edge-bolt standoffs and a back cable notch, and symmetric M3 holes. Same circuit. It mounts **component side down** under the 2 mm aluminum LED plate of
the rib-frame hood, in the LED-free center gap, with the long side across the hood (front to back).

![top](../images/driver-3d-top.png)

| Block | Parts | Notes |
|---|---|---|
| 12 V input | J1: 2 solder holes for **16 AWG** (1.9 mm drill, 6 mm pitch) → F1 **15 A SMD fuse** (Littelfuse 0451015.MRL, 2410) | F1 is only a backup, sized for the 10 A board limit. The user-replaceable **ATM fuse is inline, in the control module** (1.25 × load: **5 A** for the default hood, 10 A max); that one blows first. |
| Protection | D1 SMBJ15A TVS across +12 V | Clamps spikes. Reverse polarity: D1 conducts and blows the inline fuse. |
| Bulk | C1, C9, C10, C11: 4 × 100 µF 35 V SMD electrolytic, 6.3 × 5.4 mm (400 µF), C2/C3 10 µF 50 V | Low profile, replaces the 470 µF can of rev A. |
| Logic supply | D2 SS14 → U2 AMS1117-3.3 (~15 mA) | Local 3.3 V; the module does not need 3.3 V from the brain. |
| PWM | U1 PCA9685PW, 12-bit, ~1.5 kHz, I2C 0x40 + A1A0 | Totem-pole outputs drive the gates directly at 3.3 V. /OE pulled up: outputs off until the brain enables them. |
| Switches | Q1–Q16 AO3400A (SOT-23, 30 V, 48 mΩ @ 2.5 V), 100 Ω gate + 100 kΩ pull-down each | Rated here 2 A continuous per channel. |
| Temperature | U3 LM75B (0x48 + A1A0) in the MOSFET row | Firmware derates outputs above `thermalDerateC` (70 °C default). |
| Address | JP1 (A0), JP2 (A1) solder jumpers | Module 0: both open → 0x40 / 0x48. Module 1: JP1. Module 2: JP2. Module 3: both. |
| Bus | J2 BUS IN (back edge), J3 BUS OUT (front edge): **JST XH 6 side entry (S6B-XH-A)**, wired 1:1: +12V_BUS, GND, SDA, SCL, OE_N, GND | Same pinout as rev A. D4 feeds +12V_BUS (powers the brain). R5/R6 I2C pull-ups are DNP (the brain has them). |
| Strips | J4–J7 (left hood half) and J8–J11 (right hood half): **JST PH 5-pin side entry** (S5B-PH-K-S, 2.0 mm, 2 A per pin, 4.8 mm tall), opening flush with the long edge. Physical order on both edges (front → back): +12 V, R, G, B, W. Left: pin 1 = +12 V … 5 = W; right (turned 180°): pin 1 = W … 5 = +12 V | The two edges are **in parallel**: each hood half has its own wires to the same channel. Universal: any strip type on any group. |

Circuit = rev A (same nets, same firmware) plus a second set of strip connectors. Parts that changed: J1–J11, F1,
C1 (+ C9–C11).

## Outline and mounting

Board 128.4 × 46 mm, 1.6 mm, corner radius 2 mm. Coordinates below: x from the **front** short edge (x = 0) to the
**back** short edge (x = 128.4), y from the **right-half** long edge (y = 0) to the **left-half** long edge (y = 46),
"left/right" as seen standing in front of the tank, board component side down. (In KiCad, x = 0 / y = 0 is the
top-left corner of the top view; the fab origin is the bottom-left corner.) In the hood, board x = hood y − 12 (the board
front edge is 12 mm from the hood front face, the back edge 12 mm from the back face) and board y = 23 − hood x.

| Item | Position (mm) | Note |
|---|---|---|
| Front notch | arc r 7.1 around (−1.84, 23): cuts the front edge between y = 16.14 and 29.86, 5.26 mm deep | the front center standoff (d 11 clearance, plate to window) and the cover wrap pass through it |
| Back cable notch | y = 13.5 … 32.5, from x = 104.5 to the back edge (inner corners r 0.5) | the back center standoff, the plate cable hole (x 116.2) and the J2 plug sit in it |
| M3 holes (3.2 mm, non-plated) | (27.65, 3.0), (27.65, 43.0), (100.75, 3.0), (100.75, 43.0) | rev E: 20.6 mm from the L legs at both ends; middle of the A–B and C–D socket gaps |
| J8–J11 PH sockets, right half | pin row y = 6.3, opening at the y = 0 edge; strip k (A–D = 0–3), position i (0 = +12 V … 4 = W): x = 9.4 + 36.5 k + 2.0 (i − 2) | socket centers = strip lane centers |
| J4–J7 PH sockets, left half | pin row y = 39.7, opening at the y = 46 edge, same x | |
| Strip group centers (pin 3, G) | x = 9.4, 45.9, 82.5, 119.0 (hood y 21.4, 57.9, 94.5, 131.0) | both long edges |
| J1 12 V in | pin 1 +12 V (112.6, 35.0), pin 2 GND (106.6, 35.0) | beside the back notch: the 16 AWG pair goes straight into the notch and up the plate hole |
| F1 | (108.6, 39.0), pad 1 toward J1 pin 1 | output into the left +12 V band |
| D1 TVS, bulk caps | D1 (93.2, 3.0); C1 (59.0, 5.35), C9 (70.0, 5.35), C10 (59.0, 40.65), C11 (70.0, 40.65) | in the +12 V bands, B–C socket gap |
| U1 PCA9685, U3 LM75B, U2 AMS1117 | (58.9, 24.0), (57.4, 13.8), (69.5, 32.0) | |
| J2 BUS IN (S6B-XH-A) | pins x = 95.0, y = 29.25 (pin 1) … 16.75 (pin 6); opening flush with the back notch (x = 104.5) | |
| J3 BUS OUT (S6B-XH-A) | pins x = 15.8, y = 16.75 (pin 1) … 29.25 (pin 6); opening faces the front notch (x = 6.3) | not needed with one driver |

The 4 M3 holes take M3 × 10 pan heads from below through the printed driver cover posts: the front pair into tapped
holes in the plate (0.5 mm nylon washer between board and plate). In the flat hood the 2 back holes are shared with the
control module: M3 × 14 through 3.4 mm plate holes into the module's back column inserts; the cover hides the board
(`enclosure/rib/README.md` §8.3).

- **Thermal pad:** 0.5 mm, on the center area (MOSFETs, logic). Keep it off the PH and XH socket pins and J1.
- **Trim every through-hole lead and wire flush (≤ 0.5 mm) on the back** before mounting: the back sits on the
  pad against the aluminum plate. The XH pins come out about 1.9 mm long: cut them.
- The PH strip cables leave each socket straight to the cover wall slot on the same lane; the slot clamps them
  lightly against the plate (strain relief).

### Height (component side, above the PCB)

| Part | Height | Note |
|---|---|---|
| J2, J3 JST S6B-XH-A | **6.1 mm** | tallest part |
| C1, C9, C10, C11 100 µF 6.3 × 5.4 mm | 5.4 mm (5.7 max with the base) | |
| All others | ≤ 2.6 mm | SMBJ15A ≈ 2.4, SS14 (SMA) ≈ 2.4, F1 2410 ≈ 2.5, AMS1117 SOT-223 1.8, SOT-23 / TSSOP / MSOP ≤ 1.2 |

Stack under the plate: 0.5 mm pad + 1.6 mm PCB + 6.1 mm = **8.2 mm** of the 13.9 mm to the window.
Wires (16 AWG, ≈ 3 mm OD) lie flat on the component side.

## Layout and current

- **Both long edges** carry 4 PH strip sockets (20 pins) on the strip lanes. **F.Cu:** a +12 V band along each long
  edge (feeds every pin 1), joined by a 2 mm +12 V crossing on B.Cu at x = 76 (3 vias at each band). Locked +12 V fences (outside the M3 holes,
  with a stub to every +12 V pad) keep every signal track out of the 12 V path. 12 V in: J1 → F1 → left band.
- **B.Cu:** one channel track per OUTn from the right-half socket pin to the left-half socket pin, no crossings:
  groups B and C: 1.0 mm straight columns (3.5 mm pitch, jog to the 2.0 mm pins); group A: 0.8 mm legs from the pins
  to columns behind J3; group D: 0.6 mm legs (two above, two below the socket pins) to columns in front of the back
  notch. Each MOSFET drain drops onto its track with vias. The GND pour fills the rest.
- **GND return:** J1 pin 2 → 2 mm F.Cu GND channel to the center pour, 6 vias to the B.Cu pour; stitching vias plus
  the MOSFET source vias tie the pours together and carry heat to the plate.
- The PCA9685 → gate-resistor lines are hand-routed (B.Cu hops where they must cross); Freerouting routes the rest
  (gates, I2C, bus, 3.3 V). The power copper above is hand-placed and locked.
- Default strips are 1 LED/in (RGBW = RGB chip + W chip side by side, 1/in each): 0.32 A per channel for a
  48 in strip, 0.28 A for the 2 × 21 in lit runs. Each MOSFET then dissipates ~5 mW. Whole hood worst case:
  3.84 A / 46 W (4 × 48 in) or 3.36 A / 40 W (2 × 21 in). The plate under the thermal pad is the heat sink.

| Current | Limit |
|---|---|
| Per channel | 2 A continuous (group D legs 0.6 mm: 1.5 A) |
| Per strip-half +12 V pin | 2 A (JST PH contact, 24 AWG); default strips ≤ 1.28 A per strip (4 × 0.32 A), split over the two halves |
| Per long-edge band | 6 A (narrows to ~3.5 mm beside the M3 holes) |
| Module total | 10 A board limit; inline ATM fuse = 1.25 × load (5 A default hood); F1 15 A backup |

## Order at JLCPCB

1. `fab/aqualight-driver-gerbers.zip`: 2 layers, 1.6 mm, **1 oz** (2 oz optional for > 8 A total), HASL lead-free.
2. PCB Assembly: Economic, top side, qty 2. BOM `fab/aqualight-driver-bom-jlcpcb.csv`, CPL `fab/aqualight-driver-cpl-jlcpcb.csv`.
3. 15 BOM lines, 66 SMD parts. Fee-bearing extended parts (≈ $3 each per order): PCA9685PW (C2678753) and LM75BDP
   (C2837470); both are 0.65 mm pitch, so JLC places them. The SMBJ15A TVS (C19077569) is a JLC "preferred" part (no fee).
   All other JLC-placed parts are basic.
4. The CPL rotation and position of every part come from JLC's own footprint for that LCSC part (`tools/jlc_fit.py`;
   per-part result in `cpl-check.txt`, all 66 fitted). Still look at the placement preview before you pay.
   `fab/aqualight-driver-assembly-top.pdf` shows every reference.
5. Hand-solder (`fab/aqualight-driver-hand-solder.csv`). F1 and the bulk caps are JLC extended parts, so they are
   cheaper to solder by hand than to pay the fee; both are large and easy:

| Ref | Part | LCSC |
|---|---|---|
| F1 | Littelfuse 0451015.MRL, 15 A fast, 2410 SMD (extended) | C44480 |
| C1, C9, C10, C11 | 100 µF 35 V SMD electrolytic 6.3 × 5.4 mm, VT100UF35V34RV0158 (extended) | C2887272 |
| J2, J3 | JST S6B-XH-A(LF)(SN), XH 6-pin side entry (extended) | C157919 |
| J1 | 16 AWG red/black pair from the control module (inline ATM fuse holder there: 5 A fuse for the default hood) | – |
| J4–J11 | JST S5B-PH-K-S(LF)(SN), PH 5-pin side entry (8 per board; strips plug in with PH 5-pin cables) | C157923 |

F1 sits in the +12 V pour: use a hot iron (≥ 350 °C, wide tip) or hot air. If you do not want the backup fuse,
bridge F1's pads with 1.0 mm tinned copper wire; the inline ATM fuse in the control module still protects the module.

## Files

`aqualight-driver.kicad_pro/.kicad_sch/.kicad_pcb` (source of truth), `aqualight-driver.pdf` (schematic),
`aqualight-driver-bom.csv` (full BOM with MPN/LCSC), `aqualight-driver.net`, `erc-report.txt`, `drc-report.txt`, `fab/`.
The wire-hole footprints are in the project library `hardware/lib/AquaLight.pretty` (generated by
`tools/footprints.py`; `fp-lib-table` in this folder points KiCad at it).
