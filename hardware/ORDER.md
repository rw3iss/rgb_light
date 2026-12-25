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

1. Every BOM line must show a matched part (driver 15 lines, CONTROL 26 lines). The hand-solder parts are not in the
   BOM: JLCPCB lists them as "not placed", which is correct.
2. **Placement preview: check the rotation of every IC and polarized part**: driver U1 PCA9685 (pin 1 dot), U2
   AMS1117, U3 LM75B, Q1–Q16, D1–D4; CONTROL U2 AMS1117, U3 ESP32-C3 module (antenna U.FL toward the back edge),
   U4 PCF8563, D2–D6, J2 USB-C (opening at the board edge). Watch most: driver U1, CONTROL D6 (BAT54C) and U4: their
   pad fit is 0.23–0.40 mm (pad length differences, not rotation), so only confirm they sit centered on the pads.
3. Fee parts (extended, $3 each per order): driver U1 PCA9685PW + U3 LM75BDP; CONTROL U3 ESP32-C3-WROOM-02U + J2 USB-C.

## Estimated cost (5 PCBs, 5 assembled, each board)

| | Driver rev E | CONTROL rev A |
|---|---|---|
| 5 PCBs (driver 128.4 × 46 mm) | ~$6 | ~$2 |
| Setup + stencil | $8 + $1.50 | $8 + $1.50 |
| Extended-part fees | $6 | $6 |
| Parts for 5 boards | $25.05 | $25.17 |
| Solder joints | ~$1.75 | ~$2 |
| **Board total** | **≈ $47** | **≈ $45** |

Both boards: **≈ $92**, plus shipping and any import tariff (~$15–35, shown at checkout). JLCPCB's prices change; the
checkout price is the real one.

## Smallest order (1 hood set)

JLCPCB makes at least **5 bare PCBs** of a design, and Economic assembly needs at least **2 assembled**. So the
smallest order is 5 PCBs + 2 assembled of each board (set PCBA qty **2**). The setup, stencil and extended-part fees
do not change with the quantity.

| | Driver rev E | CONTROL rev A |
|---|---|---|
| 5 PCBs | ~$6 | ~$2 |
| Setup + stencil | $8 + $1.50 | $8 + $1.50 |
| Extended-part fees | $6 | $6 |
| Parts for 2 boards | ~$10 | ~$10 |
| Solder joints | ~$0.70 | ~$0.80 |
| **Board total** | **≈ $32** | **≈ $28** |

Both boards: **≈ $61** (2 assembled + 3 bare spares of each). LCSC hand-solder parts for 1–2 sets: ≈ $8–10 (minimum
quantities). With shipping and tariff (≈ $15–35): **≈ $85–105**. 5 sets cost only ≈ $35–40 more.

## Hand-solder parts (LCSC, 5 sets), ship with the JLCPCB order

Upload `lcsc-cart-5sets.csv` to the LCSC BOM tool (or add the codes by hand). LCSC minimum quantities can be higher
than 5 for small parts (LEDs, caps): take the minimum.

| LCSC | Part | For | Qty |
|---|---|---|---|
| C2887272 | 100 µF 35 V electrolytic, 6.3 × 5.4 mm | driver C1, C9, C10, C11 | 20 |
| C44480 | Littelfuse 0451015.MRL, 15 A NANO2 fuse | driver F1 | 5 |
| C157919 | JST S6B-XH-A (XH 6, side entry) | driver J2, CONTROL J4 | 10 |
| C157923 | JST S5B-PH-K-S (PH 5, side entry) | driver J4–J11 (strip sockets) | 40 |
| C238097 | Keystone 3000 CR1220 holder | CONTROL BT1 | 5 |
| C12624 | 0603 green LED | CONTROL D7 (STATUS) | 5 |
| C2288 | 0603 blue LED | CONTROL D8 (NET) | 5 |
| C69691 | 1812 PPTC 1.1 A | CONTROL F1 | 5 |
| C57269 | SWPA4030S4R7MT 4.7 µH | CONTROL L1 | 5 |
| C2071056 | AP63205WU-7 buck | CONTROL U1 | 5 |

About **$12–15** with minimum quantities. Driver J3 (BUS OUT) is not needed with one driver.

Not from LCSC: 2.4 GHz FPC antenna with U.FL (IPEX) plug, ~100 mm cable (~$3 each); CR1220 cells; XH 6 housings +
crimps for the bus cable; JST PH 5-pin cables, 24 AWG, ~150 mm, one end plug (8 per hood: 4 strips × 2 halves); 16 AWG wire.

## Totals (5 sets)

| Item | Estimate |
|---|---|
| JLCPCB: driver + CONTROL, 5 assembled each | ≈ $92 |
| LCSC hand-solder parts, 5 sets | ≈ $12–15 |
| Shipping (combined) + tariff | ≈ $15–35 |
| **Total** | **≈ $120–145** (≈ $24–29 per hood set) |
