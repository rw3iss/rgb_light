# JLCPCB order: flat hood boards, 5 assembled of each

Status: **prepared, not ordered** (needs the owner's approval). Prices: JLCPCB parts library, 2026-12-23.

Two boards: **driver rev E** (`driver/`) and **CONTROL rev A** (`control/`). The brain and panel boards are not needed
for the flat hood.

## Files to upload

| Board | Gerbers | BOM | CPL |
|---|---|---|---|
| Driver rev E | `driver/fab/aqualight-driver-gerbers.zip` | `driver/fab/aqualight-driver-bom-jlcpcb.csv` | `driver/fab/aqualight-driver-cpl-jlcpcb.csv` |
| CONTROL rev A | `control/fab/aqualight-control-gerbers.zip` | `control/fab/aqualight-control-bom-jlcpcb.csv` | `control/fab/aqualight-control-cpl-jlcpcb.csv` |

Checks before upload (done): ERC 0, DRC 0, 0 unconnected, 0 footprint errors on both boards; every CPL part fitted to
JLCPCB's EasyEDA footprint (`*/cpl-check.txt`, largest pad error 0.40 mm); every BOM part in stock for 5 boards.

## Settings (one cart item per board)

| Setting | Value |
|---|---|
| Base material / layers | FR-4, 2 layers (dimensions are read from the gerbers: driver 128.4 × 46 mm, CONTROL 56 × 76 mm) |
| PCB qty | **5** |
| Thickness / copper | 1.6 mm, 1 oz outer |
| Color | Green (cheapest, fastest; any color works) |
| Surface finish | HASL lead-free |
| Mark on PCB | "Specify a location" (the `JLCJLCJLCJLC` text is on the board) |
| Everything else | Default |
| **PCB Assembly** | **On**, **Economic**, **Top side**, **PCBA qty 5** |
| Tooling holes | Added by JLCPCB |
| Confirm parts placement | Yes (free; JLCPCB checks the preview) |

After the BOM / CPL upload:

1. Every BOM line must show a matched part (driver 17 lines, CONTROL 32 lines). The through-hole hand-solder parts are
   not in the BOM: JLCPCB lists them as "not placed", which is correct.
2. **Placement preview: check the rotation of every IC and polarized part**: driver U1 PCA9685 (pin 1 dot), U2
   AMS1117, U3 LM75B, Q1–Q16, D1–D4; CONTROL U2 AMS1117, U3 ESP32-C3 module (antenna U.FL toward the back edge),
   U4 PCF8563, D2–D6, J2 USB-C (opening at the board edge). Watch most: driver U1, CONTROL D6 (BAT54C) and U4: their
   pad fit is 0.23–0.40 mm (pad length differences, not rotation), so only confirm they sit centered on the pads.
3. Fee parts (extended, ≈ $3 per unique part per board design, any quantity):
   - Driver (4, ≈ $12): PCA9685PW, LM75BDP, 100 µF electrolytic (C1/C9/C10/C11), 15 A NANO2 fuse F1.
   - CONTROL (8, ≈ $24): ESP32-C3-WROOM-02U, USB-C, AP63205 buck U1, 4.7 µH L1, PPTC F1, green D7, blue D8, CR1220
     holder BT1.
   JLC fits every SMD part; only the through-hole sockets are hand-soldered (they would need Standard assembly).
4. **BT1 (Keystone 3000)**: JLC has no EasyEDA footprint for it, so its CPL rotation is from the fallback table. Check
   in the preview that the holder's open side faces the board center (as on the silkscreen).

## Estimated cost (each board: 5 PCBs; 5 sets = 5 assembled, 1 set = 2 assembled, the minimum)

| | Driver rev E, 5 sets | CONTROL rev A, 5 sets | Driver rev E, 1 set | CONTROL rev A, 1 set |
|---|---|---|---|---|
| 5 PCBs | ~$6 | ~$2 | ~$6 | ~$2 |
| Setup + stencil | $9.50 | $9.50 | $9.50 | $9.50 |
| Extended-part fees | $12 | $24 | $12 | $24 |
| Parts | ~$27 | ~$30 | ~$11 | ~$12 |
| Solder joints | ~$2 | ~$2 | ~$1 | ~$1 |
| **Board total** | **≈ $57** | **≈ $68** | **≈ $40** | **≈ $49** |

Both boards: **≈ $125** for 5 sets, **≈ $89** for 1 set (2 assembled + 3 bare spares of each). The fees do not change
with the quantity. JLCPCB's prices change; the checkout price is the real one.

## Hand-solder parts (through-hole only), LCSC

Upload `lcsc-cart-5sets.csv` to the LCSC BOM tool (or add the codes by hand), or add them to the JLCPCB order as
"parts only" so they ship together.

| LCSC | Part | For | Qty (5 sets) |
|---|---|---|---|
| C157923 | JST S5B-PH-K-S (PH 5, side entry) | driver J4–J11 (strip sockets) | 40 |
| C157919 | JST S6B-XH-A (XH 6, side entry) | driver J2, CONTROL J4 | 10 |

About **$5** for 5 sets (≈ $2–3 for 1 set). Driver J3 (BUS OUT) is only needed to chain a second driver. Driver J1:
2 × 16 AWG wires.

Not from LCSC: 2.4 GHz FPC antenna with U.FL (IPEX) plug, ~100 mm cable (~$3 each); CR1220 cells; XH 6 housings +
crimps for the bus cable; JST PH 5-pin cables, 24 AWG, ~150 mm, one end plug (8 per hood: 4 strips × 2 halves); 16 AWG wire.

## Totals

| Item | 1 set | 5 sets |
|---|---|---|
| JLCPCB: driver + CONTROL | ≈ $89 | ≈ $125 |
| LCSC through-hole sockets | ≈ $2–3 | ≈ $5 |
| Shipping (combined) + tariff | ≈ $15–35 | ≈ $15–35 |
| **Total** | **≈ $105–125** | **≈ $145–165** (≈ $29–33 per set) |

## Option: driver rev F (9–20 V input, firmware-set strip voltage)

Rev E stays the default (12 V supply). Rev F (`driver15/`) adds a TPS55289 buck-boost (strip rail 12.0–13.5 V, set by
the firmware), two INA226 monitors and a 9–20 V input (15 V nominal; a 12 V adapter also works). Same outline, holes,
sockets and enclosure. To order rev F, upload these instead of the rev E driver files (CONTROL is the same):

| Board | Gerbers | BOM | CPL |
|---|---|---|---|
| Driver rev F | `driver15/fab/aqualight-driver15-gerbers.zip` | `driver15/fab/aqualight-driver15-bom-jlcpcb.csv` | `driver15/fab/aqualight-driver15-cpl-jlcpcb.csv` |

- BOM: 30 lines, 93 SMD parts. Checks: ERC 0, DRC 0 / 0 unconnected; largest CPL pad error 0.34 mm (U1).
- Placement preview: also check U4 TPS55289 (pin 1 dot), U5 / U6 INA226, L1, D1 SMBJ24A (band = cathode toward
  +VIN_F), and **U2 HT7533**: its rotation is from the fallback table (tab east, pin 1 north-west).
- Fee parts: 9 (≈ $27): the rev E four + TPS55289RYQR, INA226, TMPC1004H 4.7 µH, 5 mΩ 2512 shunt, SMBJ24A.
- Estimate: driver rev F **≈ $110 for 5 sets, ≈ $70 for 1 set** (rev E ≈ $57 / ≈ $40). Both boards with rev F:
  ≈ $178 (5 sets), ≈ $119 (1 set).
- Hand-solder list and LCSC cart: same as rev E (no new through-hole parts).
- Supply: 15 V, ≥ 5 A (75 W) per driver module for a 48 in hood at 13 V; a 12 V / 5 A+ adapter also works.
- CONTROL F1 is now a 24 V PPTC (mSMD110-24V, C70118): rev F puts the input voltage (up to 20 V) on the bus.
