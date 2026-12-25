# Control (rev A)

**Not ordered.** Ordering costs money: get the owner's approval first.

One board for the "flat" hood (no top beam, low control module). It is the brain (rev A.1) and the front panel
(rev H) on one PCB: ESP32-C3 controller, RTC, bus master, and the 4 buttons + 2 LEDs. The older "rib" hood still
uses the separate [brain](../brain/README.md) and [panel](../panel/README.md) boards, which stay unchanged.

Same circuit and GPIO map as the brain ([`../../docs/PINMAP.md`](../../docs/PINMAP.md)): no firmware change.

![top](../images/control-3d-top.png)

## Changes from the brain rev A.1

| Item | Brain rev A.1 | Control rev A |
|---|---|---|
| MCU module | ESP32-C3-WROOM-02-N4 (PCB antenna, copper keep-out) | **ESP32-C3-WROOM-02U-N4** (U.FL connector, external 2.4 GHz antenna, no keep-out) |
| Bus ports | J3, J4 (JST XH 6 vertical, parallel) | **J4 only**, JST XH 6 side entry (S6B-XH-A, 6.1 mm tall), opening on the back edge |
| Panel | J5 (JST XH 8) + cable to the panel board | **On the board**: SW3–SW6 (TS-1187A SMD, 1.5 mm) and D7 / D8 (0603 LEDs); J5 removed |
| LED resistors R14 / R15 | 1 kΩ (red on-board LEDs) | **100 Ω** (green / blue LEDs, Vf ≈ 2.8 V, ≈ 4 mA from a 3.3 V GPIO) |
| UART J6 | 1×4 vertical header | 1×4 **right-angle** header footprint, **not fitted** (DNP) |
| Mounting | Upside down | F side up, no flip. All parts on F.Cu (JLC one-side assembly) |

## Board and mechanical spec

56 × 76 mm, 2 layers, 1.6 mm. Coordinates in mm: origin at the top-left of the outline, x to the right, y down.
**y = 0 is the front edge** (toward the user), y = 76 the back edge.

- Outline: (6, 0) (50, 0) (50, 12.5) (56, 18.5) (56, 76) (0, 76) (0, 18.5) (6, 12.5). The two front corners are cut
  away for the enclosure clamp bolts at (0, 6.16) and (56, 6.16). Nearest copper to a bolt point: 6.55 mm (outer switch pads).
- Front zone **y < 16**: the board sits 0.8 mm above the aluminum L-duct (on insulation tape). Only the switches
  (1.5 mm), the LEDs and 0603 resistors / capacitors are in this zone. No THT parts or pins. The bottom of this zone
  has only the GND pour and tented vias.
- Behind y = 16: parts ≤ 7.0 mm tall (the tallest is J4, 6.1 mm). THT pin ends on the bottom (J4, J6 if fitted) are
  inside the ≈ 3.8 mm free space under the board.

## Positions (fixed by the enclosure)

The board is parts UP with the front edge (y = 0) toward the user. Seen from the front of the hood, the user's left
is HIGH board x (module x = 28 − board x). So, left to right on the face: POWER (x 46), MODE (37), STATUS / NET (28),
UP + (19), DOWN − (10).

| Ref | Part | Center (x, y) | Note |
|---|---|---|---|
| SW3 | POWER (BTN1, GPIO0), TS-1187A | (46.0, 4.227) | Plunger center. Pads 0.5 mm from the x = 50 edge |
| SW4 | MODE (BTN2, GPIO1) | (37.0, 5.526) | |
| SW5 | UP + (BTN3, GPIO3) | (19.0, 5.526) | |
| SW6 | DOWN − (BTN4, GPIO4) | (10.0, 4.227) | Pads 0.5 mm from the x = 6 edge |
| D7 | STATUS LED, green 0603 | (28.0, 6.392) | Light pipe above it |
| D8 | NET LED, blue 0603 | (28.0, 2.149) | Light pipe above it (1.9 mm lower on the face than D7 + 2.6 mm: NET label on the PWR / − label baseline) |
| H1–H4 | M3 holes, Ø3.2 mm | (4, 24), (52, 24), (52, 72), (4, 72) | |
| J4 | BUS, JST XH 6 side entry | pin 1 at (11.0, 66.8), body x 8.55–25.95, front face on the back edge | See "Deviations" |
| J2 | USB-C (HRO TYPE-C-31-M-12) | x = 40, opening on the back edge | Used with the lid open |
| U3 | ESP32-C3-WROOM-02U-N4, turned 180° | courtyard center (38.0, 59.3), x 28.2–47.8, y 51.9–66.8 | U.FL at ≈ (31.7, 64.0), on the back side of the module |

The U.FL antenna cable goes straight back through the gap between J4 (x ≤ 26) and J2 (x ≥ 34.6) to the back of
the enclosure.

## Other parts

| Block | Parts | Position (x, y) |
|---|---|---|
| 12 V input | D2 SS34 (reverse protection), F1 1.1 A polyfuse | (16.0, 45.2), (14.1, 25.7) |
| 5 V buck | U1 AP63205WU, L1 4.7 µH, C1 / C2 10 µF 50 V, C3 BST, C4 / C5 22 µF | U1 (14.1, 31.8), L1 (18.3, 32.0). The brain's proven loop, moved to the left side, ≥ 20 mm from the module |
| 5 V OR + 3.3 V | D3 (buck), D4 (USB) SS34, U2 AMS1117-3.3, C6–C8 | U2 (27.0, 46.5) |
| Power LED | D5 red + R1 1 k | (25.0, 37.5) |
| RESET / BOOT | SW1, SW2 TS-1187A, R2 / C11 (EN), R3 (BOOT) | SW1 (40.0, 46.6), SW2 (48.4, 46.6), in front of the module |
| USB | R4 / R5 5.1 k CC, C12 4.7 µF | next to J2 |
| RTC | U4 PCF8563T, Y1 32.768 kHz, C18 22 pF, D6 BAT54C, C13, R9, BT1 CR1220 holder | U4 (30.5, 21.5), BT1 (39.5, 35.2) |
| Bus | R6 / R7 2.2 k I2C pull-ups, R8 10 k OE pull-up | |
| Panel | R10–R13 10 k + C14–C17 100 nF (buttons), R14 / R15 100 Ω (LEDs) | Row at y ≈ 14, LED resistors next to the LEDs |
| Debug | J6 1×4 right-angle header (GND, TX, RX, 3V3), **not fitted** | pin 1 at (11.2, 54.0), pins point to the left edge |
| Test points | TP1 VIN_F, TP2 +5V, TP3 +3V3, TP4 GND | |

Silkscreen (top): "AQUALIGHT CONTROL rev A", POWER / MODE / UP + / DOWN −, STATUS / NET, BUS, USB, RST, BOOT,
and `JLCJLCJLCJLC` (JLCPCB may print its order number there).

## Deviations from the spec

- **J4 position:** the spec says "near board x = 10". The JST body is 17.4 mm wide; with its center at x = 10 it hits
  the H4 mounting hole at (4, 72). J4 pin 1 is at x = 11.0 (body x 8.55–25.95, center x 17.25), the nearest position
  that keeps the courtyard clear of H4.
- **J6:** the right-angle header footprint is used and the part is marked DNP (not in the JLC or hand-solder list).
  If you fit it, the pins point to the left edge and the plug is outside the board.
- **LEDs D7 / D8:** JLC has no basic green or blue 0603 LED, so both are hand-soldered (project part policy).

## Order at JLCPCB (do not order without approval)

1. `fab/aqualight-control-gerbers.zip`: 2 layers, 1.6 mm, 1 oz, HASL lead-free.
2. PCB Assembly: Economic, **top side**, qty 2. BOM `fab/aqualight-control-bom-jlcpcb.csv`, CPL
   `fab/aqualight-control-cpl-jlcpcb.csv`.
3. 26 BOM lines, 49 SMD parts (the 6 TS-1187A switches are on 6 lines with the same LCSC code). Fee-bearing extended
   parts (≈ $3 each per order): ESP32-C3-WROOM-02U-N4 (C2926676) and USB-C (C165948). PCF8563T (C7440) and BAT54C
   (C37704) are "preferred" parts (no fee). All other parts are basic.
4. CPL rotation and position come from JLC's own footprint per LCSC part (`tools/jlc_fit.py`; result per part in
   `cpl-check.txt`, every part fitted). Still look at the placement preview before you pay.
   `fab/aqualight-control-assembly-top.pdf` shows every reference (some are hidden on the silkscreen).
5. Hand-solder (`fab/aqualight-control-hand-solder.csv`, the `Buy` column gives the LCSC code):

| Ref | Part | Note |
|---|---|---|
| U1 | AP63205WU-7 buck, TSOT-23-6 (LCSC C2071056) | 0.95 mm pitch. Solder it first, with flux. |
| L1 | 4.7 µH 4×4 mm power inductor, ≥ 2 A (SWPA4030S4R7MT, LCSC C57269) | 2 large pads |
| F1 | 1812 PPTC, 1.1 A hold, ≥ 16 V (mSMD110-16V, LCSC C69691) | 2 large pads |
| D7 | Green 0603 LED (KT-0603G, LCSC C12624) | STATUS. Cathode to GND. Keep it centered on the pads (light pipe) |
| D8 | Blue 0603 LED (KT-0603B, LCSC C2288) | NET. Cathode to GND. Keep it centered on the pads (light pipe) |
| BT1 | Keystone 3000 CR1220 holder (LCSC C238097) | SMD tabs |
| J4 | JST S6B-XH-A (XH 6-pin side entry) | THT. Front face on the back edge |
| J6 | 1×4 right-angle pin header, 2.54 mm | Optional, not fitted |

   Without U1 / L1 / F1 the board runs from USB only (through D4), which is enough to flash and test it.
   Bring-up: solder U1, L1, F1 → apply 12 V on J4 pin 1 with a current limit (≈ 100 mA) → check TP2 = 5.0 V and
   TP3 = 3.3 V. Connect the external antenna to the U.FL before you use Wi-Fi.
6. Fit a CR1220 cell.

## Design results

ERC 0 errors, 0 warnings. Freerouting 2.6: 0 unrouted. DRC 0 violations, 0 unconnected, 0 footprint errors
(schematic parity on). GND pours on both sides, stitching vias.

## Files

`aqualight-control.*` (KiCad source of truth), `aqualight-control.pdf`, `aqualight-control-bom.csv`, `erc-report.txt`,
`drc-report.txt`, `cpl-check.txt`, `fab/`. Generators: `../tools/control_design.py`, `../tools/build_control.py`
(`../tools/routing/aqualight-control.{dsn,ses}`). Images: `../images/control-*`.
