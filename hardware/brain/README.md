# Brain (rev A.1)

Rev A.1 (not ordered yet, replaces rev A): J1 (12 V terminal) and D1 removed; mounting hole H4 moved from the left
edge (3.6, 25.0) to the 4th corner (3.6, 54.4). The 4 holes are now a 56.8 × 50.8 mm rectangle, so the control
module's rear roof screws (they go through these holes) are in line front to back and side to side.

ESP32-C3 controller: Wi-Fi + BLE, schedule clock, I2C master for up to 4 driver modules, front-panel input.

![top](../images/brain-3d-top.png)

**Why ESP32-C3 instead of an STM32:** the job needs Wi-Fi + BLE, NTP, a web API and flash storage for
schedules. An STM32 would need a separate radio module and a second firmware. The ESP32-C3 module has all of it,
native USB (no USB-UART chip), 4 MB flash, and costs ~$3.

| Block | Parts | Notes |
|---|---|---|
| 12 V input | The bus +12V_BUS (from any driver module) through D2 SS34 (reverse protection), F1 1.1 A polyfuse | One supply for the whole hood. Rev A.1 removed the optional J1 terminal and its OR diode D1: the brain always has a driver, and USB-C runs it on the bench. |
| 5 V | U1 AP63205WU buck (2 A) + L1 4.7 µH, 10 µF in, 2 × 22 µF out, 100 nF BST (datasheet Table 3) | Compact loop in the lower-right corner, away from the antenna. |
| USB | J2 USB-C (5.1 k CC pull-downs), VBUS OR'd by D4 | USB runs the logic for flashing; it does not power the LEDs. |
| 3.3 V | U2 AMS1117-3.3 | ESP32 peaks ~350 mA. |
| MCU | U3 ESP32-C3-WROOM-02-N4, RESET (SW1) + BOOT (SW2) | PCB antenna on the top edge, copper keep-out under it. |
| RTC | U4 PCF8563T (0x51), Y1 32.768 kHz, D6 BAT54C OR, BT1 CR1220 holder | Keeps time through power cuts with no Wi-Fi. |
| Bus | J3, J4 (JST XH 6, parallel), 2.2 k I2C pull-ups, BUS_OE_N 10 k pull-up | OE pull-up keeps every strip off until the firmware is ready. |
| Panel | J5 (JST XH 8): 3V3, GND, BTN1–4, LED_STATUS, LED_NET; 10 k + 100 nF per button | On-board LEDs D7 (status) and D8 (net) mirror the panel LEDs. |
| Debug | J6 1×4 header: GND, TX, RX, 3V3 (optional) | Console normally runs over USB. |

GPIO map: [`../../docs/PINMAP.md`](../../docs/PINMAP.md).

## Order at JLCPCB

1. `fab/aqualight-brain-gerbers.zip`: 2 layers, 1.6 mm, 1 oz, HASL lead-free.
2. PCB Assembly: Economic, top side, qty 2. BOM `fab/aqualight-brain-bom-jlcpcb.csv`, CPL `fab/aqualight-brain-cpl-jlcpcb.csv`.
3. 21 BOM lines, 47 SMD parts. Fee-bearing extended parts (≈ $3 each per order): ESP32-C3-WROOM-02-N4 (C2934560) and
   USB-C (C165948). PCF8563T (C7440) and BAT54C (C37704) are JLC "preferred" parts (no loading fee); the 32.768 kHz
   crystal (C32346, 12.5 pF) is basic. All other parts are basic.
4. The CPL rotation and position of every part come from JLC's own footprint for that LCSC part (`tools/jlc_fit.py`;
   per-part result in `cpl-check.txt`). This corrected the USB-C (rotation 0, origin 1.57 mm in from the KiCad origin),
   where the common rotation tables are wrong. Still look at the placement preview before you pay.
   For hand-soldering, `fab/aqualight-brain-assembly-top.pdf` shows every reference (some are hidden on the silkscreen
   where there is no free space).
5. Hand-solder (`fab/aqualight-brain-hand-solder.csv`, the `Buy` column gives the LCSC code). These have no basic part at
   JLC and are easy to hand-solder, so they are not in the assembly order:

| Ref | Part | Note |
|---|---|---|
| U1 | AP63205WU-7 buck, TSOT-23-6 (LCSC C2071056) | 0.95 mm pitch. Solder it first, with flux. |
| L1 | 4.7 µH 4×4 mm power inductor, ≥ 2 A (SWPA4030S4R7MT, LCSC C57269) | 2 large pads |
| F1 | 1812 PPTC, 1.1 A hold, ≥ 16 V (mSMD110-16V, LCSC C69691) | 2 large pads |
| BT1 | Keystone 3000 CR1220 holder (LCSC C238097) | |
| J3, J4 | JST XH 6-pin vertical | |
| J5 | JST XH 8-pin vertical | |
| J6 | 1×4 pin header | optional |

   Without U1/L1/F1 the board runs from USB only (the 5 V OR diode D4), which is enough to flash and test it.
   Bring-up: solder U1, L1, F1 → apply 12 V with a current limit (≈ 100 mA) → check TP2 = 5.0 V and TP3 = 3.3 V.
6. Fit a CR1220 cell.

## Files

`aqualight-brain.*` (KiCad source of truth), `aqualight-brain.pdf`, `aqualight-brain-bom.csv`, `erc-report.txt`, `drc-report.txt`, `fab/`.
